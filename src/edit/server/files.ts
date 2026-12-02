import { createHash } from "node:crypto";
import { access, readdir } from "node:fs/promises";
import path from "node:path";

export type FileEvent = "add" | "change" | "unlink";

/** 带 HTTP 状态码的错误：接口按它回状态码，命令行直接打印信息 */
export class EditError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const hashOf = (text: string | Buffer) =>
  createHash("sha1").update(text).digest("hex");

export async function exists(full: string) {
  try {
    await access(full);
    return true;
  } catch {
    return false;
  }
}

/** 仓库里的相对路径，统一用 / */
export const relPath = (root: string, full: string) =>
  path.relative(root, full).split(path.sep).join("/");

/** 显示用的路径：仓库里或旁边的用相对路径，离得远的用绝对路径 */
export function showPath(root: string, full: string) {
  const rel = relPath(root, full);
  return rel.startsWith("../../") ? full : rel;
}

/** 列出目录下所有文件（递归），跳过 skip 里的目录名 */
export async function walk(
  dir: string,
  skip: (full: string, name: string) => boolean
): Promise<string[]> {
  if (!(await exists(dir))) return [];
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (skip(full, entry.name)) continue;
    if (entry.isDirectory()) found.push(...(await walk(full, skip)));
    else if (entry.isFile()) found.push(full);
  }
  return found;
}
