import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import config from "@/config";

// 文章放这里，一篇一个 .md 文件，文件名就是网址里的 slug（/blog/<slug>/）。
// 别的语言版本是同一个目录里的 <slug>.<语言>.md（比如 .en.md），不进站点；图片放 .imgs/ 子目录
export const BLOG_PATH = "src/content/posts";

// YAML 头的字段，说明见 README.md
const posts = defineCollection({
  loader: glob({
    pattern: ["**/[^_]*.{md,mdx}", "!**/*.*.{md,mdx}"],
    base: `./${BLOG_PATH}`,
  }),
  schema: ({ image }) =>
    z.object({
      author: z.string().default(config.site.author),
      publishedAt: z.date(),
      updatedAt: z.date().optional().nullable(),
      title: z.string(),
      draft: z.boolean().optional(),
      tags: z.array(z.string()).default([]),
      ogImage: image().or(z.string()).optional(),
      description: z.string(),
      canonicalURL: z.string().optional(),
      hideToc: z.boolean().optional(),
      // 合集：同一个名字的文章归成一个合集，文章页显示合集卡，/series/ 下有合集页
      series: z.string().optional(),
      // 在合集里排第几（从 1 起），不写就按发布时间排在写了的后面
      seriesOrder: z.number().int().positive().optional(),
      // 空值等于没写，用站点的时区
      timezone: z
        .string()
        .optional()
        .transform(tz => tz || undefined),
    }),
});

export const collections = { posts };
