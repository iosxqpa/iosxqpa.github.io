import type { CollectionEntry } from "astro:content";
import { postFilter } from "./postFilter";
import { slugifyStr } from "./slugify";

type Post = CollectionEntry<"posts">;

export type Series = {
  /** 合集名，照 YAML 头里写的显示 */
  name: string;
  /** 网址里的一段：/series/<slug>/，和标签一样保留中文、英文转小写 */
  slug: string;
  /** 按阅读顺序排好的文章 */
  posts: Post[];
};

/**
 * 合集里的阅读顺序：写了 seriesOrder 的按它从小到大，没写的排在后面、按发布时间从早到晚；
 * 都一样时按标题，保证每次构建顺序一样。
 */
function byReadingOrder(a: Post, b: Post) {
  const oa = a.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  const ob = b.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  if (oa !== ob) return oa - ob;
  const ta = a.data.pubDatetime.getTime();
  const tb = b.data.pubDatetime.getTime();
  if (ta !== tb) return ta - tb;
  return a.data.title.localeCompare(b.data.title, "zh-CN");
}

/** 所有合集，最近更新过的合集在前；草稿和还没到发布日的文章不算 */
export function getAllSeries(posts: Post[]): Series[] {
  const groups = new Map<string, Series>();
  for (const post of posts.filter(postFilter)) {
    const name = post.data.series?.trim();
    if (!name) continue;
    const slug = slugifyStr(name);
    const group = groups.get(slug) ?? { name, slug, posts: [] };
    group.posts.push(post);
    groups.set(slug, group);
  }
  const latest = (s: Series) =>
    Math.max(
      ...s.posts.map(p => (p.data.modDatetime ?? p.data.pubDatetime).getTime())
    );
  return [...groups.values()]
    .map(s => ({ ...s, posts: s.posts.sort(byReadingOrder) }))
    .sort((a, b) => latest(b) - latest(a));
}

/** 这篇文章所在的合集，没有就是 undefined */
export function getSeriesOf(post: Post, posts: Post[]): Series | undefined {
  const name = post.data.series?.trim();
  if (!name) return undefined;
  const slug = slugifyStr(name);
  return getAllSeries(posts).find(s => s.slug === slug);
}
