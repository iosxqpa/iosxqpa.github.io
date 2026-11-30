import { getRelativeLocaleUrl } from "astro:i18n";
import { slugifyStr } from "./slugify";
import { getPostLang, isExtraLang, postPathSegments } from "./postLang";

// 文章所在的子目录（不含文件名）；最前面的语言目录（en/）不算进网址，它变成 /en/ 前缀
function getPostPathSegments(filePath: string | undefined): string[] {
  const segments = postPathSegments(filePath);
  const dirs = segments.slice(0, -1);
  if (segments.length > 1 && isExtraLang(dirs[0])) dirs.shift();
  return dirs
    .filter(path => !path.startsWith("_"))
    .map(segment => slugifyStr(segment));
}

function getIdSlug(id: string): string {
  const postId = id.split("/");
  return postId.length > 0 ? String(postId[postId.length - 1]) : id;
}

function getPostSlugPath(id: string, filePath: string | undefined): string {
  const pathSegments = getPostPathSegments(filePath);
  const slug = getIdSlug(id);
  return pathSegments.length > 0
    ? [...pathSegments, slug].join("/")
    : String(slug);
}

/**
 * Returns the slug-only path for use as a route param in `getStaticPaths`.
 * No base prefix, no locale — Astro handles those at a higher level.
 * e.g. `/examples/my-post`
 */
export function getPostSlug(id: string, filePath: string | undefined): string {
  return `/${getPostSlugPath(id, filePath)}`;
}

/**
 * 文章的网址，语言前缀按文章自己所在的目录定：
 * 中文 `/blog/my-post/`（和旧站一样的网址，视频简介里引用的就是它），英文 `/en/blog/my-post/`。
 */
export function getPostUrl(id: string, filePath: string | undefined): string {
  return getRelativeLocaleUrl(
    getPostLang({ filePath }),
    `blog/${getPostSlugPath(id, filePath)}/`
  );
}
