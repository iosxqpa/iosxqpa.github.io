// 博客的站点设置。字段含义见 src/types/config.ts
import { defineAstroPaperConfig } from "./src/types/config";
import { CHANNELS } from "./src/data/channels";

export default defineAstroPaperConfig({
  site: {
    url: "https://iosxqpa.github.io/",
    title: "艾欧饲", // 显示的名字；账号、网址还是 iosxqpa
    description: "没有 Mac，在 Windows、Linux 上做 iOS 开发的笔记",
    author: "艾欧饲",
    profile: "https://github.com/iosxqpa",
    // 分享卡片用的图，放在 public/ 里
    ogImage: "default-og.png",
    lang: "zh-CN",
    timezone: "Asia/Shanghai",
    dir: "ltr",
  },
  posts: {
    perPage: 8,
    perIndex: 6,
  },
  features: {
    lightAndDarkMode: true,
    // 动态生成分享图要给 satori 带一份完整的中文字体，太重，关掉；统一用 public/default-og.png
    dynamicOgImage: false,
    showTimeline: true,
    showBackButton: true,
    editPost: { enabled: false },
    search: "pagefind",
    toc: true,
  },
  // 页脚的图标：发视频的平台（src/data/channels.ts）+ GitHub
  socials: [
    ...CHANNELS.map(c => ({ name: c.icon, url: c.url })),
    { name: "github", url: "https://github.com/iosxqpa" },
  ],
  shareLinks: [],
});
