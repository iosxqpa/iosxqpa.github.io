// 编辑模式（pnpm dev 时的 /_edit）里，页面和开发服务器之间传的数据

/** 表单管的 YAML 头字段，和 src/content.config.ts 的 schema 对应；没写的字段是空值 */
export type PostMeta = {
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  draft: boolean;
  tags: string[];
  series: string;
  seriesOrder: number | null;
  hideToc: boolean;
  ogImage: string;
  canonicalURL: string;
};

/** 中文是站点上的那一份（src/content/posts）；别的语言是同一个目录里的 <slug>.<lang>.md，不进站点 */
export const DEFAULT_LANG = "zh";

export type PostInfo = {
  /** 文件名去掉扩展名（和语言后缀），也是网址 /blog/<slug>/；各语言版本的 slug 一样 */
  slug: string;
  lang: string;
  /** 相对仓库根目录的路径 */
  file: string;
  /** 整个文件内容的哈希；保存时带回来，文件被别处改过就不覆盖 */
  hash: string;
  meta: PostMeta;
};

/** 一次保存可以只改 YAML 头、只改正文，或者都改 */
export type PostChange = { meta?: PostMeta; body?: string };

// ---- 发布记录：文章发到了哪些别的平台。文件不在这个仓库里，路径由 PUBLISH_RECORDS 指定 ----

export type Platform = {
  id: string;
  name: string;
  /** 用来从地址认出平台的域名，子域名也算 */
  hosts: string[];
  /** 正文里能不能带外链 */
  allowLinks: boolean;
};

/** 不写就是发出去了；rejected 审核不通过；rejected_repeatedly 审核多次不通过 */
export type RecordStatus = "rejected" | "rejected_repeatedly";

export type PublishRecord = {
  url: string;
  publishAt: string;
  articleSlug: string;
  /** 从地址认不出平台（比如还没有地址）时才写 */
  platform?: string;
  status?: RecordStatus;
};

export type PublishData = { platforms: Platform[]; records: PublishRecord[] };

export type PublishState = PublishData & { hash: string };

export type EditState = {
  /** 有哪些语言，第一个是中文 */
  langs: string[];
  /** 所有语言的文章 */
  posts: PostInfo[];
  /** 没指定发布记录文件时是 null */
  publish: PublishState | null;
};

export type ApiError = { error: string };

// ---- 图片：src/content/posts/.imgs/ 里，正文用相对路径 ./.imgs/<文件名> 引用，各语言共用 ----

export const IMAGES_DIR = "src/content/posts/.imgs";
/** 正文里引用图片写的路径前缀（相对文章文件） */
export const IMAGE_PREFIX = "./.imgs/";

/** 一处引用：某个文件的某一行提到了这篇文章或这张图片 */
export type Ref = {
  /** 相对仓库根目录的路径；发布记录是记录文件的路径（离仓库远时是绝对路径） */
  file: string;
  /** 第几行，从 1 起；发布记录是第几条 */
  line: number;
  text: string;
  kind: "link" | "image" | "record";
  /** 删除时能不能自动去掉：Markdown 里的链接、图片和发布记录能，别的（比如 .ts 里写的网址）要手动改 */
  removable: boolean;
};

export type ImageInfo = {
  /** 文件名，带扩展名 */
  name: string;
  /** 相对仓库根目录的路径 */
  file: string;
  size: number;
  refs: Ref[];
};

/** 改名、删除之前先算出会动到什么，确认后再做 */
export type Plan = {
  /** 会改名（有 to）或删除（没有 to）的文件 */
  files: { from: string; to?: string }[];
  /** 引用到的地方 */
  refs: Ref[];
  /** 会一起删掉的图片：只被要删的文章用到 */
  images: string[];
  /** 做了没有：预览时是 false */
  applied: boolean;
};

export type DeleteOptions = {
  /** 同时去掉能自动去掉的引用 */
  removeRefs?: boolean;
  /** 同时删掉只被这篇文章用到的图片 */
  deleteImages?: boolean;
};
