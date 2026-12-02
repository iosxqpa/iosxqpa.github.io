import type {
  ApiError,
  DeleteOptions,
  ImageInfo,
  Plan,
  EditState,
  PostChange,
  PostInfo,
  PostMeta,
  PublishData,
  PublishState,
} from "@/edit/types";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/_edit-api${path}`, init);
  const data = (await res.json()) as T | ApiError;
  if (!res.ok) throw new Error((data as ApiError).error ?? res.statusText);
  return data as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const q = (lang: string, slug = "") =>
  `?lang=${encodeURIComponent(lang)}&slug=${encodeURIComponent(slug)}`;

export const getState = () => call<EditState>("/state");

export const openPost = (lang: string, slug: string) =>
  call<{ info: PostInfo; body: string }>(`/post${q(lang, slug)}`);

export const savePost = (
  lang: string,
  slug: string,
  hash: string,
  change: PostChange
) => call<PostInfo>(`/post${q(lang, slug)}`, json("PUT", { hash, ...change }));

export const patchPost = (
  lang: string,
  slug: string,
  changes: Partial<PostMeta>
) => call<object>(`/post${q(lang, slug)}`, json("PATCH", changes));

export const createPost = (lang: string, slug: string, title: string) =>
  call<object>(`/post/create${q(lang)}`, json("POST", { slug, title }));

/** 只能从中文改，别的语言版本跟着改。apply 为 false 只看会改到什么 */
export const renamePost = (slug: string, to: string, apply: boolean) =>
  call<Plan>(`/post/rename${q("zh", slug)}`, json("POST", { to, apply }));

export const deletePost = (
  lang: string,
  slug: string,
  options: DeleteOptions,
  apply: boolean
) =>
  call<Plan>(
    `/post/delete${q(lang, slug)}`,
    json("POST", { ...options, apply })
  );

// ---- 图片 ----

const n = (name: string) => `?name=${encodeURIComponent(name)}`;

export const listImages = () =>
  call<{ images: ImageInfo[] }>("/images").then(data => data.images);

/** 图片本身，给 <img> 用；v 用来在图片改了以后绕过缓存 */
export const imageUrl = (name: string, v = "") =>
  `/_edit-api/image/raw${n(name)}${v ? `&v=${encodeURIComponent(v)}` : ""}`;

/** 存一张图片；stem 不带扩展名，不写用 md5。内容一样的已经有了就返回已有的 */
export const uploadImage = (file: Blob, filename: string, stem = "") =>
  call<{ name: string; existed: boolean; path: string }>(
    `/images?filename=${encodeURIComponent(filename)}&stem=${encodeURIComponent(stem)}`,
    {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    }
  );

export const renameImage = (name: string, to: string, apply: boolean) =>
  call<Plan>(`/image/rename${n(name)}`, json("POST", { to, apply }));

export const deleteImage = (
  name: string,
  options: DeleteOptions,
  apply: boolean
) => call<Plan>(`/image/delete${n(name)}`, json("POST", { ...options, apply }));

export const reorderSeries = (lang: string, slugs: string[]) =>
  call<object>(`/reorder${q(lang)}`, json("POST", { slugs }));

export const savePublish = (hash: string, data: PublishData) =>
  call<PublishState>("/publish", json("PUT", { hash, ...data }));
