import type {
  Platform,
  PublishData,
  PublishRecord,
  RecordStatus,
} from "@/edit/types";

// 发布记录的计算：哪篇在哪个平台发了没有。和界面无关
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

export const recordsOf = (data: PublishData, slug: string, column: string) =>
  data.records.filter(
    r => r.articleSlug === slug && platformOf(r, data.platforms) === column
  );

export const STATUS_LABEL: Record<RecordStatus, string> = {
  rejected: "审核不通过",
  rejected_repeatedly: "多次不通过",
};
