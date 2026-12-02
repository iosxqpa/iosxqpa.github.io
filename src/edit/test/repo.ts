import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createStores } from "../server/api.ts";

/** 一篇文章的文件内容 */
export const post = (title: string, body = "正文\n", extra = "") =>
  `---\ntitle: ${title}\ndescription: 描述\npublishedAt: 2026-11-30\n${extra}---\n${body}`;

/** 在临时目录里搭一个小仓库：files 的键是相对路径，值是内容（字符串或 Buffer） */
export async function makeRepo(files: Record<string, string | Buffer>) {
  const root = await mkdtemp(path.join(tmpdir(), "edit-test-"));
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(root, file);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  const publishFile = path.join(root, "records.json");
  const stores = createStores(root, publishFile, () => {});
  return {
    root,
    ...stores,
    read: (file: string) => readFile(path.join(root, file), "utf8"),
    exists: async (file: string) =>
      readFile(path.join(root, file)).then(
        () => true,
        () => false
      ),
    records: async () =>
      JSON.parse(await readFile(publishFile, "utf8")).records as {
        articleSlug: string;
      }[],
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

export const POSTS = "src/content/posts";
