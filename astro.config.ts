import { defineConfig, envField, svgoOptimizer } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { rehypeHeadingIds, unified } from "@astrojs/markdown-remark";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import { rehypeTableWrapper } from "./src/utils/rehypeTableWrapper";
import { rehypeStepHeadings } from "./src/utils/rehypeStepHeadings";
import editMode from "./src/edit/integration";
import config from "./astro-paper.config";

const isBuild = process.argv.includes("build");

export default defineConfig({
  site: config.site.url,
  // 和 GitHub Pages 的目录式网址一致：/blog/<slug>/
  trailingSlash: "ignore",
  integrations: [
    mdx(),
    sitemap({
      filter: page =>
        config.features?.showTimeline !== false || !/\/timeline(\/published)?\/?$/.test(page),
    }),
    // 编辑模式：只在 pnpm dev 时有 /_edit，不进构建产物。页面用 React 写；站点本身不用 React，
    // 构建时不加 React，免得产物里多一份没人用的 React 运行时
    ...(isBuild ? [] : [react({ include: ["src/edit/**/*.tsx"] })]),
    editMode(),
  ],
  i18n: {
    locales: ["zh-CN"],
    defaultLocale: "zh-CN",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    processor: unified({
      rehypePlugins: [
        rehypeHeadingIds,
        // 二级标题前的编号徽章，要在标题 id 生成之后跑，id 不变
        rehypeStepHeadings,
        // 提示框：> [!NOTE] 之类，标题换成中文，不要图标（标签是手写的字），样式在 article.css
        [
          rehypeCallouts,
          {
            theme: "github",
            showIndicator: false,
            callouts: {
              note: { title: "注意" },
              tip: { title: "提示" },
              important: { title: "重要" },
              warning: { title: "警告" },
              caution: { title: "危险" },
            },
            aliases: {
              note: ["info"],
              tip: ["hint"],
              warning: ["attention"],
              caution: ["danger", "error"],
            },
          },
        ],
        rehypeTableWrapper,
      ],
    }),
    shikiConfig: {
      // 代码块在亮、暗两种模式下都是压在纸上的深色卡片（像视频里的 VS Code 录屏），所以两边用同一个深色主题
      themes: { light: "dark-plus", dark: "dark-plus" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      watch: {
        ignored: [
          // .astro/ 里只有两个文件要听：文章改了 Astro 重写 data-store.json，
          // 文章里引用的图片变了重写 content-assets.mjs，dev 靠这两个文件的改动刷新页面。
          // 其余（.prerender/ 等）是缓存，不听
          (path: string) =>
            /[\\/]\.astro[\\/]/.test(path) &&
            !/[\\/]\.astro[\\/](data-store\.json|content-assets\.mjs)$/.test(path),
          "**/public/pagefind/**",
          "**/dist/**",
        ],
      },
    },
  },
  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
