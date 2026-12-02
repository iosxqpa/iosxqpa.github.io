import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { IMAGE_PREFIX, IMAGES_DIR, type ImageInfo } from "../types.ts";
import { EditError, exists, relPath } from "./files.ts";

/** 图片的文件名（不带扩展名）：英文、数字、连字符、下划线 */
export const IMAGE_STEM = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
};

/** 从文件名（或路径）认出图片格式，认不出是 null */
export function extOf(name: string): string | null {
  const ext = path.extname(name).slice(1).toLowerCase();
  const format = ext === "jpeg" ? "jpg" : ext;
  return format in TYPES ? format : null;
}

/** 从 Content-Type 认出图片格式，认不出是 null */
export function extOfType(type: string): string | null {
  const value = type.split(";")[0].trim().toLowerCase();
  return Object.entries(TYPES).find(([, t]) => t === value)?.[0] ?? null;
}

export const typeOf = (name: string) =>
  TYPES[extOf(name) ?? ""] ?? "application/octet-stream";

const md5 = (data: Buffer) => createHash("md5").update(data).digest("hex");

export function createImageStore(root: string) {
  const dir = path.join(root, IMAGES_DIR);

  async function names(): Promise<string[]> {
    if (!(await exists(dir))) return [];
    return (await readdir(dir, { withFileTypes: true }))
      .filter(entry => entry.isFile() && extOf(entry.name))
      .map(entry => entry.name)
      .sort();
  }

  /** 只认目录里已有的文件，传进来的名字不直接拼路径 */
  async function locate(name: string) {
    if (!(await names()).includes(name))
      throw new EditError(404, `没有这张图片：${name}`);
    return path.join(dir, name);
  }

  return {
    dir,
    names,
    locate,
    pathOf: (name: string) => path.join(dir, name),
    /** 正文里引用这张图片写的路径 */
    markdownPath: (name: string) => IMAGE_PREFIX + name,

    async list(): Promise<Omit<ImageInfo, "refs">[]> {
      return Promise.all(
        (await names()).map(async name => {
          const full = path.join(dir, name);
          return {
            name,
            file: relPath(root, full),
            size: (await stat(full)).size,
          };
        })
      );
    },

    async read(name: string) {
      return readFile(await locate(name));
    },

    /**
     * 存一张图片。stem 不写就用内容的 md5。内容一样的图片已经有了，就不再存，返回已有的那张。
     */
    async add(
      data: Buffer,
      ext: string,
      stem?: string
    ): Promise<{ name: string; existed: boolean }> {
      const format = extOf(`x.${ext}`);
      if (!format) throw new EditError(400, `不支持这种图片：${ext}`);
      if (!data.length) throw new EditError(400, "图片是空的");
      const hash = md5(data);
      const name = `${stem?.trim() || hash}.${format}`;
      if (!IMAGE_STEM.test(name.slice(0, -format.length - 1)))
        throw new EditError(400, "图片名只能用英文、数字、连字符和下划线");

      for (const existing of await names()) {
        if (md5(await readFile(path.join(dir, existing))) === hash)
          return { name: existing, existed: true };
      }
      if (await exists(path.join(dir, name)))
        throw new EditError(409, `已经有一张叫 ${name} 的图片，内容不一样`);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, name), data);
      return { name, existed: false };
    },
  };
}
