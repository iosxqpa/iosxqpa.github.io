export interface UIStrings {
  nav: {
    home: string;
    posts: string;
    tags: string;
    about: string;
    archives: string;
    series: string;
    search: string;
    /** 这个语言在中 / 英切换里显示的名字 */
    langName: string;
  };
  post: {
    publishedAt: string;
    updatedAt: string;
    sharePostIntro: string;
    sharePostOn: string;
    sharePostViaEmail: string;
    tagLabel: string;
    backToTop: string;
    /** Optional until v8, so older locale files still type-check. */
    tableOfContents?: string;
    goBack: string;
    editPage: string;
    previousPost: string;
    nextPost: string;
    /** 阅读时间，占位符 {{n}} */
    readingTime: string;
    /** 文章页合集卡：「合集」 */
    seriesLabel: string;
    /** 合集卡上的进度，占位符 {{total}}、{{index}} */
    seriesProgress: string;
    /** 合集卡上当前这篇旁边的小字 */
    seriesCurrent: string;
    /** 文章末尾「接着读」一节的标题 */
    readNext: string;
    /** 合集里的下一篇，占位符 {{index}} */
    seriesNext: string;
    /** 按标签推荐的文章 */
    relatedPosts: string;
    /** 推荐文章下面列出的共同标签前面的字 */
    sharedTags: string;
    /** 评论区的标题和说明 */
    comments: string;
    commentsNote: string;
  };
  pagination: {
    prev: string;
    next: string;
    page: string;
  };
  home: {
    /** 首页名字下面的一句话 */
    tagline: string;
    /** 首页的自我介绍 */
    intro: string;
    videos: string;
    videosDesc: string;
    /** 视频卡片上的「去看」 */
    watchOn: string;
    toolsDesc: string;
    /** 工具名后面的源码链接 */
    source: string;
    byTags: string;
    rss: string;
    tools: string;
    sketchCode: string;
    sketchPhone: string;
    socialLinks: string;
    featured: string;
    recentPosts: string;
    allPosts: string;
  };
  footer: {
    tools: string;
    themeBy: string;
    copyright: string;
    allRightsReserved: string;
  };
  pages: {
    tagTitle: string;
    tagDesc: string;

    tagsTitle: string;
    tagsDesc: string;

    postsTitle: string;
    postsDesc: string;

    archivesTitle: string;
    archivesDesc: string;

    seriesListTitle: string;
    seriesListDesc: string;
    /** 某个合集页的说明，占位符 {{total}} */
    seriesPageDesc: string;
    /** 合集列表上每个合集的篇数，占位符 {{total}} */
    seriesCount: string;

    searchTitle: string;
    searchDesc: string;

    /** 某个标签页的说明，占位符 {{tag}}、{{total}} */
    tagPageDesc: string;
    /** 面包屑里带页码，占位符 {{label}}、{{n}} */
    crumbPage: string;
  };
  a11y: {
    mainNav: string;
    breadcrumb: string;
    pagination: string;
    adjacentPosts: string;
    headingLink: string;
    copyCode: string;
    copied: string;
    zoomImage: string;
    viewImage: string;
    closeImage: string;
    /** 切换到这个语言的提示（读屏和悬停），比如「Read in English」 */
    readInLang: string;
    skipToContent: string;
    /** Optional until v8, so older locale files still type-check. */
    skipTableOfContents?: string;
    openMenu: string;
    closeMenu: string;
    toggleTheme: string;
    searchPlaceholder: string;
    noResults: string;
    goToPreviousPage: string;
    goToNextPage: string;
  };
  /** 日期和数量的写法；date、monthDay、month 是 dayjs 的格式 */
  format: {
    date: string;
    monthDay: string;
    month: string;
    /** 占位符 {{year}} */
    year: string;
    /** 占位符 {{n}} */
    postCount: string;
    postCountOne: string;
  };
  notFound: {
    title: string;
    message: string;
    goHome: string;
  };
}
