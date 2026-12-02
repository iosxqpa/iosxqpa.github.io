import { rename, rm } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_LANG,
  type DeleteOptions,
  type ImageInfo,
  type Plan,
  type Ref,
} from "../types.ts";
import {
  EditError,
  exists,
  type FileEvent,
  relPath,
  showPath,
} from "./files.ts";
import { createImageStore, extOf, IMAGE_STEM } from "./images.ts";
import type { createPostStore } from "./posts.ts";
import type { createPublishStore } from "./publish.ts";
import {
  findImageRefs,
  findLinks,
  renameLinks,
  rewriteImageRefs,
  unlink,
} from "./refs.ts";

type Deps = {
  root: string;
  posts: ReturnType<typeof createPostStore>;
  images: ReturnType<typeof createImageStore>;
  publish: ReturnType<typeof createPublishStore>;
  onFile: (event: FileEvent, file: string) => void;
};

/**
 * 牵涉多个文件的改名和删除：先搜出所有引用，apply 为 false 时只返回会做什么（预览），
 * 为 true 时照着做。编辑页和命令行（src/edit/cli.ts）用的是同一套。
 */
export function createOps({ root, posts, images, publish, onFile }: Deps) {
  const rel = (full: string) => relPath(root, full);

  /** 所有语言的文章文件（绝对路径） */
  async function postFiles() {
    return (await posts.list()).map(p => path.join(root, p.file));
  }

  async function recordRefs(slug: string): Promise<Ref[]> {
    const data = await publish.read();
    if (!data || !publish.file) return [];
    const refs: Ref[] = [];
    data.records.forEach((record, index) => {
      if (record.articleSlug !== slug) return;
      refs.push({
        file: showPath(root, publish.file!),
        line: index + 1,
        text: [record.platform, record.publishAt, record.url || "（没有地址）"]
          .filter(Boolean)
          .join(" "),
        kind: "record",
        removable: true,
      });
    });
    return refs;
  }

  const changed = (files: string[]) =>
    files.forEach(file => onFile("change", file));

  return {
    async listImages(): Promise<ImageInfo[]> {
      const refs = await findImageRefs(root, await postFiles());
      return (await images.list()).map(image => ({
        ...image,
        refs: refs.get(images.pathOf(image.name)) ?? [],
      }));
    },

    /** 文章改 slug：所有语言版本一起改文件名，链接和发布记录跟着改 */
    async renamePost(slug: string, to: string, apply: boolean): Promise<Plan> {
      posts.checkSlug(to);
      if (to === slug) throw new EditError(400, "新文件名和原来一样");
      const files = await posts.filesOf(slug);
      if (!files.some(f => f.lang === DEFAULT_LANG))
        throw new EditError(404, `没有这篇中文文章：${slug}`);
      const moves = files.map(f => ({
        from: f.full,
        to: posts.pathOf(f.lang, to),
      }));
      for (const move of moves)
        if (await exists(move.to))
          throw new EditError(409, `已经有 ${rel(move.to)}`);

      const plan: Plan = {
        files: moves.map(m => ({ from: rel(m.from), to: rel(m.to) })),
        refs: [...(await findLinks(root, slug)), ...(await recordRefs(slug))],
        images: [],
        applied: false,
      };
      if (!apply) return plan;

      for (const move of moves) {
        await rename(move.from, move.to);
        onFile("unlink", move.from);
        onFile("add", move.to);
      }
      changed(await renameLinks(root, slug, to));
      await publish.renameSlug(slug, to);
      return { ...plan, applied: true };
    },

    /**
     * 删文章。中文版：所有语言版本一起删，别处的链接和发布记录算引用；
     * 别的语言版本：只删这一个文件（它不进站点，没人链接它）。
     */
    async deletePost(
      lang: string,
      slug: string,
      options: DeleteOptions,
      apply: boolean
    ): Promise<Plan> {
      const isZh = lang === DEFAULT_LANG;
      const files = isZh
        ? (await posts.filesOf(slug)).map(f => f.full)
        : [await posts.locate(lang, slug)];
      if (!files.length) throw new EditError(404, `没有这篇文章：${slug}`);

      const refs = isZh
        ? [
            ...(await findLinks(root, slug)).filter(
              ref => !files.some(file => rel(file) === ref.file)
            ),
            ...(await recordRefs(slug)),
          ]
        : [];
      // 只被要删的这些文件用到的图片
      const imageRefs = await findImageRefs(root, await postFiles());
      const deleted = new Set(files.map(rel));
      const onlyHere = (await images.names()).filter(name => {
        const used = imageRefs.get(images.pathOf(name)) ?? [];
        return used.length > 0 && used.every(ref => deleted.has(ref.file));
      });

      const plan: Plan = {
        files: files.map(file => ({ from: rel(file) })),
        refs,
        images: onlyHere,
        applied: false,
      };
      if (!apply) return plan;

      if (options.removeRefs && isZh) {
        changed(await unlink(root, slug, files));
        await publish.deleteSlug(slug);
      }
      if (options.deleteImages)
        for (const name of onlyHere) {
          await rm(images.pathOf(name));
          onFile("unlink", images.pathOf(name));
        }
      for (const file of files) {
        await rm(file);
        onFile("unlink", file);
      }
      return { ...plan, applied: true };
    },

    /** 图片改名：文章里引用它的路径跟着改；扩展名不变 */
    async renameImage(
      name: string,
      stem: string,
      apply: boolean
    ): Promise<Plan> {
      const from = await images.locate(name);
      if (!IMAGE_STEM.test(stem))
        throw new EditError(400, "图片名只能用英文、数字、连字符和下划线");
      const toName = `${stem}.${extOf(name)}`;
      if (toName === name) throw new EditError(400, "新名字和原来一样");
      const to = images.pathOf(toName);
      if (await exists(to)) throw new EditError(409, `已经有 ${toName}`);

      const all = await postFiles();
      const plan: Plan = {
        files: [{ from: rel(from), to: rel(to) }],
        refs: (await findImageRefs(root, all)).get(from) ?? [],
        images: [],
        applied: false,
      };
      if (!apply) return plan;

      await rename(from, to);
      onFile("unlink", from);
      onFile("add", to);
      changed(await rewriteImageRefs(all, from, toName));
      return { ...plan, applied: true };
    },

    async deleteImage(
      name: string,
      options: DeleteOptions,
      apply: boolean
    ): Promise<Plan> {
      const full = await images.locate(name);
      const all = await postFiles();
      const plan: Plan = {
        files: [{ from: rel(full) }],
        refs: (await findImageRefs(root, all)).get(full) ?? [],
        images: [],
        applied: false,
      };
      if (!apply) return plan;

      if (options.removeRefs) changed(await rewriteImageRefs(all, full, null));
      await rm(full);
      onFile("unlink", full);
      return { ...plan, applied: true };
    },
  };
}
