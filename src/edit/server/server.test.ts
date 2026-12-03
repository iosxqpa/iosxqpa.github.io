import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { makeRepo, post, POSTS } from "../test/repo.ts";

type Repo = Awaited<ReturnType<typeof makeRepo>>;
let repo: Repo;
afterEach(() => repo?.cleanup());

const records = (slug: string) =>
  JSON.stringify({
    platforms: [
      { id: "juejin", name: "掘金", hosts: ["juejin.cn"], allowLinks: true },
    ],
    records: [
      {
        url: "https://juejin.cn/post/1",
        publishAt: "2026-11-30",
        articleSlug: slug,
      },
      {
        url: "https://juejin.cn/post/2",
        publishAt: "2026-11-30",
        articleSlug: "other",
      },
    ],
  });

describe("文章", () => {
  it("按文件名认语言", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post("甲"),
      [`${POSTS}/a.en.md`]: post("A"),
      [`${POSTS}/b.md`]: post("乙"),
    });
    expect(await repo.posts.langs()).toEqual(["zh", "en"]);
    const list = await repo.posts.list();
    expect(list.map(p => `${p.lang}:${p.slug}`).sort()).toEqual([
      "en:a",
      "zh:a",
      "zh:b",
    ]);
  });

  it("保存只改变了的字段，写法不变；文件被别处改过就不保存", async () => {
    const text = post("甲", "正文\n", "tags: [x, y]\n# 注释\nseries: 合集\n");
    repo = await makeRepo({ [`${POSTS}/a.md`]: text });
    const { info } = await repo.posts.open("zh", "a");
    await repo.posts.save("zh", "a", info.hash, {
      meta: { ...info.meta, title: "甲2", tags: ["x", "y", "z"] },
    });
    const saved = await repo.read(`${POSTS}/a.md`);
    expect(saved).toContain("title: 甲2");
    expect(saved).toContain("tags: [x, y, z]");
    expect(saved).toContain("# 注释");
    await expect(
      repo.posts.save("zh", "a", info.hash, { body: "x" })
    ).rejects.toThrow("被别处改过");
  });

  it("写更新日期：加在已有字段后面，草稿不写，同一天不动", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post("甲", "正文\n", "tags: [x]\n"),
      [`${POSTS}/b.md`]: post("乙", "正文\n", "draft: true\n"),
    });
    expect(await repo.posts.touch("zh", "a", "2026-12-03")).toBe("updated");
    const saved = await repo.read(`${POSTS}/a.md`);
    expect(saved).toContain("updatedAt: 2026-12-03\n---\n正文");
    expect(saved).toContain("tags: [x]");
    expect(await repo.posts.touch("zh", "a", "2026-12-03")).toBe("same");
    expect(await repo.posts.touch("zh", "b", "2026-12-03")).toBe("draft");
    expect(await repo.read(`${POSTS}/b.md`)).not.toContain("updatedAt");
    await expect(repo.posts.touch("zh", "a", "12-03")).rejects.toThrow(
      "YYYY-MM-DD"
    );
  });
});

describe("文章改 slug", () => {
  it("各语言文件、链接、发布记录一起改", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post("甲", "看[自己](/blog/a/#x)\n"),
      [`${POSTS}/a.en.md`]: post("A"),
      [`${POSTS}/b.md`]: post("乙", "见[甲](/blog/a/)，别碰 /blog/a-b/\n"),
      "src/data/tools.ts":
        'export const x = "https://iosxqpa.github.io/blog/a/";\n',
      "records.json": records("a"),
    });
    const plan = await repo.ops.renamePost("a", "c", false);
    expect(plan.files.map(f => f.to)).toEqual([
      `${POSTS}/c.md`,
      `${POSTS}/c.en.md`,
    ]);
    expect(plan.refs.map(r => r.file)).toEqual(
      expect.arrayContaining([
        `${POSTS}/b.md`,
        "src/data/tools.ts",
        "records.json",
      ])
    );
    expect(await repo.exists(`${POSTS}/a.md`)).toBe(true); // 预览不动文件

    await repo.ops.renamePost("a", "c", true);
    expect(await repo.exists(`${POSTS}/c.md`)).toBe(true);
    expect(await repo.exists(`${POSTS}/c.en.md`)).toBe(true);
    expect(await repo.read(`${POSTS}/c.md`)).toContain("](/blog/c/#x)");
    expect(await repo.read(`${POSTS}/b.md`)).toContain(
      "见[甲](/blog/c/)，别碰 /blog/a-b/"
    );
    expect(await repo.read("src/data/tools.ts")).toContain("/blog/c/");
    expect((await repo.records()).map(r => r.articleSlug)).toEqual([
      "c",
      "other",
    ]);
  });

  it("新名字已经有了就不改", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post("甲"),
      [`${POSTS}/b.md`]: post("乙"),
    });
    await expect(repo.ops.renamePost("a", "b", true)).rejects.toThrow("已经有");
  });
});

describe("删文章", () => {
  const files = (png: Buffer) => ({
    [`${POSTS}/a.md`]: post(
      "甲",
      "![](./.imgs/only.png)\n\n![](./.imgs/shared.png)\n"
    ),
    [`${POSTS}/a.en.md`]: post("A", "![](.imgs/only-en.png)\n"),
    [`${POSTS}/b.md`]: post(
      "乙",
      "前面\n\n见[甲](/blog/a/)。\n\n![](./.imgs/shared.png)\n"
    ),
    "src/data/tools.ts": 'export const x = "/blog/a/";\n',
    [`${POSTS}/.imgs/only.png`]: png,
    [`${POSTS}/.imgs/only-en.png`]: Buffer.concat([png, Buffer.from("en")]),
    [`${POSTS}/.imgs/shared.png`]: Buffer.concat([png, Buffer.from("s")]),
    "records.json": records("a"),
  });
  const png = Buffer.from("fake-png");

  it("预览列出引用和只被它用到的图片，什么都不动", async () => {
    repo = await makeRepo(files(png));
    const plan = await repo.ops.deletePost("zh", "a", {}, false);
    expect(plan.files.map(f => f.from)).toEqual([
      `${POSTS}/a.md`,
      `${POSTS}/a.en.md`,
    ]);
    expect(plan.images.sort()).toEqual(["only-en.png", "only.png"]);
    const byFile = Object.fromEntries(
      plan.refs.map(r => [r.file, r.removable])
    );
    expect(byFile).toEqual({
      [`${POSTS}/b.md`]: true,
      "src/data/tools.ts": false, // .ts 里的网址要手动改
      "records.json": true,
    });
    expect(await repo.exists(`${POSTS}/a.md`)).toBe(true);
  });

  it("两个选项都勾：去掉链接留下文字、删发布记录、删只被它用到的图片", async () => {
    repo = await makeRepo(files(png));
    await repo.ops.deletePost(
      "zh",
      "a",
      { removeRefs: true, deleteImages: true },
      true
    );
    expect(await repo.exists(`${POSTS}/a.md`)).toBe(false);
    expect(await repo.exists(`${POSTS}/a.en.md`)).toBe(false);
    expect(await repo.read(`${POSTS}/b.md`)).toContain("见甲。");
    expect(await repo.read("src/data/tools.ts")).toContain("/blog/a/");
    expect((await repo.records()).map(r => r.articleSlug)).toEqual(["other"]);
    expect(await repo.exists(`${POSTS}/.imgs/only.png`)).toBe(false);
    expect(await repo.exists(`${POSTS}/.imgs/only-en.png`)).toBe(false);
    expect(await repo.exists(`${POSTS}/.imgs/shared.png`)).toBe(true);
  });

  it("都不勾：只删文件", async () => {
    repo = await makeRepo(files(png));
    await repo.ops.deletePost("zh", "a", {}, true);
    expect(await repo.read(`${POSTS}/b.md`)).toContain("见[甲](/blog/a/)");
    expect(await repo.records()).toHaveLength(2);
    expect(await repo.exists(`${POSTS}/.imgs/only.png`)).toBe(true);
  });

  it("别的语言版本只删那一份", async () => {
    repo = await makeRepo(files(png));
    const plan = await repo.ops.deletePost(
      "en",
      "a",
      { deleteImages: true },
      true
    );
    expect(plan.refs).toEqual([]);
    expect(plan.images).toEqual(["only-en.png"]);
    expect(await repo.exists(`${POSTS}/a.md`)).toBe(true);
    expect(await repo.exists(`${POSTS}/a.en.md`)).toBe(false);
    expect(await repo.exists(`${POSTS}/.imgs/only-en.png`)).toBe(false);
  });
});

describe("图片", () => {
  const png = Buffer.from("fake-png");

  it("不起名用 md5；内容一样的只存一份；同名不同内容不覆盖", async () => {
    repo = await makeRepo({ [`${POSTS}/a.md`]: post("甲") });
    const first = await repo.images.add(png, "png");
    const md5 = createHash("md5").update(png).digest("hex");
    expect(first).toEqual({ name: `${md5}.png`, existed: false });
    expect(await repo.images.add(png, "png", "cover")).toEqual({
      ...first,
      existed: true,
    });
    await repo.images.add(Buffer.from("other"), "png", "cover");
    await expect(
      repo.images.add(Buffer.from("third"), "png", "cover")
    ).rejects.toThrow("内容不一样");
    await expect(repo.images.add(png, "png", "坏 名字")).rejects.toThrow(
      "只能用英文"
    );
  });

  it("改名：各种写法的引用都跟着改", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post(
        "甲",
        '![x](./.imgs/old.png "标题")\n\n<img src=".imgs/old.png" alt="y">\n',
        "ogImage: ./.imgs/old.png\n"
      ),
      [`${POSTS}/.imgs/old.png`]: png,
    });
    const plan = await repo.ops.renameImage("old.png", "new", false);
    expect(plan.refs).toHaveLength(3);
    await repo.ops.renameImage("old.png", "new", true);
    const text = await repo.read(`${POSTS}/a.md`);
    expect(text).toContain('![x](./.imgs/new.png "标题")');
    expect(text).toContain('<img src=".imgs/new.png" alt="y">');
    expect(text).toContain("ogImage: ./.imgs/new.png");
    expect(await repo.exists(`${POSTS}/.imgs/new.png`)).toBe(true);
  });

  it("删除并去掉引用：整行只有这张图的整行删掉，不留连着的空行", async () => {
    repo = await makeRepo({
      [`${POSTS}/a.md`]: post(
        "甲",
        "前面\n\n![x](./.imgs/old.png)\n\n后面 ![y](./.imgs/old.png) 还有字\n"
      ),
      [`${POSTS}/.imgs/old.png`]: png,
    });
    await repo.ops.deleteImage("old.png", { removeRefs: true }, true);
    expect(await repo.read(`${POSTS}/a.md`)).toContain(
      "前面\n\n后面  还有字\n"
    );
    expect(await repo.exists(`${POSTS}/.imgs/old.png`)).toBe(false);
  });
});
