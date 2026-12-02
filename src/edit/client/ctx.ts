import { DEFAULT_LANG, type EditState, type PostInfo } from "../types";

/** 页面上各部分共用的东西 */
export type Ctx = {
  /** 最近一次从开发服务器读到的文章和发布记录 */
  state: EditState;
  /** 重新读一遍 */
  reload(): Promise<void>;
};

// 网址里的位置：#/ 中文列表，#/post/<slug> 中文的一篇；别的语言前面加 /<lang>，比如 #/en/post/<slug>
export type Route = { lang: string; slug: string; images?: boolean };

export const imagesHref = "#/images";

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

export const postHref = (slug: string, lang = DEFAULT_LANG) =>
  `${prefix(lang)}post/${encodeURIComponent(slug)}`;

const LANG_NAMES: Record<string, string> = {
  zh: "中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
};
export const langName = (lang: string) => LANG_NAMES[lang] ?? lang;

/** 同一篇文章的中文版（看别的语言时小字显示中文标题用） */
export const zhOf = (ctx: Ctx, slug: string): PostInfo | undefined =>
  ctx.state.posts.find(p => p.slug === slug && p.lang === DEFAULT_LANG);

/** 一个语言的切换按钮组；href 给出每个语言要去的地方，返回 null 表示这个语言没有 */
export function langSwitch(
  ctx: Ctx,
  current: string,
  href: (lang: string) => string | null
): HTMLElement | null {
  if (ctx.state.langs.length < 2) return null;
  const box = document.createElement("span");
  box.className = "toggles lang-switch";
  for (const lang of ctx.state.langs) {
    const target = href(lang);
    const el = document.createElement(target ? "a" : "span");
    el.textContent = langName(lang);
    el.className = `toggle${lang === current ? " on" : ""}${target ? "" : " missing"}`;
    if (target) (el as HTMLAnchorElement).href = target;
    else el.title = "这篇还没有这个语言的版本";
    box.append(el);
  }
  return box;
}
