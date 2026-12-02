import type { PostInfo } from "@/edit/types";

// 文章列表的分组和排序。和界面无关
/** 排序用的日期：有更新日期用更新日期，没有用发布日期 */
export const dateOf = (post: PostInfo) =>
  post.meta.updatedAt || post.meta.publishedAt;

// 和站点上合集里的阅读顺序一样（src/utils/series.ts）：写了顺序的在前，没写的按发布时间
export function byReadingOrder(a: PostInfo, b: PostInfo) {
  const oa = a.meta.seriesOrder ?? Number.POSITIVE_INFINITY;
  const ob = b.meta.seriesOrder ?? Number.POSITIVE_INFINITY;
  if (oa !== ob) return oa - ob;
  return (
    a.meta.publishedAt.localeCompare(b.meta.publishedAt) ||
    a.meta.title.localeCompare(b.meta.title, "zh-CN")
  );
}

export type Group = { series: string; posts: PostInfo[]; date: string };

/** 合集是一个目录，不在合集里的文章单独一行；目录和单独的文章一起按日期从新到旧排 */
export function groupPosts(posts: PostInfo[]): Group[] {
  const bySeries = new Map<string, PostInfo[]>();
  const groups: Group[] = [];
  for (const post of posts) {
    const series = post.meta.series.trim();
    if (!series) groups.push({ series: "", posts: [post], date: dateOf(post) });
    else bySeries.set(series, [...(bySeries.get(series) ?? []), post]);
  }
  for (const [series, members] of bySeries)
    groups.push({
      series,
      posts: members.sort(byReadingOrder),
      date: members.map(dateOf).sort().at(-1) ?? "",
    });
  return groups.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (a.series || a.posts[0].slug).localeCompare(b.series || b.posts[0].slug)
  );
}
