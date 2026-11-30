/**
 * 二级标题的编号（像视频里的 ①②③ 徽章）。
 *
 * 规则：
 * - 文章里只要有一个二级标题自己写了序号（「一、」「2、」「3.」开头），就按作者写的序号来：
 *   有序号的标题用它的数字，序号从标题文字里去掉（徽章代替它）；没写序号的标题（比如「最后」）不编号。
 * - 都没写序号，就按出现顺序给所有二级标题编 1、2、3……
 *
 * rehype 插件（正文里的标题）和侧边大纲（TOC）都走这里，两边的编号一致。
 */

const CN_DIGITS: Record<string, number> = {
  零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

const PREFIX = /^\s*([一二三四五六七八九十]+|\d+)\s*[、.．]\s*/;

/** 「十二」→ 12，「三」→ 3，「21」→ 21 */
function parseNumber(raw: string): number | null {
  if (/^\d+$/.test(raw)) return Number(raw);
  if (raw === "十") return 10;
  const ten = raw.indexOf("十");
  if (ten === -1) return raw.length === 1 ? (CN_DIGITS[raw] ?? null) : null;
  const tens = ten === 0 ? 1 : CN_DIGITS[raw[0]];
  const ones = ten === raw.length - 1 ? 0 : CN_DIGITS[raw[ten + 1]];
  if (tens === undefined || ones === undefined) return null;
  return tens * 10 + ones;
}

/** 拆出标题开头写的序号，没有就返回 null */
export function splitStepPrefix(text: string) {
  const m = text.match(PREFIX);
  if (!m) return null;
  const num = parseNumber(m[1]);
  if (num === null) return null;
  return { num, prefix: m[0], title: text.slice(m[0].length) };
}

export type Step = { num: number | null; title: string };

/** 给一篇文章的全部二级标题文字分配编号 */
export function assignSteps(texts: string[]): Step[] {
  const parsed = texts.map(splitStepPrefix);
  const explicit = parsed.some(p => p !== null);
  return texts.map((text, i) => {
    if (!explicit) return { num: i + 1, title: text };
    const p = parsed[i];
    return p ? { num: p.num, title: p.title } : { num: null, title: text };
  });
}
