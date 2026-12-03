/**
 * Rehype plugin that wraps each table in a focusable, horizontally scrollable
 * `div.table-wrapper`, so wide tables scroll inside the post on small screens
 * instead of widening the page. `tabindex="0"` lets keyboard users scroll it.
 *
 * Tables inside `<ResponsiveTable>` (MDX) are skipped: it has its own wrapper.
 *
 * Inside tables, link text gets a `<wbr>` after each `/`, so long repo paths
 * like `owner/repo/sub/dir` wrap at the slashes instead of mid-word.
 */
const WBR = { type: "element", tagName: "wbr", properties: {}, children: [] };

const breakAfterSlashes = (node, inLink = false) => {
  if (!node.children) return;
  if (node.type === "element" && node.tagName === "code") return;
  const isLink = inLink || (node.type === "element" && node.tagName === "a");
  node.children = node.children.flatMap(child => {
    if (!(isLink && child.type === "text" && child.value.includes("/"))) {
      breakAfterSlashes(child, isLink);
      return [child];
    }
    return child.value
      .split(/(?<=\/)/)
      .flatMap((part, i) =>
        i === 0 ? [{ type: "text", value: part }] : [{ ...WBR }, { type: "text", value: part }]
      );
  });
};

export const rehypeTableWrapper = () => tree => {
  const wrap = node => {
    if (!node.children) return;
    if (node.type === "mdxJsxFlowElement" && node.name === "ResponsiveTable")
      return;

    node.children = node.children.map(child => {
      if (child.type === "element" && child.tagName === "table") {
        breakAfterSlashes(child);
        return {
          type: "element",
          tagName: "div",
          properties: { className: ["table-wrapper"], tabIndex: 0 },
          children: [child],
        };
      }
      wrap(child);
      return child;
    });
  };

  wrap(tree);
};
