/**
 * 提示框（> [!NOTE] 之类）的标签文字。rehype-callouts 只能设一套默认标题，
 * 这里先按中文设，英文文章（src/content/posts/en/）再由 rehypeCalloutLang 换成英文。
 * 自己写了标题的（> [!TIP] 自己的标题）不动。
 */
export const CALLOUT_TITLES: Record<string, { zh: string; en: string }> = {
  note: { zh: "注意", en: "Note" },
  tip: { zh: "提示", en: "Tip" },
  important: { zh: "重要", en: "Important" },
  warning: { zh: "警告", en: "Warning" },
  caution: { zh: "危险", en: "Caution" },
};

export const CALLOUT_ALIASES: Record<string, string[]> = {
  note: ["info"],
  tip: ["hint"],
  warning: ["attention"],
  caution: ["danger", "error"],
};

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const hasClass = (node: HastNode, name: string) => {
  const cls = node.properties?.className;
  return Array.isArray(cls) ? cls.includes(name) : cls === name;
};

/** 英文文章里，把还是默认中文的提示框标签换成英文 */
export function rehypeCalloutLang() {
  return (tree: HastNode, file: { path?: string; history?: string[] }) => {
    const path = (file.path ?? file.history?.[0] ?? "").replace(/\\/g, "/");
    if (!/\/content\/posts\/en\//.test(path)) return;

    const walk = (node: HastNode, type?: string) => {
      // rehype-callouts 写的属性名是原样的 'data-callout'
      const calloutType =
        ((node.properties?.["data-callout"] ?? node.properties?.dataCallout) as
          | string
          | undefined) ?? type;
      if (hasClass(node, "callout-title-text") && calloutType) {
        const titles = CALLOUT_TITLES[calloutType];
        const text = node.children?.[0];
        if (titles && text?.type === "text" && text.value === titles.zh) {
          text.value = titles.en;
        }
      }
      for (const child of node.children ?? []) walk(child, calloutType);
    };
    walk(tree);
  };
}
