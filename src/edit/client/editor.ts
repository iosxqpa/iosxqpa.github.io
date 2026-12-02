import {
  DEFAULT_LANG,
  type PostChange,
  type PostInfo,
  type PostMeta,
} from "../types";
import { deletePost, openPost, renamePost, savePost, uploadImage } from "./api";
import {
  type Ctx,
  langName,
  langSwitch,
  listHref,
  postHref,
  zhOf,
} from "./ctx";
import { field, formDialog, h } from "./dom";
import { createMarkdownEditor } from "./markdownEditor";
import { confirmPlan, refPostLink } from "./plan";
import { columnsOf, platformName, renderRecords } from "./publish";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const PANES_KEY = "edit-panes";
const PANES = [
  ["meta", "属性"],
  ["body", "正文"],
  ["preview", "预览"],
] as const;
type Pane = (typeof PANES)[number][0];

// 只有年月日的用日期选择框；带时间的保持原样，当文字改
function dateInput(value: string) {
  return h("input", {
    type: !value || DATE_ONLY.test(value) ? "date" : "text",
    value,
  });
}

function datalist(id: string, values: string[]) {
  return h("datalist", { id }, ...values.map(value => h("option", { value })));
}

/** 标签：回车或逗号加一个，点 × 去掉 */
function tagsInput(initial: string[], known: string[], onChange: () => void) {
  let tags = [...initial];
  const chips = h("span", { className: "chips" });
  const input = h("input", { type: "text", placeholder: "加标签，回车确认" });
  input.setAttribute("list", "edit-known-tags");

  const draw = () =>
    chips.replaceChildren(
      ...tags.map(tag =>
        h(
          "span",
          { className: "tag-chip" },
          tag,
          h("button", {
            type: "button",
            title: `去掉 ${tag}`,
            textContent: "×",
            onclick: () => {
              tags = tags.filter(t => t !== tag);
              draw();
              onChange();
            },
          })
        )
      )
    );
  const add = () => {
    const names = input.value
      .split(/[,，]/)
      .map(t => t.trim())
      .filter(Boolean);
    input.value = "";
    const fresh = names.filter(name => !tags.includes(name));
    if (!fresh.length) return;
    tags.push(...fresh);
    draw();
    onChange();
  };
  input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Enter" || event.key === "," || event.key === "，") {
      event.preventDefault();
      add();
    } else if (event.key === "Backspace" && !input.value && tags.length) {
      tags.pop();
      draw();
      onChange();
    }
  });
  // 从候选里点选时直接加上
  input.addEventListener("input", () => {
    if (known.includes(input.value)) add();
  });
  input.addEventListener("blur", add);
  draw();

  const el = h(
    "div",
    { className: "tags-input" },
    chips,
    input,
    datalist("edit-known-tags", known)
  );
  el.addEventListener("click", () => input.focus());
  return { el, get: () => [...tags] };
}

function openRenameDialog(ctx: Ctx, post: PostInfo, others: string[]) {
  const to = h("input", {
    type: "text",
    value: post.slug,
    required: true,
    pattern: "[a-z0-9]+(-[a-z0-9]+)*",
  });
  formDialog({
    title: "改文件名",
    sub: post.meta.draft
      ? "文件名就是网址 /blog/<文件名>/。"
      : "这篇已经发布了。改文件名会让原来的网址打不开，站外（视频简介、别的平台）引用它的链接要自己改。",
    fields: [
      field(
        "文件名（英文小写、数字、连字符）",
        to,
        others.length
          ? `${others.map(langName).join("、")}版的文件名跟着一起改。`
          : undefined
      ),
    ],
    submitText: "下一步",
    async onSubmit() {
      const name = to.value.trim();
      if (name === post.slug) return;
      // 先看会改到哪些地方，确认后再改
      const plan = await renamePost(post.slug, name, false);
      setTimeout(async () => {
        const ok = await confirmPlan({
          title: `${post.slug} 改名为 ${name}`,
          plan,
          kind: "rename",
          confirmText: "改名",
          refLink: refPostLink(ctx.state.posts, postHref),
        });
        if (!ok) return;
        try {
          await renamePost(post.slug, name, true);
          location.hash = postHref(name);
        } catch (err) {
          alert((err as Error).message);
        }
      });
    },
  });
  to.select();
}

/** 删文章：中文版连同别的语言版本一起删；别的语言只删这一份 */
async function removePost(ctx: Ctx, post: PostInfo) {
  const isZh = post.lang === DEFAULT_LANG;
  try {
    const plan = await deletePost(post.lang, post.slug, {}, false);
    const options = await confirmPlan({
      title: isZh
        ? `删除文章 ${post.slug}`
        : `删除 ${post.slug} 的${langName(post.lang)}版`,
      plan,
      kind: "delete",
      options: [
        {
          key: "removeRefs",
          label: "同时去掉别处指向它的链接（留下文字）和它的发布记录",
        },
        { key: "deleteImages", label: "同时删掉只被这篇用到的图片" },
      ],
      confirmText: "删除",
      refLink: refPostLink(ctx.state.posts, postHref),
    });
    if (!options) return;
    await deletePost(post.lang, post.slug, options, true);
    location.hash = listHref(post.lang);
  } catch (err) {
    alert((err as Error).message);
  }
}

/** 一篇文章：属性表单、正文源码、这篇文章的真实页面，三栏可以各自收起 */
export async function renderEditor(ctx: Ctx, lang: string, slug: string) {
  // 进来时从磁盘读最新的，不用列表里那份
  const opened = await openPost(lang, slug);
  const post = opened.info;
  const isZh = lang === DEFAULT_LANG;
  // 同一篇的别的语言版本
  const others = ctx.state.posts
    .filter(p => p.slug === slug && p.lang !== lang)
    .map(p => p.lang);
  const posts = ctx.state.posts;
  let base = post.meta;
  let hash = post.hash;
  // 编辑框里换行一律是 \n
  let baseBody = opened.body.replace(/\r\n/g, "\n");

  const unique = (values: string[]) =>
    [...new Set(values.filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "zh")
    );
  const knownTags = unique(posts.flatMap(p => p.meta.tags));
  const knownSeries = unique(posts.map(p => p.meta.series));

  // 标题用多行框，长标题看得全；不能换行，回车不起作用
  const title = h("textarea", {
    rows: 2,
    value: base.title,
    className: "title-input",
  });
  title.addEventListener("keydown", event => {
    if (event.key === "Enter") event.preventDefault();
  });
  // 高度跟着字数变，长标题整个看得到
  const fitTitle = () => {
    title.style.height = "auto";
    title.style.height = `${title.scrollHeight + 2}px`;
  };
  title.addEventListener("input", () => {
    if (/[\r\n]/.test(title.value))
      title.value = title.value.replace(/\s*[\r\n]+\s*/g, " ");
    fitTitle();
  });
  // 加到页面上之后才量得出高度
  requestAnimationFrame(fitTitle);
  const description = h("textarea", { rows: 5, value: base.description });
  const descCount = h("span", {});
  const publishedAt = dateInput(base.publishedAt);
  const updatedAt = dateInput(base.updatedAt);
  const draft = h("input", { type: "checkbox", checked: base.draft });
  const hideToc = h("input", { type: "checkbox", checked: base.hideToc });
  const series = h("input", {
    type: "text",
    value: base.series,
    placeholder: "不属于合集就留空",
  });
  series.setAttribute("list", "edit-known-series");
  const seriesOrder = h("input", {
    type: "number",
    min: "1",
    step: "1",
    value: base.seriesOrder?.toString() ?? "",
  });
  const ogImage = h("input", {
    type: "text",
    value: base.ogImage,
    placeholder: "不写用默认分享图",
  });
  const canonicalURL = h("input", {
    type: "text",
    value: base.canonicalURL,
    placeholder: "一般不用写",
  });
  const tags = tagsInput(base.tags, knownTags, () => refresh());

  const bodyPane = h("div", { className: "pane body-pane" });
  const body = createMarkdownEditor(
    bodyPane,
    baseBody,
    () => refresh(),
    async file =>
      (await uploadImage(file, file.name || `paste.${file.type.split("/")[1]}`))
        .path
  );

  const collect = (): PostMeta => ({
    title: title.value.trim(),
    description: description.value.trim(),
    publishedAt: publishedAt.value.trim(),
    updatedAt: updatedAt.value.trim(),
    draft: draft.checked,
    tags: tags.get(),
    series: series.value.trim(),
    seriesOrder: seriesOrder.value === "" ? null : Number(seriesOrder.value),
    hideToc: hideToc.checked,
    ogImage: ogImage.value.trim(),
    canonicalURL: canonicalURL.value.trim(),
  });
  const metaDirty = () => JSON.stringify(collect()) !== JSON.stringify(base);
  const bodyDirty = () => body.get() !== baseBody;
  const isDirty = () => metaDirty() || bodyDirty();

  const status = h("span", { className: "status" });
  const saveBtn = h(
    "button",
    { type: "button", className: "primary", title: "Ctrl+S" },
    "保存"
  );
  const preview = h("iframe", {
    className: "pane preview-pane",
    src: `/blog/${post.slug}/`,
    title: "文章预览",
  });

  let previewLoads = 0;
  preview.addEventListener("load", () => previewLoads++);

  function refresh() {
    descCount.textContent = `${description.value.trim().length} 字`;
    const dirty = isDirty();
    saveBtn.disabled = !dirty;
    if (dirty) {
      status.textContent = "有修改没保存";
      status.className = "status dirty";
    } else if (status.classList.contains("dirty")) {
      status.textContent = "";
      status.className = "status";
    }
  }

  async function save() {
    if (!isDirty()) return;
    saveBtn.disabled = true;
    status.textContent = "保存中…";
    status.className = "status";
    const change: PostChange = {};
    const sentBody = body.get();
    if (metaDirty()) change.meta = collect();
    if (bodyDirty()) change.body = sentBody;
    try {
      const saved = await savePost(lang, post.slug, hash, change);
      base = saved.meta;
      hash = saved.hash;
      baseBody = sentBody;
      status.textContent = "已保存";
      status.className = "status ok";
      // 开发服务器知道文件变了，会让预览那一页自己刷新；过一会儿还没刷新就手动刷一次
      const loadsBefore = previewLoads;
      setTimeout(() => {
        if (previewLoads === loadsBefore)
          preview.contentWindow?.location.reload();
      }, 1500);
    } catch (err) {
      status.textContent = (err as Error).message;
      status.className = "status error";
    }
    saveBtn.disabled = !isDirty();
  }
  saveBtn.onclick = () => void save();

  // 这篇文章在各平台的发布情况
  const publishBox = h("div", { className: "post-publish" });
  function drawPublish() {
    // 发布记录只按 slug 记，各语言版本显示同一份
    const publish = ctx.state.publish;
    if (!publish) return publishBox.replaceChildren();
    const ref = { slug: post.slug, title: base.title || post.slug };
    publishBox.replaceChildren(
      h("h2", {}, "发到别的平台"),
      ...columnsOf(publish).map(column =>
        h(
          "div",
          { className: "platform-row" },
          h(
            "span",
            { className: "platform-name" },
            platformName(column, publish.platforms)
          ),
          renderRecords(ctx, ref, column, drawPublish)
        )
      )
    );
  }
  drawPublish();

  const form = h(
    "form",
    { className: "pane meta-pane" },
    field(
      "标题",
      title,
      !isZh &&
        h(
          "span",
          { className: "zh-title" },
          `中文：${zhOf(ctx, slug)?.meta.title ?? "没有中文版"}`
        )
    ),
    field("描述", description, descCount),
    h(
      "div",
      { className: "row" },
      field("发布日期", publishedAt),
      field("更新日期", updatedAt, "发布后改过才写")
    ),
    field("标签", tags.el),
    h(
      "div",
      { className: "row" },
      field("合集", series),
      field("合集里第几篇", seriesOrder)
    ),
    h(
      "div",
      { className: "checks" },
      h("label", {}, draft, " 草稿（不发布）"),
      h("label", {}, hideToc, " 不显示文章旁的大纲")
    ),
    h(
      "details",
      { open: !!(base.ogImage || base.canonicalURL) },
      h("summary", {}, "少用的"),
      field("分享图 ogImage", ogImage),
      field("canonicalURL", canonicalURL)
    ),
    datalist("edit-known-series", knownSeries),
    publishBox
  );
  form.addEventListener("input", refresh);
  form.addEventListener("submit", event => event.preventDefault());
  // 表单里按回车不提交（标签框要用回车），保存用按钮或 Ctrl+S
  form.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement)
      event.preventDefault();
  });

  // 三栏各自能收起，记住上次的样子
  const shown = new Set<Pane>(
    JSON.parse(localStorage.getItem(PANES_KEY) ?? "null") ??
      PANES.map(([id]) => id)
  );
  if (!isZh) shown.delete("preview");
  if (![...shown].some(id => isZh || id !== "preview")) shown.add("body");
  const paneEls: Record<Pane, HTMLElement> = {
    meta: form,
    body: bodyPane,
    preview,
  };
  // 别的语言版本不进站点，没有页面可以预览
  const panes = PANES.filter(([id]) => isZh || id !== "preview");
  const toggles = panes.map(([id, label]) => {
    const button = h("button", { type: "button" }, label);
    const apply = () => {
      paneEls[id].hidden = !shown.has(id);
      button.className = shown.has(id) ? "toggle on" : "toggle";
    };
    button.onclick = () => {
      if (shown.has(id)) shown.delete(id);
      else shown.add(id);
      if (!shown.size) shown.add(id);
      // 别的语言版本没有预览栏，不把「预览收起」记下来
      if (isZh) localStorage.setItem(PANES_KEY, JSON.stringify([...shown]));
      apply();
    };
    apply();
    return button;
  });

  const el = h(
    "main",
    { className: "editor" },
    h(
      "header",
      {},
      h("a", { href: listHref(lang), className: "back" }, "← 全部文章"),
      langSwitch(ctx, lang, l =>
        l === lang || others.includes(l) ? postHref(slug, l) : null
      ),
      h("span", { className: "slug" }, post.file),
      isZh
        ? h(
            "button",
            {
              type: "button",
              className: "small",
              onclick: () => {
                if (isDirty()) alert("先保存，再改文件名。");
                else openRenameDialog(ctx, { ...post, meta: base }, others);
              },
            },
            "改文件名"
          )
        : h(
            "span",
            { className: "note", title: "在中文版改，这个语言的文件名跟着改" },
            "文件名跟着中文版"
          ),
      h(
        "button",
        {
          type: "button",
          className: "small danger",
          onclick: () => {
            if (isDirty() && !confirm("有没保存的修改，还是要删除？")) return;
            void removePost(ctx, { ...post, meta: base });
          },
        },
        isZh ? "删除" : `删除${langName(lang)}版`
      ),
      h("span", { className: "toggles" }, ...toggles),
      h("span", { className: "spacer" }),
      status,
      saveBtn,
      isZh &&
        h(
          "a",
          { href: `/blog/${post.slug}/`, target: "_blank", className: "open" },
          "单独打开 ↗"
        )
    ),
    h("div", { className: "panes" }, form, bodyPane, isZh && preview)
  );
  el.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "s") {
      event.preventDefault();
      void save();
    }
  });
  refresh();

  return { el, isDirty, title: base.title || post.slug };
}
