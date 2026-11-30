import { getCollection, type CollectionEntry } from "astro:content";
import { BLOG_PATH } from "@/content.config";
import { postFilter } from "./postFilter";
import config from "@/config";

/**
 * 文章的语言按目录分：src/content/posts/ 下面直接放的是中文，
 * src/content/posts/en/ 下面是英文。同一个文件名（slug）就是同一篇的两个语言版本。
 */
export const DEFAULT_LANG = config.site.lang; // zh-CN，网址不带前缀
export const EXTRA_LANGS = ["en"] as const; // 网址带 /en/ 前缀
export type Lang = typeof DEFAULT_LANG | (typeof EXTRA_LANGS)[number];

type Post = CollectionEntry<"posts">;

/** 文件在 posts 目录下的相对路径，拆成一段一段 */
export function postPathSegments(filePath: string | undefined): string[] {
  return (filePath ?? "")
    .replace(BLOG_PATH, "")
    .split("/")
    .filter(Boolean);
}

export function isExtraLang(value: string | undefined): value is (typeof EXTRA_LANGS)[number] {
  return (EXTRA_LANGS as readonly string[]).includes(value ?? "");
}

export function getPostLang(post: Pick<Post, "filePath">): string {
  const first = postPathSegments(post.filePath)[0];
  // 只有一段说明文件就在 posts/ 下面，是中文
  return postPathSegments(post.filePath).length > 1 && isExtraLang(first)
    ? first
    : DEFAULT_LANG;
}

/** 某个语言的全部文章（含草稿，筛选交给 postFilter / getSortedPosts） */
export async function getPostsOf(lang: string | undefined): Promise<Post[]> {
  const all = await getCollection("posts");
  const want = lang ?? DEFAULT_LANG;
  return all.filter(post => getPostLang(post) === want);
}

/** 有已发布文章的额外语言；没有英文文章时是空的，/en/ 下面就一个页面都不生成 */
export async function getActiveExtraLangs(): Promise<string[]> {
  const all = (await getCollection("posts")).filter(postFilter);
  return EXTRA_LANGS.filter(lang => all.some(post => getPostLang(post) === lang));
}
