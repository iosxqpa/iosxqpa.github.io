import { DEFAULT_LANG } from "@/edit/types";

// 网址 # 后面的位置：#/ 中文列表，#/post/<slug> 中文的一篇，别的语言前面加 /<lang>（#/en/post/<slug>），#/images 图片
export type Route = { lang: string; slug: string; images?: boolean };

export function parseRoute(hash: string): Route {
  if (/^#\/images\/?$/.test(hash))
    return { lang: DEFAULT_LANG, slug: "", images: true };
  const match = hash.match(
    /^#\/(?:([a-z]{2,3}(?:-[A-Za-z0-9]+)?)(?:\/|$))?(?:post\/(.+))?/
  );
  return {
    lang: match?.[1] ?? DEFAULT_LANG,
    slug: decodeURIComponent(match?.[2] ?? ""),
  };
}

const prefix = (lang: string) => (lang === DEFAULT_LANG ? "#/" : `#/${lang}/`);

export const listHref = (lang: string) => prefix(lang);
export const postHref = (slug: string, lang: string = DEFAULT_LANG) =>
  `${prefix(lang)}post/${encodeURIComponent(slug)}`;
export const imagesHref = "#/images";

const LANG_NAMES: Record<string, string> = {
  zh: "中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
};
export const langName = (lang: string) => LANG_NAMES[lang] ?? lang;

export const today = () => new Date().toLocaleDateString("sv");
