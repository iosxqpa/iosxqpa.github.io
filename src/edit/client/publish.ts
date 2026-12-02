import type {
  Platform,
  PublishData,
  PublishRecord,
  RecordStatus,
} from "../types";
import { savePublish } from "./api";
import type { Ctx } from "./ctx";
import { field, formDialog, h, select, today } from "./dom";

/** 认不出平台的记录归到这一列 */
export const UNKNOWN = "";

export function platformOf(
  record: PublishRecord,
  platforms: Platform[]
): string {
  if (record.platform) return record.platform;
  if (!record.url) return UNKNOWN;
  let host: string;
  try {
    host = new URL(record.url).hostname;
  } catch {
    return UNKNOWN;
  }
  const known = platforms.find(p =>
    p.hosts.some(x => host === x || host.endsWith("." + x))
  );
  return known ? known.id : host.replace(/^www\./, "");
}

export const platformName = (id: string, platforms: Platform[]) =>
  id === UNKNOWN ? "没标平台" : (platforms.find(p => p.id === id)?.name ?? id);

/** 列：文件里写的平台，加上记录里出现过、但没写进平台列表的域名 */
export function columnsOf(data: PublishData): string[] {
  const extra = new Set<string>();
  for (const record of data.records) {
    const id = platformOf(record, data.platforms);
    if (id !== UNKNOWN && !data.platforms.some(p => p.id === id)) extra.add(id);
  }
  return [...data.platforms.map(p => p.id), ...[...extra].sort()];
}

/** 一篇文章在一个平台上的情况 */
export type CellState = "ok" | "missing" | "rejected" | "gave-up";

export function cellState(records: PublishRecord[]): CellState {
  if (!records.length) return "missing";
  if (records.some(r => !r.status)) return "ok";
  if (records.some(r => r.status === "rejected_repeatedly")) return "gave-up";
  return "rejected";
}

/** 还要再发一次的：没发过，或者审核没通过。多次不通过的算放弃，不再提醒 */
export const needsWork = (state: CellState) =>
  state === "missing" || state === "rejected";

const STATUS_LABEL: Record<RecordStatus, string> = {
  rejected: "审核不通过",
  rejected_repeatedly: "多次不通过",
};

export const recordsOf = (data: PublishData, slug: string, column: string) =>
  data.records.filter(
    r => r.articleSlug === slug && platformOf(r, data.platforms) === column
  );

/** 改发布记录文件；失败（比如被别处改过）时重新读取并提示 */
export async function mutatePublish(
  ctx: Ctx,
  change: (data: PublishData) => void
): Promise<string | void> {
  const current = ctx.state.publish;
  if (!current) return "没有指定发布记录文件";
  const data: PublishData = structuredClone({
    platforms: current.platforms,
    records: current.records,
  });
  change(data);
  try {
    ctx.state.publish = await savePublish(current.hash, data);
  } catch (err) {
    await ctx.reload();
    return (err as Error).message;
  }
}

type PostRef = { slug: string; title: string };

/** 记一条 / 改一条发布记录。record 传 null 是新记 */
export function openRecordDialog(
  ctx: Ctx,
  post: PostRef,
  column: string,
  record: PublishRecord | null,
  after: () => void
) {
  const data = ctx.state.publish!;
  const index = record ? data.records.indexOf(record) : -1;
  const platform = select(
    [
      ...columnsOf(data).map(
        id =>
          [id, `${platformName(id, data.platforms)}（${id}）`] as [
            string,
            string,
          ]
      ),
      [UNKNOWN, "按地址自动认"],
    ],
    column
  );
  const url = h("input", {
    type: "url",
    value: record?.url ?? "",
    placeholder: "https://",
    autocomplete: "off",
  });
  const date = h("input", {
    type: "date",
    value: record?.publishAt || today(),
    required: true,
  });
  const status = select(
    [
      ["", "发出去了"],
      ["rejected", "审核不通过"],
      ["rejected_repeatedly", "审核多次不通过（不再提醒）"],
    ],
    record?.status ?? ""
  );

  const dialog = formDialog({
    title: record ? "修改发布记录" : "记一条发布",
    sub: `${post.title} · ${post.slug}`,
    fields: [
      field("平台", platform),
      field("地址（还没有就留空）", url),
      h(
        "div",
        { className: "row" },
        field("日期", date),
        field("状态", status)
      ),
    ],
    async onSubmit() {
      const next: PublishRecord = {
        url: url.value.trim(),
        publishAt: date.value,
        articleSlug: post.slug,
      };
      // 平台能从地址认出来就不写 platform，认不出来（比如没地址）才写
      if (
        platform.value !== UNKNOWN &&
        platformOf(next, data.platforms) !== platform.value
      )
        next.platform = platform.value;
      if (status.value) next.status = status.value as RecordStatus;
      const error = await mutatePublish(ctx, d => {
        if (index >= 0) d.records[index] = next;
        else d.records.push(next);
      });
      return error;
    },
    deleteText: "删除这条",
    onDelete: record
      ? async () => {
          if (!confirm("删除这条发布记录？")) return "没有删除";
          const error = await mutatePublish(ctx, d => {
            d.records.splice(index, 1);
          });
          return error;
        }
      : undefined,
  });
  dialog.addEventListener("close", after, { once: true });
  url.focus();
}

/** 加一个平台 / 改一个平台。平台列表存在发布记录文件里 */
export function openPlatformDialog(
  ctx: Ctx,
  platform: Platform | null,
  after: () => void
) {
  const id = h("input", {
    type: "text",
    value: platform?.id ?? "",
    placeholder: "英文短名，比如 juejin",
    required: true,
    readOnly: !!platform,
  });
  const name = h("input", {
    type: "text",
    value: platform?.name ?? "",
    placeholder: "显示的名字，比如 掘金",
    required: true,
  });
  const hosts = h("input", {
    type: "text",
    value: platform?.hosts.join(", ") ?? "",
    placeholder: "juejin.cn",
  });
  const allowLinks = h("input", {
    type: "checkbox",
    checked: platform?.allowLinks ?? true,
  });

  const dialog = formDialog({
    title: platform ? `平台：${platform.name}` : "加一个平台",
    fields: [
      h("div", { className: "row" }, field("id", id), field("名字", name)),
      field(
        "域名",
        hosts,
        "用来从文章地址认出这个平台；多个用逗号隔开，子域名也算"
      ),
      h(
        "div",
        { className: "checks" },
        h("label", {}, allowLinks, " 正文里能带外链")
      ),
    ],
    async onSubmit() {
      const next: Platform = {
        id: id.value.trim(),
        name: name.value.trim(),
        hosts: hosts.value
          .split(/[,，\s]+/)
          .map(x => x.trim())
          .filter(Boolean),
        allowLinks: allowLinks.checked,
      };
      const error = await mutatePublish(ctx, d => {
        const index = d.platforms.findIndex(p => p.id === next.id);
        if (index >= 0 && !platform)
          throw new Error(`已经有 ${next.id} 这个平台`);
        if (index >= 0) d.platforms[index] = next;
        else d.platforms.push(next);
      });
      return error;
    },
    deleteText: "去掉这个平台",
    onDelete: platform
      ? async () => {
          if (!confirm(`去掉平台「${platform.name}」？发布记录不会删。`))
            return "没有去掉";
          const error = await mutatePublish(ctx, d => {
            d.platforms = d.platforms.filter(p => p.id !== platform.id);
          });
          return error;
        }
      : undefined,
  });
  dialog.addEventListener("close", after, { once: true });
}

/** 一篇文章在一个平台上的记录：每条一个日期链接加「改」，没有就是「没发」按钮 */
export function renderRecords(
  ctx: Ctx,
  post: PostRef,
  column: string,
  after: () => void,
  canAdd = true
): HTMLElement {
  const records = recordsOf(ctx.state.publish!, post.slug, column);
  const box = h("div", { className: `records ${cellState(records)}` });
  for (const record of records) {
    const label = record.status
      ? STATUS_LABEL[record.status]
      : record.publishAt || "已发";
    box.append(
      h(
        "div",
        { className: `record ${record.status ?? "sent"}` },
        record.url
          ? h(
              "a",
              {
                href: record.url,
                target: "_blank",
                rel: "noreferrer",
                title: `${record.publishAt} ${record.url}`,
              },
              label
            )
          : h(
              "span",
              { title: `${record.publishAt} 没有地址` },
              record.status ? label : `${label} 无地址`
            ),
        h(
          "button",
          {
            type: "button",
            className: "small",
            onclick: () => openRecordDialog(ctx, post, column, record, after),
          },
          "改"
        )
      )
    );
  }
  if (records.length > 1 && cellState(records) === "ok")
    box.append(h("div", { className: "note" }, `有 ${records.length} 条`));
  if (canAdd && column !== UNKNOWN)
    box.append(
      h(
        "button",
        {
          type: "button",
          className: records.length ? "small more" : "add",
          title: "记一条发布",
          onclick: () => openRecordDialog(ctx, post, column, null, after),
        },
        records.length ? "+" : "没发 · 记一条"
      )
    );
  return box;
}
