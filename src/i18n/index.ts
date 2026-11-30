import type { UIStrings } from "./types";

import { tplStr } from "./format";

export { tplStr };

const modules = import.meta.glob<{ default: UIStrings }>("./lang/*.ts", {
  eager: true,
});

const translations: Record<string, UIStrings> = {};
for (const [path, mod] of Object.entries(modules)) {
  const locale = path.slice("./lang/".length, -".ts".length);
  translations[locale] = mod.default;
}

type ResolvedStrings = { [K in keyof UIStrings]: Required<UIStrings[K]> };

/** 取界面文字；lang/ 里有的语言（zh-CN、en）用自己的，别的退回 zh-CN */
export function useTranslations(locale: string = "zh-CN"): ResolvedStrings {
  const t = translations[locale] ?? translations["zh-CN"];
  return {
    ...t,
    post: { tableOfContents: "本文大纲", ...t.post },
    a11y: { skipTableOfContents: "跳过大纲", ...t.a11y },
  };
}

/** 「N 篇」/「N posts」 */
export function countStr(t: ResolvedStrings, n: number): string {
  return tplStr(n === 1 ? t.format.postCountOne : t.format.postCount, { n });
}
