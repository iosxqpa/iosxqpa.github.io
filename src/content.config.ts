import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import config from "@/config";

// 文章放这里，一篇一个 .md 文件，文件名就是网址里的 slug（/blog/<slug>/）
export const BLOG_PATH = "src/content/posts";

// YAML 头的字段，说明见 README.md
const posts = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: `./${BLOG_PATH}` }),
  schema: ({ image }) =>
    z.object({
      author: z.string().default(config.site.author),
      pubDatetime: z.date(),
      modDatetime: z.date().optional().nullable(),
      title: z.string(),
      featured: z.boolean().optional(),
      draft: z.boolean().optional(),
      tags: z.array(z.string()).default([]),
      ogImage: image().or(z.string()).optional(),
      description: z.string(),
      canonicalURL: z.string().optional(),
      hideToc: z.boolean().optional(),
      // 空值等于没写，用站点的时区
      timezone: z
        .string()
        .optional()
        .transform(tz => tz || undefined),
    }),
});

export const collections = { posts };
