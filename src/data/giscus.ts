// Giscus 评论的参数（https://giscus.app 上选好仓库和分类后生成的那几项）。
// 评论存在 GitHub 仓库的 Discussions 里，一篇文章按网址（pathname）对应一条讨论。
// 换分类：在 giscus.app 上重新选分类，把 category、categoryId 换成新给的值。
export const GISCUS = {
  repo: "iosxqpa/iosxqpa.github.io",
  repoId: "R_kgDOWA3nsA",
  category: "Announcements",
  categoryId: "DIC_kwDOWA3nsM4DMSOT",
  mapping: "pathname",
  // 按网址精确对应讨论，不做模糊匹配（/blog/a/ 不会串到 /blog/a-b/）
  strict: "1",
  reactionsEnabled: "1",
  // 评论框放在评论列表上面：评论不多，进来就能写
  inputPosition: "top",
  // 自定义主题（public/giscus-light.css、giscus-dark.css）只在正式网址上用：
  // giscus 要从公网地址加载主题 CSS，本地预览时用它自带的 light / dark
  siteHost: "iosxqpa.github.io",
  themes: {
    light: "https://iosxqpa.github.io/giscus-light.css",
    dark: "https://iosxqpa.github.io/giscus-dark.css",
  },
} as const;
