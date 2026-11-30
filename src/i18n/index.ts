import type { UIStrings } from "./types";

export { tplStr } from "./format";

const modules = import.meta.glob<{ default: UIStrings }>("./lang/*.ts", {
  eager: true,
});

const translations: Record<string, UIStrings> = {};
for (const [path, mod] of Object.entries(modules)) {
  const locale = path.slice("./lang/".length, -".ts".length);
  translations[locale] = mod.default;
}

type ResolvedStrings = { [K in keyof UIStrings]: Required<UIStrings[K]> };

/** 取界面文字；本站只有简体中文，别的语言都退回 zh-CN */
export function useTranslations(locale: string = "zh-CN"): ResolvedStrings {
  const t = translations[locale] ?? translations["zh-CN"];
  return {
    ...t,
    post: { tableOfContents: "本文大纲", ...t.post },
    a11y: { skipTableOfContents: "跳过大纲", ...t.a11y },
  };
}
