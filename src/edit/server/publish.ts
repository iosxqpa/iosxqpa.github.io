import { readFile, writeFile } from "node:fs/promises";
import type {
  Platform,
  PublishData,
  PublishRecord,
  PublishState,
} from "../types.ts";
import { EditError, hashOf } from "./files.ts";

const STATUSES = ["rejected", "rejected_repeatedly"];

// 只留认识的字段，可选字段空了就不写
function clean(data: PublishData): PublishData {
  const platforms: Platform[] = data.platforms.map(p => ({
    id: String(p.id).trim(),
    name: String(p.name).trim(),
    hosts: p.hosts.map(host => String(host).trim()).filter(Boolean),
    allowLinks: p.allowLinks !== false,
  }));
  if (platforms.some(p => !p.id || !p.name))
    throw new EditError(400, "平台的 id 和名字都要写");
  if (new Set(platforms.map(p => p.id)).size !== platforms.length)
    throw new EditError(400, "平台的 id 不能重复");

  const records: PublishRecord[] = data.records.map(r => {
    const record: PublishRecord = {
      url: String(r.url ?? "").trim(),
      publishAt: String(r.publishAt ?? ""),
      articleSlug: String(r.articleSlug ?? ""),
    };
    if (!record.articleSlug) throw new EditError(400, "发布记录要写是哪篇文章");
    if (r.platform) record.platform = String(r.platform);
    if (r.status && STATUSES.includes(r.status)) record.status = r.status;
    return record;
  });
  return { platforms, records };
}

/** file：发布记录文件的绝对路径；没指定就是 null，这时发布记录的功能都不出现 */
export function createPublishStore(file: string | null) {
  async function readText(): Promise<string | null> {
    try {
      return await readFile(file!, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async function read(): Promise<PublishState | null> {
    if (!file) return null;
    const text = await readText();
    // 文件还不存在：当成空的，第一次保存时建出来
    if (text === null) return { platforms: [], records: [], hash: "" };
    let data: PublishData;
    try {
      data = JSON.parse(text);
    } catch {
      throw new EditError(422, `${file} 不是合法的 JSON`);
    }
    if (!Array.isArray(data?.platforms) || !Array.isArray(data?.records))
      throw new EditError(
        422,
        `${file} 的格式不对，应该是 { "platforms": [...], "records": [...] }`
      );
    return { ...data, hash: hashOf(text) };
  }

  async function write(data: PublishData): Promise<PublishState> {
    const text = JSON.stringify(clean(data), null, 2) + "\n";
    await writeFile(file!, text);
    return (await read())!;
  }

  return {
    /** 记录文件的绝对路径，没指定是 null */
    file,
    read,

    async save(hash: string, data: PublishData): Promise<PublishState> {
      const current = await read();
      if (!current) throw new EditError(400, "没有指定发布记录文件");
      if (current.hash !== hash)
        throw new EditError(
          409,
          "发布记录文件刚才被别处改过，没有保存，已经重新读取，请再操作一次。"
        );
      return write(data);
    },

    /** 删文章时一起删它的发布记录 */
    async deleteSlug(slug: string) {
      const current = await read();
      if (!current?.records.some(r => r.articleSlug === slug)) return;
      await write({
        platforms: current.platforms,
        records: current.records.filter(r => r.articleSlug !== slug),
      });
    },

    /** 文章改了文件名，记录里的 articleSlug 跟着改 */
    async renameSlug(from: string, to: string) {
      const current = await read();
      if (!current?.records.some(r => r.articleSlug === from)) return;
      await write({
        platforms: current.platforms,
        records: current.records.map(r =>
          r.articleSlug === from ? { ...r, articleSlug: to } : r
        ),
      });
    },
  };
}
