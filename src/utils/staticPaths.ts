/**
 * 有参数的页面的 getStaticPaths 都在这里，按语言生成：
 * 中文页面在 src/pages/ 下面直接调用（lang = 中文），
 * 英文页面在 src/pages/[lang]/ 下面，对每个有文章的额外语言调用一次，再补上 lang 参数。
 */
import type { PaginateFunction } from "astro";
import config from "@/config";
import { getSortedPosts } from "./getSortedPosts";
import { getPostSlug, getPostUrl } from "./getPostPaths";
import { getUniqueTags } from "./getUniqueTags";
import { slugifyAll } from "./slugify";
import { getAllSeries, getSeriesOf } from "./series";
import { getRelatedPosts } from "./getRelatedPosts";
import { getActiveExtraLangs, getPostLang, getPostsOf, DEFAULT_LANG } from "./postLang";
import { getCollection } from "astro:content";

/** 别的语言里同一个 slug 的文章（翻译），给页头的中 / 英切换和 hreflang 用 */
export type Translation = { lang: string; url: string };

export async function blogListPaths(paginate: PaginateFunction, lang: string) {
  const posts = await getPostsOf(lang);
  return paginate(getSortedPosts(posts), {
    params: lang === DEFAULT_LANG ? {} : { lang },
    pageSize: config.posts.perPage,
  });
}

export async function postPaths(lang: string) {
  const posts = await getPostsOf(lang);
  const sortedPosts = getSortedPosts(posts);
  const all = (await getCollection("posts")).filter(p => getPostLang(p) !== lang);
  const brief = (i: number) =>
    i >= 0 && i < sortedPosts.length
      ? {
          id: sortedPosts[i].id,
          title: sortedPosts[i].data.title,
          filePath: sortedPosts[i].filePath,
        }
      : null;

  return sortedPosts.map((post, index) => {
    const slug = getPostSlug(post.id, post.filePath);
    const translations: Translation[] = getSortedPosts(all)
      .filter(p => getPostSlug(p.id, p.filePath) === slug)
      .map(p => ({ lang: getPostLang(p), url: getPostUrl(p.id, p.filePath) }));
    return {
      params: { slug, ...(lang === DEFAULT_LANG ? {} : { lang }) },
      props: {
        post,
        series: getSeriesOf(post, posts),
        related: getRelatedPosts(post, posts),
        translations,
        // sortedPosts 新的在前：上一篇（更早）是 index + 1，下一篇（更新）是 index - 1
        prevPost: brief(index + 1),
        nextPost: index > 0 ? brief(index - 1) : null,
      },
    };
  });
}

export async function tagPaths(paginate: PaginateFunction, lang: string) {
  const posts = await getPostsOf(lang);
  return getUniqueTags(posts).flatMap(({ tag, tagName }) =>
    paginate(
      getSortedPosts(posts.filter(({ data }) => slugifyAll(data.tags).includes(tag))),
      {
        params: { tag, ...(lang === DEFAULT_LANG ? {} : { lang }) },
        props: { tagName },
        pageSize: config.posts.perPage,
      }
    )
  );
}

export async function seriesPaths(lang: string) {
  return getAllSeries(await getPostsOf(lang)).map(s => ({
    params: { series: s.slug, ...(lang === DEFAULT_LANG ? {} : { lang }) },
    props: { name: s.name, posts: s.posts },
  }));
}

/** 没有参数的页面（首页、标签总览、归档、合集总览）在 /en/ 下面要生成哪几份 */
export async function langOnlyPaths(filter?: (lang: string) => Promise<boolean>) {
  const langs = await getActiveExtraLangs();
  const kept = [];
  for (const lang of langs) if (!filter || (await filter(lang))) kept.push(lang);
  return kept.map(lang => ({ params: { lang } }));
}

/** 对每个有文章的额外语言各生成一遍 */
export async function forExtraLangs<T>(make: (lang: string) => Promise<T[]>) {
  const langs = await getActiveExtraLangs();
  return (await Promise.all(langs.map(make))).flat();
}
