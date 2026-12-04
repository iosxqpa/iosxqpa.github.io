export interface UIStrings {
  nav: {
    home: string;
    posts: string;
    tags: string;
    about: string;
    timeline: string;
    series: string;
    search: string;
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
    socialLinks: string;
    recentPosts: string;
    allPosts: string;
  };
  footer: {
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

    timelineTitle: string;
    /** 时间线「按更新」那条的说明 */
    timelineDescUpdated: string;
    /** 时间线「按发布」那条的说明 */
    timelineDescPublished: string;
    /** 两条时间线切换的名字 */
    timelineByUpdated: string;
    timelineByPublished: string;
    /** 切换的 aria-label */
    timelineSwitch: string;

    seriesListTitle: string;
    seriesListDesc: string;
    /** 某个合集页的说明，占位符 {{total}} */
    seriesPageDesc: string;
    /** 合集列表上每个合集的篇数，占位符 {{total}} */
    seriesCount: string;

    searchTitle: string;
    searchDesc: string;
  };
  a11y: {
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
  notFound: {
    title: string;
    message: string;
    goHome: string;
  };
}
