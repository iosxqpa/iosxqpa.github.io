import { DEFAULT_LANG, type PostInfo } from "../types";
import { createPost, patchPost, reorderSeries } from "./api";
import {
  type Ctx,
  imagesHref,
  langName,
  langSwitch,
  listHref,
  postHref,
  zhOf,
} from "./ctx";
import { field, formDialog, h, select, today } from "./dom";
import {
  cellState,
  columnsOf,
  needsWork,
  openPlatformDialog,
  platformName,
  platformOf,
  recordsOf,
  renderRecords,
  UNKNOWN,
} from "./publish";

const COLLAPSED_KEY = "edit-collapsed-series";
const ONLY_MISSING_KEY = "edit-only-missing";

/** 排序用的日期：有更新日期用更新日期，没有用发布日期 */
const dateOf = (post: PostInfo) => post.meta.updatedAt || post.meta.publishedAt;

// 和站点上合集里的阅读顺序一样（src/utils/series.ts）：写了顺序的在前，没写的按发布时间
function byReadingOrder(a: PostInfo, b: PostInfo) {
  const oa = a.meta.seriesOrder ?? Number.POSITIVE_INFINITY;
  const ob = b.meta.seriesOrder ?? Number.POSITIVE_INFINITY;
  if (oa !== ob) return oa - ob;
  return (
    a.meta.publishedAt.localeCompare(b.meta.publishedAt) ||
    a.meta.title.localeCompare(b.meta.title, "zh-CN")
  );
}

type Group = { series: string; posts: PostInfo[]; date: string };

/** 合集是一个目录，不在合集里的文章单独一行；目录和单独的文章一起按日期从新到旧排 */
function groupPosts(posts: PostInfo[]): Group[] {
  const bySeries = new Map<string, PostInfo[]>();
  const groups: Group[] = [];
  for (const post of posts) {
    const series = post.meta.series.trim();
    if (!series) groups.push({ series: "", posts: [post], date: dateOf(post) });
    else bySeries.set(series, [...(bySeries.get(series) ?? []), post]);
  }
  for (const [series, members] of bySeries)
    groups.push({
      series,
      posts: members.sort(byReadingOrder),
      date: members.map(dateOf).sort().at(-1) ?? "",
    });
  return groups.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (a.series || a.posts[0].slug).localeCompare(b.series || b.posts[0].slug)
  );
}

function openNewPostDialog(ctx: Ctx, lang: string) {
  const title = h("textarea", { rows: 2, required: true });
  // 标题不换行
  title.addEventListener("keydown", event => {
    if (event.key === "Enter") event.preventDefault();
  });
  const go = (slug: string) => {
    // 进这篇的编辑页；那边会重新读一遍文章
    location.hash = postHref(slug, lang);
  };

  if (lang !== DEFAULT_LANG) {
    // 别的语言版本跟着中文的 slug：只能给还没有这个语言版本的中文文章建
    const has = new Set(
      ctx.state.posts.filter(p => p.lang === lang).map(p => p.slug)
    );
    const candidates = ctx.state.posts
      .filter(p => p.lang === DEFAULT_LANG && !has.has(p.slug))
      .sort((a, b) => b.meta.publishedAt.localeCompare(a.meta.publishedAt));
    if (!candidates.length) {
      alert(`每篇中文文章都已经有${langName(lang)}版了。`);
      return;
    }
    const slug = select(
      candidates.map(p => [p.slug, `${p.meta.title}（${p.slug}）`]),
      candidates[0].slug
    );
    formDialog({
      title: `新建${langName(lang)}版`,
      sub: "选一篇中文文章，建出它的这个语言版本，文件名和中文的一样。建出来是草稿。",
      fields: [field("中文文章", slug), field("标题", title)],
      submitText: "新建",
      async onSubmit() {
        await createPost(lang, slug.value, title.value.trim());
        go(slug.value);
      },
    });
    title.focus();
    return;
  }

  const slug = h("input", {
    type: "text",
    placeholder: "my-new-post",
    required: true,
    pattern: "[a-z0-9]+(-[a-z0-9]+)*",
  });
  formDialog({
    title: "新建文章",
    sub: "建出来是草稿，发布日期先写今天。",
    fields: [
      field("标题", title),
      field(
        "文件名（英文小写、数字、连字符）",
        slug,
        "就是网址 /blog/<文件名>/，发出去以后不要改"
      ),
    ],
    submitText: "新建",
    async onSubmit() {
      await createPost(lang, slug.value.trim(), title.value.trim());
      go(slug.value.trim());
    },
  });
  title.focus();
}

/** 首页：合集像目录一样列出来，后面跟着各平台的发布情况 */
export function renderList(ctx: Ctx, lang: string) {
  const root = h("main", { className: "list" });
  const collapsed = new Set<string>(
    JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "[]")
  );
  let onlyMissing = localStorage.getItem(ONLY_MISSING_KEY) === "1";
  /** 正在拖的那一行 */
  let dragging: { slug: string; series: string } | null = null;
  /** 拖过、还没保存的顺序：合集名 → 这个合集里文章的新顺序 */
  const pending = new Map<string, string[]>();

  /** 合集里的文章按现在显示的顺序：拖过的用拖出来的，没拖过的用文件里的 */
  function ordered(group: Group): PostInfo[] {
    const order = pending.get(group.series);
    if (!order) return group.posts;
    const rank = (post: PostInfo) => {
      const index = order.indexOf(post.slug);
      return index < 0 ? order.length : index;
    };
    return [...group.posts].sort((a, b) => rank(a) - rank(b));
  }

  async function saveOrder() {
    await act(async () => {
      for (const order of pending.values()) await reorderSeries(lang, order);
      pending.clear();
    });
  }

  async function act(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (err) {
      alert((err as Error).message);
    }
    await ctx.reload();
    draw();
  }

  function draw() {
    const posts = ctx.state.posts.filter(p => p.lang === lang);
    // 发布记录只按 slug 记，各语言的列表显示同一份
    const publish = ctx.state.publish;
    const columns = publish ? columnsOf(publish) : [];
    const hasUnknown =
      !!publish &&
      publish.records.some(r => platformOf(r, publish.platforms) === UNKNOWN);

    // 草稿还没发到博客上，不算「别的平台还没发」
    const missingOf = (post: PostInfo) =>
      publish && !post.meta.draft
        ? columns.filter(c =>
            needsWork(cellState(recordsOf(publish, post.slug, c)))
          )
        : [];
    const missing = new Map(posts.map(p => [p.slug, missingOf(p)]));
    const totalMissing = [...missing.values()].reduce(
      (sum, list) => sum + list.length,
      0
    );
    const visible = (post: PostInfo) =>
      !onlyMissing || missing.get(post.slug)!.length > 0;

    const columnCount = 3 + columns.length + (hasUnknown ? 1 : 0);

    function postRow(post: PostInfo, group: Group, index: number) {
      const { slug, meta } = post;
      const inSeries = !!group.series;
      const state = select(
        [
          ["live", "已发布"],
          ["draft", "草稿"],
        ],
        meta.draft ? "draft" : "live"
      );
      state.className = `state ${meta.draft ? "draft" : "live"}`;
      state.title = "直接改这篇是草稿还是已发布";
      state.onchange = () =>
        act(() => patchPost(lang, slug, { draft: state.value === "draft" }));

      const lacks = missing.get(slug)!;
      const ref = { slug, title: meta.title || slug };
      // 拖过、保存后顺序会变的那几篇
      const moved = pending.has(group.series) && meta.seriesOrder !== index + 1;
      const tr = h(
        "tr",
        {
          className: `post${inSeries ? " in-series" : ""}${moved ? " moved" : ""}`,
        },
        h(
          "td",
          { className: "col-title" },
          h(
            "div",
            { className: "title-line" },
            inSeries &&
              h(
                "span",
                {
                  className: "drag",
                  draggable: true,
                  title: "拖动来调整在合集里的顺序",
                },
                "⠿"
              ),
            inSeries && h("span", { className: "order" }, String(index + 1)),
            moved &&
              h(
                "span",
                { className: "was" },
                meta.seriesOrder === null
                  ? "原来没写"
                  : `原来第 ${meta.seriesOrder}`
              ),
            h(
              "div",
              {},
              h(
                "a",
                { href: postHref(slug, lang), className: "title" },
                meta.title || slug
              ),
              lang !== DEFAULT_LANG &&
                h(
                  "div",
                  { className: "zh-title" },
                  zhOf(ctx, slug)?.meta.title ?? "没有中文版"
                ),
              h("div", { className: "slug" }, slug),
              lacks.length > 0 &&
                h(
                  "div",
                  { className: "lacks" },
                  `还差 ${lacks.length} 个：${lacks.map(c => platformName(c, publish!.platforms)).join("、")}`
                )
            )
          )
        ),
        h(
          "td",
          {},
          state,
          !meta.draft &&
            meta.publishedAt.slice(0, 10) > today() &&
            h("div", { className: "note" }, "还没到日期")
        ),
        h(
          "td",
          { className: "nowrap" },
          meta.publishedAt,
          meta.updatedAt &&
            h("div", { className: "note" }, `改于 ${meta.updatedAt}`)
        ),
        ...[...columns, ...(hasUnknown ? [UNKNOWN] : [])].map(column => {
          const records = recordsOf(publish!, slug, column);
          const draftEmpty = meta.draft && !records.length;
          return h(
            "td",
            {
              className: `cell ${draftEmpty || column === UNKNOWN ? "" : cellState(records)}`,
            },
            draftEmpty
              ? h("span", { className: "note" }, "—")
              : renderRecords(ctx, ref, column, draw)
          );
        })
      );

      if (inSeries) {
        tr.dataset.slug = slug;
        const handle = tr.querySelector<HTMLElement>(".drag")!;
        handle.addEventListener("dragstart", event => {
          dragging = { slug, series: group.series };
          event.dataTransfer!.effectAllowed = "move";
          event.dataTransfer!.setData("text/plain", slug);
          event.dataTransfer!.setDragImage(tr, 16, 16);
          tr.classList.add("dragging");
        });
        handle.addEventListener("dragend", () => {
          dragging = null;
          root
            .querySelectorAll(".dragging, .drop-before, .drop-after")
            .forEach(el =>
              el.classList.remove("dragging", "drop-before", "drop-after")
            );
        });
        const after = (event: DragEvent) => {
          const box = tr.getBoundingClientRect();
          return event.clientY > box.top + box.height / 2;
        };
        tr.addEventListener("dragover", event => {
          if (dragging?.series !== group.series || dragging.slug === slug)
            return;
          event.preventDefault();
          tr.classList.toggle("drop-before", !after(event));
          tr.classList.toggle("drop-after", after(event));
        });
        tr.addEventListener("dragleave", () =>
          tr.classList.remove("drop-before", "drop-after")
        );
        tr.addEventListener("drop", event => {
          if (dragging?.series !== group.series || dragging.slug === slug)
            return;
          event.preventDefault();
          // 先只改显示，点「保存顺序」才写进文件
          const from = dragging.slug;
          const order = ordered(group)
            .map(p => p.slug)
            .filter(s => s !== from);
          order.splice(order.indexOf(slug) + (after(event) ? 1 : 0), 0, from);
          const unchanged = group.posts.every(
            (p, i) => p.slug === order[i] && p.meta.seriesOrder === i + 1
          );
          if (unchanged) pending.delete(group.series);
          else pending.set(group.series, order);
          draw();
        });
      }
      return tr;
    }

    const rows: HTMLElement[] = [];
    const groups = groupPosts(posts);
    for (const series of [...pending.keys()])
      if (!groups.some(g => g.series === series)) pending.delete(series);
    const movedCount = groups.reduce(
      (sum, g) =>
        sum +
        (pending.has(g.series)
          ? ordered(g).filter((p, i) => p.meta.seriesOrder !== i + 1).length
          : 0),
      0
    );
    for (const group of groups) {
      const shown = group.posts.filter(visible);
      if (!shown.length) continue;
      if (!group.series) {
        rows.push(postRow(group.posts[0], group, 0));
        continue;
      }
      const isCollapsed = collapsed.has(group.series);
      const lacking = group.posts.reduce(
        (sum, p) => sum + missing.get(p.slug)!.length,
        0
      );
      rows.push(
        h(
          "tr",
          { className: "series" },
          h(
            "td",
            { colSpan: columnCount },
            h(
              "button",
              {
                type: "button",
                className: "fold",
                onclick: () => {
                  if (isCollapsed) collapsed.delete(group.series);
                  else collapsed.add(group.series);
                  localStorage.setItem(
                    COLLAPSED_KEY,
                    JSON.stringify([...collapsed])
                  );
                  draw();
                },
              },
              h("span", { className: "arrow" }, isCollapsed ? "▸" : "▾"),
              h("span", { className: "series-name" }, group.series)
            ),
            h(
              "span",
              { className: "note" },
              `合集 · ${group.posts.length} 篇 · ${group.date}`,
              lacking > 0 && ` · 还差 ${lacking} 处`
            )
          )
        )
      );
      if (!isCollapsed)
        rows.push(
          ...ordered(group)
            .map((post, index) =>
              visible(post) ? postRow(post, group, index) : null
            )
            .filter((row): row is HTMLTableRowElement => !!row)
        );
    }

    const head = h(
      "tr",
      {},
      h("th", {}, "文章"),
      h("th", {}, "状态"),
      h("th", {}, "发布日期"),
      ...columns.map(column => {
        const platform = publish!.platforms.find(p => p.id === column);
        const lacking = posts.filter(p =>
          missing.get(p.slug)!.includes(column)
        ).length;
        return h(
          "th",
          {},
          platform
            ? h(
                "button",
                {
                  type: "button",
                  className: "platform",
                  title: "改这个平台",
                  onclick: () => openPlatformDialog(ctx, platform, draw),
                },
                platform.name
              )
            : column,
          h(
            "div",
            { className: "note" },
            lacking ? `差 ${lacking} 篇` : "发全了",
            platform &&
              !platform.allowLinks &&
              h("span", { className: "no-links" }, " · 不能带外链")
          )
        );
      }),
      hasUnknown &&
        h(
          "th",
          {},
          "没标平台",
          h("div", { className: "note" }, "点「改」补上平台或地址")
        )
    );

    const filter = h("input", { type: "checkbox", checked: onlyMissing });
    filter.onchange = () => {
      onlyMissing = filter.checked;
      localStorage.setItem(ONLY_MISSING_KEY, onlyMissing ? "1" : "0");
      draw();
    };

    const drafts = posts.filter(p => p.meta.draft).length;
    root.replaceChildren(
      h(
        "div",
        { className: "toolbar" },
        h("h1", {}, "文章"),
        langSwitch(ctx, lang, listHref),
        h("a", { href: imagesHref, className: "nav-link" }, "图片"),
        h(
          "button",
          {
            type: "button",
            className: "primary",
            onclick: () => openNewPostDialog(ctx, lang),
          },
          lang === DEFAULT_LANG ? "新建文章" : `新建${langName(lang)}版`
        ),
        publish &&
          h(
            "button",
            {
              type: "button",
              onclick: () => openPlatformDialog(ctx, null, draw),
            },
            "加平台"
          ),
        pending.size > 0 &&
          h(
            "span",
            { className: "pending" },
            h(
              "button",
              { type: "button", className: "primary", onclick: saveOrder },
              "保存顺序"
            ),
            h(
              "button",
              {
                type: "button",
                onclick: () => {
                  pending.clear();
                  draw();
                },
              },
              "放弃"
            ),
            `改了顺序还没保存，保存会改 ${movedCount} 篇的 seriesOrder`
          ),
        publish &&
          h("label", { className: "filter" }, filter, " 只看别的平台没发全的")
      ),
      h(
        "p",
        { className: "summary" },
        `${posts.length} 篇，其中草稿 ${drafts} 篇。`,
        publish &&
          (totalMissing
            ? h(
                "b",
                { className: "lacks" },
                `别的平台还有 ${totalMissing} 处没发。`
              )
            : "别的平台都发全了。"),
        lang !== DEFAULT_LANG &&
          h(
            "span",
            { className: "note" },
            `${langName(lang)}版只在本地，不进站点。`
          ),
        !publish &&
          h(
            "span",
            { className: "note" },
            "没有指定发布记录文件（PUBLISH_RECORDS），不显示各平台的发布情况。"
          )
      ),
      h(
        "div",
        { className: "table-wrap" },
        h("table", {}, h("thead", {}, head), h("tbody", {}, ...rows))
      )
    );
  }

  draw();
  return { el: root, isDirty: () => pending.size > 0 };
}
