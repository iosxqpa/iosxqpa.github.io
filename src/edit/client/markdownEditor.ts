import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { drawSelection, EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

// 源码照原样显示（# 、** 、> 都在），只是按语法给样式：标题就是标题的大小
const style = HighlightStyle.define([
  {
    tag: t.heading1,
    fontSize: "1.7em",
    fontWeight: "700",
    fontFamily: "var(--font-hand)",
  },
  {
    tag: t.heading2,
    fontSize: "1.4em",
    fontWeight: "700",
    fontFamily: "var(--font-hand)",
  },
  {
    tag: t.heading3,
    fontSize: "1.2em",
    fontWeight: "700",
    fontFamily: "var(--font-hand)",
  },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: "700" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.link, color: "var(--blue)" },
  { tag: t.url, color: "var(--graphite-dim)" },
  { tag: t.monospace, fontFamily: "var(--font-mono)", fontSize: "0.92em" },
  { tag: t.quote, color: "var(--graphite-dim)" },
  // 语法符号本身（#、**、-、>、```）淡一点
  {
    tag: [t.processingInstruction, t.meta, t.contentSeparator, t.labelName],
    color: "var(--guide)",
  },
]);

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "16px", color: "var(--graphite)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--font-body)",
    lineHeight: "1.8",
  },
  ".cm-content": {
    maxWidth: "46em",
    margin: "0 auto",
    padding: "20px 24px 40vh",
    caretColor: "var(--graphite)",
  },
  ".cm-cursor": { borderLeftColor: "var(--graphite)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { background: "var(--band-0)" },
  ".cm-panels": {
    background: "var(--paper-raised)",
    color: "var(--graphite)",
  },
});

let uploadSeq = 0;

/**
 * 粘贴、拖进图片：先在原处放一个「上传中」的占位，存好后换成 ![](路径)，光标停在 [] 里好写说明。
 * 用占位而不是记位置：上传期间接着打字，位置会变，占位跟着走。
 */
function imageDrop(upload: (file: File) => Promise<string>) {
  const files = (data: DataTransfer | null) =>
    [...(data?.files ?? [])].filter(file => file.type.startsWith("image/"));

  function insert(view: EditorView, list: File[], pos: number) {
    const line = view.state.doc.lineAt(pos);
    const tokens = list.map(() => `![上传中 ${++uploadSeq}]()`);
    // 图片单独成段：前后各空一行
    const before = pos === line.from ? "" : "\n\n";
    const text = `${before}${tokens.join("\n\n")}\n\n`;
    view.dispatch({ changes: { from: pos, insert: text } });
    list.forEach(async (file, i) => {
      const token = tokens[i];
      let replacement = "";
      try {
        replacement = `![](${await upload(file)})`;
      } catch (err) {
        alert(`图片没存上：${(err as Error).message}`);
      }
      const at = view.state.doc.toString().indexOf(token);
      if (at < 0) return;
      view.dispatch({
        changes: { from: at, to: at + token.length, insert: replacement },
        selection: replacement ? { anchor: at + 2 } : undefined,
      });
      if (replacement) view.focus();
    });
  }

  return EditorView.domEventHandlers({
    paste(event, view) {
      const list = files(event.clipboardData);
      if (!list.length) return false;
      event.preventDefault();
      insert(view, list, view.state.selection.main.head);
      return true;
    },
    drop(event, view) {
      const list = files(event.dataTransfer);
      if (!list.length) return false;
      event.preventDefault();
      const pos =
        view.posAtCoords({ x: event.clientX, y: event.clientY }) ??
        view.state.selection.main.head;
      insert(view, list, pos);
      return true;
    },
  });
}

/** 正文的源码编辑框。upload：存一张图片，返回正文里引用它的路径 */
export function createMarkdownEditor(
  parent: HTMLElement,
  doc: string,
  onChange: () => void,
  upload: (file: File) => Promise<string>
) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        history(),
        drawSelection(),
        search({ top: true }),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        markdown({ base: markdownLanguage }),
        syntaxHighlighting(style),
        EditorView.lineWrapping,
        imageDrop(upload),
        theme,
        EditorView.updateListener.of(update => {
          if (update.docChanged) onChange();
        }),
      ],
    }),
  });
  return {
    get: () => view.state.doc.toString(),
    focus: () => view.focus(),
  };
}
