import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Document, isScalar, isSeq, parseDocument } from "yaml";
import {
  DEFAULT_LANG,
  type PostChange,
  type PostInfo,
  type PostMeta,
} from "../types.ts";
import { EditError, exists, hashOf, type FileEvent } from "./files.ts";

// 和 src/content.config.ts 的 BLOG_PATH 一致。中文是 <slug>.md，别的语言是同一个目录里的 <slug>.<lang>.md
export const POSTS_DIR = "src/content/posts";
const LANG_FILE = /^[^_.][^.]*\.([a-z]{2,3}(?:-[A-Za-z0-9]+)?)\.mdx?$/;

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// schema 里必填的字段：空了也留着，不删
const REQUIRED: (keyof PostMeta)[] = ["title", "description", "publishedAt"];
const YAML_STYLE = { lineWidth: 0, flowCollectionPadding: false };

function splitFile(text: string, file: string) {
  const match = text.match(FRONTMATTER);
  if (!match) throw new EditError(422, `${file} 开头没有 YAML 头`);
  return { yaml: match[1], body: text.slice(match[0].length) };
}

const str = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

function toMeta(doc: Document): PostMeta {
  const data = (doc.toJS() ?? {}) as Record<string, unknown>;
  const order = Number(data.seriesOrder);
  return {
    title: str(data.title),
    description: str(data.description),
    publishedAt: str(data.publishedAt),
    updatedAt: str(data.updatedAt),
    draft: data.draft === true,
    tags: Array.isArray(data.tags) ? data.tags.map(str) : [],
    series: str(data.series),
    seriesOrder:
      data.seriesOrder != null && !Number.isNaN(order) ? order : null,
    hideToc: data.hideToc === true,
    ogImage: str(data.ogImage),
    canonicalURL: str(data.canonicalURL),
  };
}

function validate(meta: PostMeta, lang: string): string[] {
  const errors: string[] = [];
  const isDate = (value: string) => !Number.isNaN(new Date(value).getTime());
  if (!meta.title.trim()) errors.push("标题不能空");
  if (!meta.draft && !meta.description.trim())
    errors.push("描述不能空（草稿可以先不写）");
  // 别的语言版本不进站点，发布日期可以不写
  if (
    lang === DEFAULT_LANG
      ? !isDate(meta.publishedAt)
      : meta.publishedAt && !isDate(meta.publishedAt)
  )
    errors.push("发布日期不是一个日期");
  if (meta.updatedAt && !isDate(meta.updatedAt))
    errors.push("更新日期不是一个日期");
  if (
    meta.seriesOrder !== null &&
    (!Number.isInteger(meta.seriesOrder) || meta.seriesOrder < 1)
  )
    errors.push("合集里的顺序要是 1 起的整数");
  if (meta.tags.some(tag => !tag.trim())) errors.push("标签不能是空的");
  return errors;
}

/** 只动变了的字段，别的字段、注释、写法（比如 tags 是 [a, b] 还是一行一个）保持原样 */
function applyMeta(doc: Document, current: PostMeta, next: Partial<PostMeta>) {
  const keys = Object.keys(next) as (keyof PostMeta)[];
  for (const key of keys) {
    const value = next[key];
    if (value === undefined) continue;
    if (JSON.stringify(value) === JSON.stringify(current[key])) continue;

    const empty =
      value === "" ||
      value === false ||
      value === null ||
      (Array.isArray(value) && value.length === 0);
    if (empty && !REQUIRED.includes(key)) {
      doc.delete(key);
      continue;
    }

    const node = doc.get(key, true);
    if (Array.isArray(value)) {
      const seq = doc.createNode(value);
      if (isSeq(seq)) seq.flow = isSeq(node) ? node.flow : true;
      doc.set(key, seq);
    } else if (isScalar(node)) {
      node.value = value;
    } else {
      doc.set(key, value);
    }
  }
}

const assemble = (doc: Document, body: string) =>
  `---\n${doc.toString(YAML_STYLE)}---\n${body}`;

/** onFile：写、建、删一个文件后调用，传绝对路径 */
export function createPostStore(
  root: string,
  onFile: (event: FileEvent, file: string) => void
) {
  const postsDir = path.join(root, POSTS_DIR);
  const dirOf = () => postsDir;
  const suffixOf = (lang: string) => (lang === DEFAULT_LANG ? "" : `.${lang}`);

  /** 有哪些语言：中文，加上文章目录里出现过的 <slug>.<lang>.md 的语言 */
  async function langs(): Promise<string[]> {
    const found = new Set(
      (await readdir(postsDir, { withFileTypes: true }))
        .filter(entry => entry.isFile())
        .map(entry => entry.name.match(LANG_FILE)?.[1])
        .filter((lang): lang is string => !!lang && lang !== DEFAULT_LANG)
    );
    return [DEFAULT_LANG, ...[...found].sort()];
  }

  async function checkLang(lang: string) {
    if (!(await langs()).includes(lang))
      throw new EditError(404, `没有这个语言：${lang}`);
  }

  // 只看文章目录这一层；.imgs 是图片
  async function findFiles(lang: string): Promise<string[]> {
    const name = new RegExp(
      `^[^_.][^.]*${suffixOf(lang).replace(".", "\\.")}\\.mdx?$`
    );
    return (await readdir(postsDir, { withFileTypes: true }))
      .filter(entry => entry.isFile() && name.test(entry.name))
      .map(entry => path.join(postsDir, entry.name));
  }

  const slugOf = (lang: string, full: string) =>
    path
      .relative(dirOf(), full)
      .split(path.sep)
      .join("/")
      .replace(/\.mdx?$/, "")
      .slice(0, lang === DEFAULT_LANG ? undefined : -suffixOf(lang).length);

  async function read(lang: string, full: string) {
    const file = path.relative(root, full).split(path.sep).join("/");
    const text = await readFile(full, "utf8");
    const { yaml, body } = splitFile(text, file);
    const doc = parseDocument(yaml);
    if (doc.errors.length)
      throw new EditError(
        422,
        `${file} 的 YAML 头有错：${doc.errors[0].message}`
      );
    const info: PostInfo = {
      slug: slugOf(lang, full),
      lang,
      file,
      hash: hashOf(text),
      meta: toMeta(doc),
    };
    return { info, doc, body };
  }

  // 只认扫出来的文件，传进来的 slug 不直接拼路径
  async function find(lang: string, slug: string) {
    await checkLang(lang);
    return (await findFiles(lang)).find(file => slugOf(lang, file) === slug);
  }

  async function locate(lang: string, slug: string) {
    const full = await find(lang, slug);
    if (!full) throw new EditError(404, `没有这篇文章：${slug}（${lang}）`);
    return full;
  }

  function checkSlug(slug: string) {
    if (!SLUG.test(slug))
      throw new EditError(
        400,
        "文件名只能用小写英文、数字和连字符，比如 my-new-post"
      );
  }

  /** 不带哈希检查地改几个字段：每次都从磁盘上最新的内容改，只动这几个字段 */
  async function patch(lang: string, slug: string, changes: Partial<PostMeta>) {
    const full = await locate(lang, slug);
    const { info, doc, body } = await read(lang, full);
    applyMeta(doc, info.meta, changes);
    const text = assemble(doc, body);
    if (hashOf(text) !== info.hash) {
      await writeFile(full, text);
      onFile("change", full);
    }
  }

  return {
    langs,

    /** 所有语言的文章 */
    async list(): Promise<PostInfo[]> {
      const all: PostInfo[] = [];
      for (const lang of await langs())
        for (const full of await findFiles(lang))
          all.push((await read(lang, full)).info);
      return all;
    },

    async open(
      lang: string,
      slug: string
    ): Promise<{ info: PostInfo; body: string }> {
      const { info, body } = await read(lang, await locate(lang, slug));
      return { info, body };
    },

    async save(
      lang: string,
      slug: string,
      hash: string,
      change: PostChange
    ): Promise<PostInfo> {
      const full = await locate(lang, slug);
      const { info, doc, body } = await read(lang, full);
      if (info.hash !== hash)
        throw new EditError(
          409,
          "这个文件刚才被别处改过，没有保存。刷新页面拿到最新内容再改。"
        );
      if (change.meta) {
        const errors = validate(change.meta, lang);
        if (errors.length) throw new EditError(400, errors.join("；"));
        applyMeta(doc, info.meta, change.meta);
      }
      const text = assemble(doc, change.body ?? body);
      if (hashOf(text) !== info.hash) {
        await writeFile(full, text);
        onFile("change", full);
      }
      return (await read(lang, full)).info;
    },

    patch,

    /** 把更新日期写成 date（YYYY-MM-DD）。草稿还没发布，不写；已经是这一天的不动 */
    async touch(
      lang: string,
      slug: string,
      date: string
    ): Promise<"updated" | "draft" | "same"> {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
        throw new EditError(400, `日期要写成 YYYY-MM-DD：${date}`);
      const { info } = await read(lang, await locate(lang, slug));
      if (info.meta.draft) return "draft";
      if (info.meta.updatedAt === date) return "same";
      await patch(lang, slug, { updatedAt: date });
      return "updated";
    },

    /** 按给的顺序把合集里的顺序写成 1、2、3… */
    async reorder(lang: string, slugs: string[]) {
      for (const [index, slug] of slugs.entries())
        await patch(lang, slug, { seriesOrder: index + 1 });
    },

    /** 新建一篇草稿。别的语言只能给已有的中文文章建，slug 和中文的一样 */
    async create(lang: string, slug: string, title: string): Promise<void> {
      checkSlug(slug);
      await checkLang(lang);
      if (!title.trim()) throw new EditError(400, "标题不能空");
      if (await find(lang, slug))
        throw new EditError(409, `已经有 ${slug} 这篇文章（${lang}）`);
      if (lang !== DEFAULT_LANG && !(await find(DEFAULT_LANG, slug)))
        throw new EditError(
          400,
          `没有 ${slug} 这篇中文文章，别的语言版本要跟着中文的 slug`
        );
      const full = path.join(dirOf(), `${slug}${suffixOf(lang)}.md`);
      if (await exists(full))
        throw new EditError(409, `已经有 ${path.relative(root, full)}`);
      const doc = new Document({
        title: title.trim(),
        description: "",
        publishedAt: new Date().toLocaleDateString("sv"),
        draft: true,
      });
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, assemble(doc, "\n"));
      onFile("add", full);
    },

    /** 一篇文章所有语言版本的文件，中文在前 */
    async filesOf(slug: string): Promise<{ lang: string; full: string }[]> {
      const found: { lang: string; full: string }[] = [];
      for (const lang of await langs()) {
        const full = await find(lang, slug);
        if (full) found.push({ lang, full });
      }
      return found;
    },

    /** 一个语言版本的文件名应该是什么（不管存不存在） */
    pathOf: (lang: string, slug: string) =>
      path.join(postsDir, `${slug}${suffixOf(lang)}.md`),

    checkSlug,
    locate,
  };
}
