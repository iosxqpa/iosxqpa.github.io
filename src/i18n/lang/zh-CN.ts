import type { UIStrings } from "../types";

// 界面上的文字，全中文
export default {
  nav: {
    home: "首页",
    posts: "文章",
    tags: "标签",
    about: "关于",
    timeline: "时间线",
    series: "合集",
    search: "搜索",
  },
  post: {
    publishedAt: "发布于",
    updatedAt: "更新于",
    sharePostIntro: "分享：",
    sharePostOn: "分享到 {{platform}}",
    sharePostViaEmail: "用邮件分享",
    tagLabel: "标签",
    backToTop: "回到顶部",
    tableOfContents: "本文大纲",
    goBack: "返回",
    editPage: "编辑此页",
    previousPost: "上一篇",
    nextPost: "下一篇",
    seriesLabel: "合集",
    seriesProgress: "共 {{total}} 篇，这是第 {{index}} 篇",
    seriesCurrent: "正在读",
    readNext: "接着读",
    seriesNext: "合集里的下一篇 · 第 {{index}} 篇",
    relatedPosts: "标签相近的文章",
    sharedTags: "共同标签：",
    comments: "评论",
    commentsNote: "用 GitHub 账号登录就能留言，留言存在本站仓库的 Discussions 里。",
  },
  pagination: {
    prev: "上一页",
    next: "下一页",
    page: "第 {{n}} 页",
  },
  home: {
    socialLinks: "在别处",
    recentPosts: "最近写的",
    allPosts: "全部文章",
  },
  footer: {
    copyright: "©",
    allRightsReserved: "主题基于 AstroPaper",
  },
  pages: {
    tagTitle: "标签",
    tagDesc: "带这个标签的文章",

    tagsTitle: "标签",
    tagsDesc: "文章里用到的所有标签。",

    postsTitle: "文章",
    postsDesc: "写过的全部文章，新的在前。",

    timelineTitle: "时间线",
    timelineDescUpdated: "全部文章按最近一次更新的日期排，新的在上；没更新过的按发布日期。",
    timelineDescPublished: "全部文章按发布日期排，新的在上。",
    timelineByUpdated: "按更新",
    timelineByPublished: "按发布",
    timelineSwitch: "按哪个日期排",

    seriesListTitle: "合集",
    seriesListDesc: "围着同一件事写的几篇，按读的顺序排好。",
    seriesPageDesc: "共 {{total}} 篇，建议从第 1 篇按顺序读。",
    seriesCount: "{{total}} 篇",

    searchTitle: "搜索",
    searchDesc: "搜文章的标题和正文，中文词就行，比如「心跳」「描述文件」。",
  },
  a11y: {
    skipToContent: "跳到正文",
    skipTableOfContents: "跳过大纲",
    openMenu: "打开菜单",
    closeMenu: "关上菜单",
    toggleTheme: "切换亮色 / 暗色",
    searchPlaceholder: "搜文章……",
    noResults: "没搜到",
    goToPreviousPage: "去上一页",
    goToNextPage: "去下一页",
  },
  notFound: {
    title: "404 找不到页面",
    message: "这一页不存在，可能是网址打错了",
    goHome: "回首页",
  },
} satisfies UIStrings;
