import { getState } from "./api";
import { type Ctx, langName, parseRoute } from "./ctx";
import { h } from "./dom";
import { renderEditor } from "./editor";
import { renderImages } from "./images";
import { renderList } from "./list";

const app = document.getElementById("edit-app")!;

// 文件一变，开发服务器会让所有打开的页面整页刷新。这一页不能跟着刷：
// 没保存的修改、正文里的光标和撤销记录都会丢。所以把刷新卡住（预览那一页照常刷新）。
// 代价是改了 src/edit/client 的代码后，这一页要手动刷新才看得到。
if (import.meta.hot)
  import.meta.hot.on("vite:beforeFullReload", () => new Promise(() => {}));

const ctx: Ctx = {
  state: { langs: [], posts: [], publish: null },
  async reload() {
    ctx.state = await getState();
  },
};

/** 当前视图有没有没保存的修改；有的话离开前先问 */
let isDirty: () => boolean = () => false;
/** 离开当前视图时要做的清理（比如图片页挂在整页上的粘贴、拖入） */
let dispose = () => {};
let currentHash = location.hash;

async function show() {
  isDirty = () => false;
  dispose();
  dispose = () => {};
  try {
    await ctx.reload();
    const { lang, slug, images } = parseRoute(location.hash);
    if (images) {
      const page = renderImages(ctx);
      dispose = page.dispose;
      app.replaceChildren(page.el);
      document.title = "图片";
      return;
    }
    if (!ctx.state.langs.includes(lang))
      throw new Error(`没有这个语言：${lang}`);
    if (slug) {
      const editor = await renderEditor(ctx, lang, slug);
      isDirty = editor.isDirty;
      app.replaceChildren(editor.el);
      document.title = `编辑：${editor.title}`;
    } else {
      const list = renderList(ctx, lang);
      isDirty = list.isDirty;
      app.replaceChildren(list.el);
      document.title = lang === "zh" ? "编辑" : `编辑（${langName(lang)}）`;
    }
  } catch (err) {
    app.replaceChildren(
      h(
        "div",
        { className: "fatal" },
        h("p", {}, (err as Error).message),
        h("a", { href: "#/" }, "← 全部文章")
      )
    );
  }
}

window.addEventListener("hashchange", () => {
  if (isDirty() && !confirm("有没保存的修改，确定离开？")) {
    history.replaceState(null, "", currentHash || location.pathname);
    return;
  }
  currentHash = location.hash;
  void show();
});
window.addEventListener("beforeunload", event => {
  if (isDirty()) event.preventDefault();
});
// 列表页切回来时重新读一遍，别处改了文件、改了发布记录能马上看到
document.addEventListener("visibilitychange", () => {
  const busy =
    parseRoute(location.hash).slug ||
    isDirty() ||
    document.querySelector("dialog[open]");
  if (document.visibilityState === "visible" && !busy) void show();
});

void show();
