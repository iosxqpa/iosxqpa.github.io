import type { IncomingMessage, ServerResponse } from "node:http";
import {
  DEFAULT_LANG,
  type DeleteOptions,
  type EditState,
  type PostChange,
  type PostMeta,
  type PublishData,
} from "../types.ts";
import { EditError, type FileEvent } from "./files.ts";
import { createImageStore, extOf, extOfType, typeOf } from "./images.ts";
import { createOps } from "./ops.ts";
import { createPostStore } from "./posts.ts";
import { createPublishStore } from "./publish.ts";

const MAX_IMAGE = 30 * 1024 * 1024;

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new EditError(413, "文件太大");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  try {
    return JSON.parse(
      (await readBody(req, 5 * 1024 * 1024)).toString("utf8")
    ) as T;
  } catch (err) {
    if (err instanceof EditError) throw err;
    throw new EditError(400, "请求内容不是 JSON");
  }
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

/** 一个仓库的所有读写：编辑页的接口和命令行都用它 */
export function createStores(
  root: string,
  publishFile: string | null,
  onFile: (event: FileEvent, file: string) => void
) {
  const posts = createPostStore(root, onFile);
  const images = createImageStore(root);
  const publish = createPublishStore(publishFile);
  const ops = createOps({ root, posts, images, publish, onFile });
  return { posts, images, publish, ops };
}

export type ApiOptions = {
  /** 仓库根目录 */
  root: string;
  /** 发布记录文件的绝对路径，没指定是 null */
  publishFile: string | null;
  onFile: (event: FileEvent, file: string) => void;
};

/** 编辑页用的接口，挂在开发服务器的 /_edit-api 下 */
export function createApi({ root, publishFile, onFile }: ApiOptions) {
  const { posts, images, publish, ops } = createStores(
    root,
    publishFile,
    onFile
  );

  async function handle(
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<unknown> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const route = `${req.method} ${url.pathname.replace(/\/$/, "") || "/"}`;
    const slug = url.searchParams.get("slug") ?? "";
    const lang = url.searchParams.get("lang") || DEFAULT_LANG;
    const name = url.searchParams.get("name") ?? "";

    switch (route) {
      case "GET /state": {
        const state: EditState = {
          langs: await posts.langs(),
          posts: await posts.list(),
          publish: await publish.read(),
        };
        return state;
      }
      case "GET /post":
        return posts.open(lang, slug);
      case "PUT /post": {
        const body = await readJson<PostChange & { hash: string }>(req);
        return posts.save(lang, slug, body.hash, {
          meta: body.meta,
          body: body.body,
        });
      }
      case "PATCH /post":
        await posts.patch(lang, slug, await readJson<Partial<PostMeta>>(req));
        return {};
      case "POST /post/create": {
        const body = await readJson<{ slug: string; title: string }>(req);
        await posts.create(lang, body.slug, body.title);
        return {};
      }
      case "POST /post/rename": {
        if (lang !== DEFAULT_LANG)
          throw new EditError(400, "只能在中文版改文件名，别的语言跟着改");
        const body = await readJson<{ to: string; apply?: boolean }>(req);
        return ops.renamePost(slug, body.to, !!body.apply);
      }
      case "POST /post/delete": {
        const body = await readJson<DeleteOptions & { apply?: boolean }>(req);
        return ops.deletePost(lang, slug, body, !!body.apply);
      }
      case "POST /reorder": {
        const { slugs } = await readJson<{ slugs: string[] }>(req);
        await posts.reorder(lang, slugs);
        return {};
      }
      case "PUT /publish": {
        const body = await readJson<PublishData & { hash: string }>(req);
        return publish.save(body.hash, body);
      }

      case "GET /images":
        return { images: await ops.listImages() };
      case "GET /image/raw": {
        const data = await images.read(name);
        res.statusCode = 200;
        res.setHeader("Content-Type", typeOf(name));
        res.setHeader("Cache-Control", "no-store");
        res.end(data);
        return undefined;
      }
      // 上传：请求体是图片本身；name 是不带扩展名的文件名，不写用 md5
      case "POST /images": {
        const ext =
          extOf(url.searchParams.get("filename") ?? "") ??
          extOfType(req.headers["content-type"] ?? "");
        if (!ext) throw new EditError(400, "认不出图片格式");
        const saved = await images.add(
          await readBody(req, MAX_IMAGE),
          ext,
          url.searchParams.get("stem") ?? undefined
        );
        if (!saved.existed) onFile("add", images.pathOf(saved.name));
        return { ...saved, path: images.markdownPath(saved.name) };
      }
      case "POST /image/rename": {
        const body = await readJson<{ to: string; apply?: boolean }>(req);
        return ops.renameImage(name, body.to, !!body.apply);
      }
      case "POST /image/delete": {
        const body = await readJson<DeleteOptions & { apply?: boolean }>(req);
        return ops.deleteImage(name, body, !!body.apply);
      }
    }
    throw new EditError(404, "没有这个接口");
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const data = await handle(req, res);
      if (data !== undefined) send(res, 200, data);
    } catch (err) {
      if (err instanceof EditError)
        send(res, err.status, { error: err.message });
      else
        send(res, 500, {
          error: err instanceof Error ? err.message : String(err),
        });
    }
  };
}
