import type { DeleteOptions, Plan, Ref } from "../types";
import { h } from "./dom";

type Option = { key: keyof DeleteOptions; label: string };

type ConfirmOptions = {
  title: string;
  plan: Plan;
  kind: "rename" | "delete";
  /** 删除时可以勾的选项；没有相关的东西时不显示 */
  options?: Option[];
  confirmText: string;
  /** 每处引用指向哪篇文章，给出链接（可选） */
  refLink?: (ref: Ref) => string | null;
};

/**
 * 改名、删除之前，把会动到的文件、引用到的地方、会一起删的图片列出来，确认后才做。
 * 选项只有整体勾或不勾，不能挑其中几处。确认返回勾了哪些，取消返回 null。
 */
export function confirmPlan(o: ConfirmOptions): Promise<DeleteOptions | null> {
  return new Promise(resolve => {
    const { plan } = o;
    const chosen: DeleteOptions = {};
    const removable = plan.refs.filter(ref => ref.removable).length;
    const options = (o.options ?? []).filter(option =>
      option.key === "removeRefs" ? removable > 0 : plan.images.length > 0
    );

    const refTag = (ref: Ref) => {
      if (o.kind === "rename") return ["跟着改", "change"];
      if (!ref.removable) return ["要手动改", "manual"];
      return chosen.removeRefs ? ["会去掉", "remove"] : ["留着", "keep"];
    };
    const refsBox = h("ul", { className: "plan-refs" });
    const drawRefs = () =>
      refsBox.replaceChildren(
        ...plan.refs.map(ref => {
          const [tag, cls] = refTag(ref);
          const where =
            ref.kind === "record"
              ? `${ref.file} 第 ${ref.line} 条`
              : `${ref.file}:${ref.line}`;
          const href = o.refLink?.(ref);
          return h(
            "li",
            {},
            h("span", { className: `plan-tag ${cls}` }, tag),
            href
              ? h("a", { href, className: "plan-where" }, where)
              : h("span", { className: "plan-where" }, where),
            h("div", { className: "plan-text" }, ref.text)
          );
        })
      );
    drawRefs();

    const imagesTag = h("span", { className: "plan-tag keep" }, "留着");
    const drawImages = () => {
      imagesTag.textContent = chosen.deleteImages ? "会删" : "留着";
      imagesTag.className = `plan-tag ${chosen.deleteImages ? "remove" : "keep"}`;
    };

    const dialog = h(
      "dialog",
      { className: "edit-ui edit-dialog plan-dialog" },
      h("h2", {}, o.title),
      h(
        "section",
        {},
        h("h3", {}, o.kind === "rename" ? "改名" : "删除"),
        h(
          "ul",
          { className: "plan-files" },
          ...plan.files.map(file =>
            h("li", {}, file.from, file.to && ` → ${file.to}`)
          )
        )
      ),
      h(
        "section",
        {},
        h(
          "h3",
          {},
          plan.refs.length ? `引用（${plan.refs.length} 处）` : "没有别处引用"
        ),
        plan.refs.length > 0 && refsBox
      ),
      plan.images.length > 0 &&
        h(
          "section",
          {},
          h(
            "h3",
            {},
            `只被这篇用到的图片（${plan.images.length} 张）`,
            imagesTag
          ),
          h(
            "ul",
            { className: "plan-files" },
            ...plan.images.map(name => h("li", {}, name))
          )
        ),
      options.length > 0 &&
        h(
          "div",
          { className: "checks" },
          ...options.map(option => {
            const box = h("input", { type: "checkbox" });
            box.onchange = () => {
              chosen[option.key] = box.checked;
              drawRefs();
              drawImages();
            };
            return h("label", {}, box, ` ${option.label}`);
          })
        ),
      h(
        "div",
        { className: "buttons" },
        h("span", { className: "spacer" }),
        h("button", { type: "button", onclick: () => finish(null) }, "取消"),
        h(
          "button",
          {
            type: "button",
            className: o.kind === "delete" ? "primary danger-fill" : "primary",
            onclick: () => finish({ ...chosen }),
          },
          o.confirmText
        )
      )
    );

    let done = false;
    function finish(result: DeleteOptions | null) {
      if (done) return;
      done = true;
      dialog.close();
      dialog.remove();
      resolve(result);
    }
    dialog.addEventListener("close", () => finish(null));
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** 一处引用指向的文章编辑页（引用在文章里时） */
export const refPostLink =
  (
    posts: { file: string; slug: string; lang: string }[],
    href: (slug: string, lang: string) => string
  ) =>
  (ref: Ref) => {
    const post = posts.find(p => p.file === ref.file);
    return post ? href(post.slug, post.lang) : null;
  };
