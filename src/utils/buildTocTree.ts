import { assignSteps } from "./stepHeadings";

export type TocItem = {
  depth: number;
  slug: string;
  text: string;
  /** 二级标题的编号徽章数字，和正文里的一致；没有编号是 null */
  step: number | null;
  children: TocItem[];
};

type Heading = { depth: number; slug: string; text: string };

/**
 * 把平铺的标题列表按层级嵌套（二级标题在最外层）。跳级（h2 → h4）挂到最近的上一级下面；
 * 文章从 h3 开始也能放到最外层，任何标题顺序都不会让构建失败。
 */
export function buildTocTree(headings: Heading[], maxDepth = 3): TocItem[] {
  const root: TocItem[] = [];
  const stack: TocItem[] = [];

  // 二级标题的编号和去掉序号后的文字，规则见 stepHeadings.ts
  const h2s = headings.filter(h => h.depth === 2);
  const steps = new Map(
    assignSteps(h2s.map(h => h.text)).map((s, i) => [h2s[i], s])
  );

  for (const heading of headings) {
    const { depth, slug } = heading;
    if (depth < 2 || depth > maxDepth) continue;
    const step = steps.get(heading);
    const item: TocItem = {
      depth,
      slug,
      text: step?.title ?? heading.text,
      step: step?.num ?? null,
      children: [],
    };
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
    (stack[stack.length - 1]?.children ?? root).push(item);
    stack.push(item);
  }

  return root;
}

/** 有两个以上（h2、h3）标题才显示大纲 */
export function hasToc(headings: Heading[], maxDepth = 3) {
  return headings.filter(h => h.depth >= 2 && h.depth <= maxDepth).length >= 2;
}
