import type { EditState, PostInfo, PostMeta } from "../types.ts";

const meta = (m: Partial<PostMeta>): PostMeta => ({
  title: "",
  description: "描述",
  publishedAt: "2026-11-30",
  updatedAt: "",
  draft: false,
  tags: [],
  series: "",
  seriesOrder: null,
  hideToc: false,
  ogImage: "",
  canonicalURL: "",
  ...m,
});

const info = (slug: string, lang: string, m: Partial<PostMeta>): PostInfo => ({
  slug,
  lang,
  file: `src/content/posts/${slug}${lang === "zh" ? "" : `.${lang}`}.md`,
  hash: `hash-${slug}-${lang}`,
  meta: meta(m),
});

/** 页面测试用的数据：一个两篇的合集、一篇单独的草稿、一篇英文版，两个平台 */
export const state = (): EditState => ({
  langs: ["zh", "en"],
  posts: [
    info("a", "zh", { title: "甲", series: "合集", seriesOrder: 1 }),
    info("b", "zh", { title: "乙", series: "合集", seriesOrder: 2 }),
    info("c", "zh", { title: "丙", draft: true, publishedAt: "2026-12-01" }),
    info("a", "en", { title: "A", series: "Series", seriesOrder: 1 }),
  ],
  publish: {
    hash: "publish-hash",
    platforms: [
      { id: "juejin", name: "掘金", hosts: ["juejin.cn"], allowLinks: true },
      { id: "sohu", name: "搜狐号", hosts: ["sohu.com"], allowLinks: false },
    ],
    records: [
      {
        url: "https://juejin.cn/post/1",
        publishAt: "2026-11-30",
        articleSlug: "a",
      },
      {
        url: "https://sohu.com/a/1",
        publishAt: "2026-11-30",
        articleSlug: "a",
      },
      {
        url: "",
        publishAt: "2026-12-01",
        articleSlug: "b",
        platform: "sohu",
        status: "rejected",
      },
    ],
  },
});
