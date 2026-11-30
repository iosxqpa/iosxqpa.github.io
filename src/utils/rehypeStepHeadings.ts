import { assignSteps, splitStepPrefix } from "./stepHeadings";
import { stepBadgeSvg } from "./stepBadge";

/* 只用到 hast 的一小部分，自己写类型，免得多装 @types/hast */
type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const textOf = (node: HastNode): string =>
  node.type === "text"
    ? (node.value ?? "")
    : (node.children ?? []).map(textOf).join("");

/** 去掉标题开头那段序号文字（可能跨在第一个文字节点里） */
function stripPrefix(node: HastNode, prefix: string) {
  let rest = prefix.length;
  const walk = (n: HastNode): boolean => {
    if (rest <= 0) return true;
    if (n.type === "text" && n.value !== undefined) {
      const cut = Math.min(rest, n.value.length);
      n.value = n.value.slice(cut);
      rest -= cut;
      return rest <= 0;
    }
    for (const child of n.children ?? []) if (walk(child)) return true;
    return false;
  };
  walk(node);
}

/**
 * 给正文的二级标题加编号徽章和色带，改成：
 *   <h2 class="step-heading tone-N">
 *     <span class="step-badge">（徽章 SVG）</span>
 *     <span class="step-title band">标题文字</span>
 *   </h2>
 * 徽章对读屏和站内搜索都隐藏（aria-hidden、data-pagefind-ignore）；色带颜色按节轮换（tone-0…3）。
 * 写了序号的标题（「一、现场」）把序号去掉，徽章代替它。标题的 id 在这之前已经生成，不变。
 */
export const rehypeStepHeadings = () => (tree: HastNode) => {
  const h2s = (tree.children ?? []).filter(
    n => n.type === "element" && n.tagName === "h2"
  );
  const steps = assignSteps(h2s.map(textOf));

  h2s.forEach((h2, i) => {
    const step = steps[i];
    if (step.num !== null) {
      const split = splitStepPrefix(textOf(h2));
      if (split) stripPrefix(h2, split.prefix);
    }
    const props = (h2.properties ??= {});
    const cls = props.className;
    props.className = [
      ...(Array.isArray(cls) ? cls : cls ? [cls] : []),
      "step-heading",
      `tone-${i % 4}`,
    ];
    if (step.num !== null) props.dataStep = String(step.num);

    const title: HastNode = {
      type: "element",
      tagName: "span",
      properties: { className: ["step-title", "band"] },
      children: h2.children ?? [],
    };
    const badge: HastNode = {
      type: "element",
      tagName: "span",
      properties: {
        className: ["step-badge"],
        ariaHidden: "true",
        dataPagefindIgnore: "",
      },
      children: [{ type: "raw", value: stepBadgeSvg(step.num ?? "") }],
    };
    h2.children = step.num !== null ? [badge, title] : [title];
  });
};
