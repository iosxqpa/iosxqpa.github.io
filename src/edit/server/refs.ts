import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Ref } from "../types.ts";
import { relPath, walk } from "./files.ts";

// 找引用：文章被谁链接（/blog/<slug>），图片被谁用（Markdown 图片、<img>、ogImage）。
// 文件不多，直接读一遍；不依赖 rg、fd，命令行和开发服务器里都一样能用。

const TEXT_FILE = /\.(md|mdx|ts|js|mjs|astro|json|ya?ml)$/;
const MARKDOWN = /\.mdx?$/;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 能出现文章链接的文件：src 下的文本文件，编辑模式自己的代码不算 */
export async function linkSources(root: string): Promise<string[]> {
  const editDir = path.join(root, "src", "edit");
  return (
    await walk(
      path.join(root, "src"),
      (full, name) => full === editDir || name === "node_modules"
    )
  ).filter(file => TEXT_FILE.test(file));
}

/** 指向这篇文章的网址：/blog/<slug>，后面不能紧跟别的 slug 字符（免得 a 匹配到 a-b） */
const linkPattern = (slug: string) =>
  new RegExp(`/blog/${escape(slug)}(?![A-Za-z0-9_-])`, "g");

const MD_LINK = /\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

type FileLines = { full: string; lines: string[] };

async function readLines(files: string[]): Promise<FileLines[]> {
  return Promise.all(
    files.map(async full => ({
      full,
      lines: (await readFile(full, "utf8")).split("\n"),
    }))
  );
}

const shorten = (line: string) => {
  const text = line.trim();
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
};

/** 链接到这篇文章的地方 */
export async function findLinks(root: string, slug: string): Promise<Ref[]> {
  const refs: Ref[] = [];
  for (const { full, lines } of await readLines(await linkSources(root))) {
    lines.forEach((line, index) => {
      const pattern = linkPattern(slug);
      if (!pattern.test(line)) return;
      // Markdown 里写成 [文字](地址) 的能自动去掉链接、留下文字
      const removable =
        MARKDOWN.test(full) &&
        [...line.matchAll(MD_LINK)].some(m => linkPattern(slug).test(m[2]));
      refs.push({
        file: relPath(root, full),
        line: index + 1,
        text: shorten(line),
        kind: "link",
        removable,
      });
    });
  }
  return refs;
}

/** 把指向 from 的网址都改成 to；返回改了的文件 */
export async function renameLinks(
  root: string,
  from: string,
  to: string
): Promise<string[]> {
  const changed: string[] = [];
  for (const full of await linkSources(root)) {
    const text = await readFile(full, "utf8");
    const next = text.replace(linkPattern(from), `/blog/${to}`);
    if (next === text) continue;
    await writeFile(full, next);
    changed.push(full);
  }
  return changed;
}

/** 去掉 Markdown 里指向这篇文章的链接，只留文字；返回改了的文件 */
export async function unlink(
  root: string,
  slug: string,
  skip: string[]
): Promise<string[]> {
  const changed: string[] = [];
  for (const full of await linkSources(root)) {
    if (!MARKDOWN.test(full) || skip.includes(full)) continue;
    const text = await readFile(full, "utf8");
    const next = text.replace(MD_LINK, (all, label: string, href: string) =>
      linkPattern(slug).test(href) ? label : all
    );
    if (next === text) continue;
    await writeFile(full, next);
    changed.push(full);
  }
  return changed;
}

// ---- 图片 ----

const MD_IMAGE =
  /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
const HTML_IMAGE = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
const OG_IMAGE = /^ogImage:\s*["']?([^"'\s]+)["']?\s*$/;

/** 一行里引用到的本地图片：[整段写法, 路径, 解析出来的绝对路径] */
function imagesInLine(
  line: string,
  dir: string
): { match: string; src: string; target: string; whole: boolean }[] {
  const found: {
    match: string;
    src: string;
    target: string;
    whole: boolean;
  }[] = [];
  const add = (match: string, src: string, whole = false) => {
    // 网址、站内绝对路径（public/）、锚点不是这里管的图片
    if (/^[a-z][a-z0-9+.-]*:/i.test(src) || /^[/#]/.test(src)) return;
    let decoded = src;
    try {
      decoded = decodeURI(src);
    } catch {
      /* 保持原样 */
    }
    found.push({ match, src, target: path.resolve(dir, decoded), whole });
  };
  for (const m of line.matchAll(MD_IMAGE)) add(m[0], m[1]);
  for (const m of line.matchAll(HTML_IMAGE)) add(m[0], m[1]);
  const og = line.match(OG_IMAGE);
  if (og) add(og[0], og[1], true);
  return found;
}

/** 所有文章里的图片引用，按图片的绝对路径分组 */
export async function findImageRefs(
  root: string,
  postFiles: string[]
): Promise<Map<string, Ref[]>> {
  const byImage = new Map<string, Ref[]>();
  for (const { full, lines } of await readLines(postFiles)) {
    lines.forEach((line, index) => {
      for (const { target } of imagesInLine(line, path.dirname(full))) {
        const refs = byImage.get(target) ?? [];
        refs.push({
          file: relPath(root, full),
          line: index + 1,
          text: shorten(line),
          kind: "image",
          removable: true,
        });
        byImage.set(target, refs);
      }
    });
  }
  return byImage;
}

/**
 * 改写引用某张图片的地方：to 是新文件名时改路径，to 是 null 时去掉引用
 * （去掉后这一行空了就整行删掉，免得留下连着的空行）。返回改了的文件。
 */
export async function rewriteImageRefs(
  postFiles: string[],
  image: string,
  to: string | null
): Promise<string[]> {
  const changed: string[] = [];
  for (const { full, lines } of await readLines(postFiles)) {
    const out: string[] = [];
    let dirty = false;
    for (const line of lines) {
      const hits = imagesInLine(line, path.dirname(full)).filter(
        hit => hit.target === image
      );
      if (!hits.length) {
        out.push(line);
        continue;
      }
      dirty = true;
      let next = line;
      for (const hit of hits) {
        if (to === null) {
          next = hit.whole ? "" : next.replace(hit.match, "");
        } else {
          const dir = hit.src.slice(0, hit.src.lastIndexOf("/") + 1);
          next = next.replace(hit.match, hit.match.replace(hit.src, dir + to));
        }
      }
      if (to === null && !next.trim()) {
        // 整行只剩图片：删掉这一行；前后都是空行时再删一个空行
        if (out.at(-1)?.trim() === "") out.pop();
        continue;
      }
      out.push(next);
    }
    if (!dirty) continue;
    await writeFile(full, out.join("\n"));
    changed.push(full);
  }
  return changed;
}
