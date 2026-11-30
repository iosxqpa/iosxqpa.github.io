import type { CollectionEntry } from "astro:content";
import { postFilter } from "./postFilter";
import { slugifyStr } from "./slugify";

type Post = CollectionEntry<"posts">;

export type RelatedPost = {
  post: Post;
  /** 和当前这篇共有的标签（原样的写法） */
  sharedTags: string[];
};

/**
 * 按共同标签数推荐文章：至少共有 1 个标签，共有的多的在前，一样多时新的在前，最多 limit 篇。
 * 和当前这篇同一个合集的不算：合集卡已经把它们都列出来了，这里只推荐合集外面的。
 */
export function getRelatedPosts(post: Post, posts: Post[], limit = 3): RelatedPost[] {
  const mine = new Set(post.data.tags.map(slugifyStr));
  const series = post.data.series?.trim();
  if (mine.size === 0) return [];

  return posts
    .filter(postFilter)
    .filter(p => p.id !== post.id)
    .filter(p => !series || slugifyStr(p.data.series?.trim() ?? "") !== slugifyStr(series))
    .map(p => ({
      post: p,
      sharedTags: p.data.tags.filter(tag => mine.has(slugifyStr(tag))),
    }))
    .filter(r => r.sharedTags.length > 0)
    .sort(
      (a, b) =>
        b.sharedTags.length - a.sharedTags.length ||
        (b.post.data.modDatetime ?? b.post.data.pubDatetime).getTime() -
          (a.post.data.modDatetime ?? a.post.data.pubDatetime).getTime()
    )
    .slice(0, limit);
}
