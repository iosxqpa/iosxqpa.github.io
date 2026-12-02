import type { ImageInfo } from "../types";
import {
  deleteImage,
  imageUrl,
  listImages,
  renameImage,
  uploadImage,
} from "./api";
import { type Ctx, langName, postHref } from "./ctx";
import { field, formDialog, h } from "./dom";
import { confirmPlan, refPostLink } from "./plan";

const STEM = "[A-Za-z0-9][A-Za-z0-9_-]*";

/** 从剪贴板或拖进来的东西里取出图片文件 */
export function imageFiles(data: DataTransfer | null): File[] {
  return [...(data?.files ?? [])].filter(file =>
    file.type.startsWith("image/")
  );
}

const sizeText = (bytes: number) =>
  bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** 上传前给每张图起名，留空用 md5 */
function openUploadDialog(files: File[], after: () => void) {
  const rows = files.map(file => {
    const name = h("input", {
      type: "text",
      placeholder: "留空用 md5",
      pattern: STEM,
      autocomplete: "off",
    });
    const preview = h("img", { src: URL.createObjectURL(file), alt: "" });
    const ext = (file.name.split(".").pop() || file.type.split("/")[1] || "")
      .toLowerCase()
      .replace("jpeg", "jpg");
    return {
      file,
      name,
      el: h(
        "div",
        { className: "upload-row" },
        preview,
        h(
          "div",
          { className: "upload-name" },
          h("div", { className: "note" }, file.name || "粘贴的图片"),
          h("div", { className: "row-inline" }, name, h("span", {}, `.${ext}`))
        )
      ),
    };
  });

  formDialog({
    title: files.length > 1 ? `上传 ${files.length} 张图片` : "上传图片",
    sub: "存到 src/content/posts/.imgs/。名字只能用英文、数字、连字符和下划线；内容一样的图片已经有了就不再存。",
    fields: rows.map(row => row.el),
    submitText: "上传",
    async onSubmit() {
      const notes: string[] = [];
      for (const row of rows) {
        if (!row.file) continue;
        const saved = await uploadImage(
          row.file,
          row.file.name || `paste.${row.file.type.split("/")[1]}`,
          row.name.value.trim()
        );
        if (saved.existed)
          notes.push(
            `${row.file.name || "粘贴的图片"} 和已有的 ${saved.name} 一样，没有另存`
          );
      }
      after();
      if (notes.length) alert(notes.join("\n"));
    },
  });
  rows[0]?.name.focus();
}

/** 图片管理：.imgs 里的所有图片，谁在用、改名、删除、上传 */
export function renderImages(ctx: Ctx) {
  const root = h("main", { className: "list images-page" });
  let images: ImageInfo[] = [];
  let version = Date.now().toString();
  const refLink = refPostLink(ctx.state.posts, postHref);

  async function reload() {
    try {
      [images] = await Promise.all([listImages(), ctx.reload()]);
      version = Date.now().toString();
    } catch (err) {
      alert((err as Error).message);
    }
    draw();
  }

  async function rename(image: ImageInfo) {
    const stem = image.name.replace(/\.[^.]+$/, "");
    const ext = image.name.slice(stem.length);
    const input = h("input", {
      type: "text",
      value: stem,
      required: true,
      pattern: STEM,
    });
    formDialog({
      title: "图片改名",
      sub: image.name,
      fields: [
        field(
          "新名字",
          h("div", { className: "row-inline" }, input, h("span", {}, ext)),
          "文章里引用它的路径跟着改"
        ),
      ],
      submitText: "下一步",
      async onSubmit() {
        const to = input.value.trim();
        const plan = await renameImage(image.name, to, false);
        setTimeout(async () => {
          const ok = await confirmPlan({
            title: `${image.name} 改名为 ${to}${ext}`,
            plan,
            kind: "rename",
            confirmText: "改名",
            refLink,
          });
          if (!ok) return;
          try {
            await renameImage(image.name, to, true);
          } catch (err) {
            alert((err as Error).message);
          }
          await reload();
        });
      },
    });
    input.select();
  }

  async function remove(image: ImageInfo) {
    try {
      const plan = await deleteImage(image.name, {}, false);
      const options = await confirmPlan({
        title: `删除图片 ${image.name}`,
        plan,
        kind: "delete",
        options: [{ key: "removeRefs", label: "同时去掉文章里引用它的地方" }],
        confirmText: "删除",
        refLink,
      });
      if (!options) return;
      await deleteImage(image.name, options, true);
    } catch (err) {
      alert((err as Error).message);
    }
    await reload();
  }

  const upload = (files: File[]) => {
    if (files.length) openUploadDialog(files, () => void reload());
  };

  const picker = h("input", {
    type: "file",
    accept: "image/*",
    multiple: true,
    hidden: true,
  });
  picker.onchange = () => {
    upload([...(picker.files ?? [])]);
    picker.value = "";
  };

  function card(image: ImageInfo) {
    const where = image.refs.length
      ? h(
          "ul",
          { className: "image-refs" },
          ...image.refs.map(ref => {
            const post = ctx.state.posts.find(p => p.file === ref.file);
            const label = post
              ? `${post.meta.title || post.slug}${post.lang === "zh" ? "" : `（${langName(post.lang)}）`}`
              : ref.file;
            const href = refLink(ref);
            return h(
              "li",
              { title: ref.text },
              href ? h("a", { href }, label) : label,
              h("span", { className: "note" }, ` 第 ${ref.line} 行`)
            );
          })
        )
      : h("div", { className: "note unused" }, "没被引用");
    const markdown = `![](./.imgs/${image.name})`;
    return h(
      "div",
      { className: "image-card" },
      h(
        "a",
        {
          href: imageUrl(image.name, version),
          target: "_blank",
          className: "thumb",
        },
        h("img", {
          src: imageUrl(image.name, version),
          alt: image.name,
          loading: "lazy",
        })
      ),
      h("div", { className: "image-name" }, image.name),
      h("div", { className: "note" }, sizeText(image.size)),
      where,
      h(
        "div",
        { className: "image-actions" },
        h(
          "button",
          {
            type: "button",
            className: "small",
            title: markdown,
            onclick: async () => {
              await navigator.clipboard.writeText(markdown);
            },
          },
          "复制 Markdown"
        ),
        h(
          "button",
          { type: "button", className: "small", onclick: () => rename(image) },
          "改名"
        ),
        h(
          "button",
          {
            type: "button",
            className: "small danger",
            onclick: () => remove(image),
          },
          "删除"
        )
      )
    );
  }

  function draw() {
    const unused = images.filter(image => !image.refs.length).length;
    root.replaceChildren(
      h(
        "div",
        { className: "toolbar" },
        h("a", { href: "#/", className: "back" }, "← 全部文章"),
        h("h1", {}, "图片"),
        h(
          "button",
          {
            type: "button",
            className: "primary",
            onclick: () => picker.click(),
          },
          "上传图片"
        ),
        picker
      ),
      h(
        "p",
        { className: "summary" },
        `${images.length} 张${unused ? `，其中 ${unused} 张没被引用` : ""}。也可以直接粘贴或拖进这一页。正文里写 `,
        h("code", {}, "![说明](./.imgs/文件名)"),
        "，在编辑正文时粘贴或拖进图片会自动存好并插入这一行。"
      ),
      images.length
        ? h("div", { className: "image-grid" }, ...images.map(card))
        : h(
            "div",
            { className: "drop-hint" },
            "还没有图片。粘贴、拖进来，或者点「上传图片」。"
          )
    );
  }

  // 整页都能粘贴、拖进图片；弹窗开着时不接
  const onPaste = (event: ClipboardEvent) => {
    if (document.querySelector("dialog[open]")) return;
    const files = imageFiles(event.clipboardData);
    if (!files.length) return;
    event.preventDefault();
    upload(files);
  };
  const onDragOver = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    root.classList.add("dragging-over");
  };
  const onDragLeave = (event: DragEvent) => {
    if (!event.relatedTarget) root.classList.remove("dragging-over");
  };
  const onDrop = (event: DragEvent) => {
    root.classList.remove("dragging-over");
    const files = imageFiles(event.dataTransfer);
    if (!files.length) return;
    event.preventDefault();
    upload(files);
  };
  document.addEventListener("paste", onPaste);
  document.addEventListener("dragover", onDragOver);
  document.addEventListener("dragleave", onDragLeave);
  document.addEventListener("drop", onDrop);

  draw();
  void reload();
  return {
    el: root,
    dispose() {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
    },
  };
}
