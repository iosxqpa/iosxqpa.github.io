// 命令行：和编辑页（pnpm dev 的 /_edit）做的是同一套事，给脚本和 agent 用。
// 用法：pnpm content <命令> …；不带参数看说明。改名、删除不加 --yes 只列出会做什么。
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_LANG, type Plan } from "./types.ts";
import { POSTS_DIR } from "./server/posts.ts";
import { createStores } from "./server/api.ts";
import { findPublishFile } from "./server/config.ts";
import { EditError } from "./server/files.ts";
import { extOf } from "./server/images.ts";

const HELP = `用法：pnpm content <命令> [参数]

文章（src/content/posts/<slug>.md，别的语言是 <slug>.<语言>.md）
  posts [--lang <语言>]                    列出文章
  rename-post <slug> <新slug> [--yes]       改 slug：所有语言版本一起改名，链接和发布记录跟着改
  delete-post <slug> [--lang <语言>] [--remove-refs] [--delete-images] [--yes]
                                           删文章。中文版连同别的语言版本一起删；--lang 只删那个语言版本
                                           --remove-refs    去掉别处指向它的 Markdown 链接（留下文字）和发布记录
                                           --delete-images  删掉只被这篇用到的图片
  touch <slug>… [--lang <语言>] [--date <YYYY-MM-DD>]
                                           把更新日期（updatedAt）写成今天（北京时间）；草稿不写
  touch --changed [--date <YYYY-MM-DD>]    同上，对象是 git 里改过、还没提交的文章（各语言版本各算各的）
  touch --commit [<提交>] [--date <YYYY-MM-DD>]
                                           同上，对象是那个提交（不写是 HEAD）里改过的文章；
                                           日期不写用那个提交的日期（北京时间）

图片（src/content/posts/.imgs/，正文里写 ![说明](./.imgs/<文件名>)）
  images                                   列出图片和引用它的地方
  add-image <文件> [--name <名字>]          存一张图片，名字不写用 md5；打印要插进正文的那一行
  rename-image <文件名> <新名字> [--yes]     改名（不带扩展名），文章里的路径跟着改
  delete-image <文件名> [--remove-refs] [--yes]
                                           删图片；--remove-refs 同时去掉文章里引用它的地方

通用
  --json   输出 JSON
  --yes    改名、删除时真的去做；不加只列出会改到什么、引用在哪`;

// 命令行的输出就是结果，不算调试打印
const print = (text: string) => void process.stdout.write(`${text}\n`);
const printError = (text: string) => void process.stderr.write(`${text}\n`);

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

function parse(argv: string[]) {
  const args: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      args.push(arg);
      continue;
    }
    const [key, value] = arg.slice(2).split("=", 2);
    const valued = ["lang", "name", "date", "commit"].includes(key);
    const next = argv[i + 1];
    if (
      valued &&
      value === undefined &&
      next !== undefined &&
      !next.startsWith("--")
    )
      flags.set(key, argv[++i]);
    else flags.set(key, value ?? true);
  }
  return { args, flags };
}

function printPlan(
  plan: Plan,
  kind: "rename" | "delete",
  flags: Map<string, unknown>
) {
  const out: string[] = [];
  out.push(kind === "rename" ? "改名：" : "删除：");
  for (const file of plan.files)
    out.push(`  ${file.from}${file.to ? ` → ${file.to}` : ""}`);

  if (plan.refs.length) {
    out.push(`引用（${plan.refs.length} 处）：`);
    for (const ref of plan.refs) {
      const what =
        kind === "rename"
          ? "跟着改"
          : !ref.removable
            ? "要手动改"
            : flags.has("remove-refs")
              ? "会去掉"
              : "留着（加 --remove-refs 会去掉）";
      const where =
        ref.kind === "record"
          ? `${ref.file} 第 ${ref.line} 条`
          : `${ref.file}:${ref.line}`;
      out.push(`  ${where}  [${what}]  ${ref.text}`);
    }
  } else out.push("没有别处引用。");

  if (plan.images.length) {
    const what = flags.has("delete-images")
      ? "会删"
      : "留着（加 --delete-images 会删）";
    out.push(`只被这篇用到的图片（${plan.images.length} 张，${what}）：`);
    for (const name of plan.images) out.push(`  ${name}`);
  }
  out.push(
    plan.applied
      ? "已完成。"
      : "没加 --yes，什么都没改。确认后加 --yes 再跑一次。"
  );
  print(out.join("\n"));
}

// 和 astro-paper.config.ts 的 site.timezone 一致
const dateOf = (time: Date) =>
  time.toLocaleDateString("sv", { timeZone: "Asia/Shanghai" });
const today = () => dateOf(new Date());

const git = (args: string[]) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

type Target = { lang: string; slug: string };

/** 按文件名认出语言和 slug，不是文章的返回 undefined */
function postOf(file: string): Target | undefined {
  const name = path.posix.basename(file.replace(/^"|"$/g, ""));
  const match = name.match(
    /^([^_.][^.]*?)(?:\.([a-z]{2,3}(?:-[A-Za-z0-9]+)?))?\.mdx?$/
  );
  return match ? { slug: match[1], lang: match[2] ?? DEFAULT_LANG } : undefined;
}

/** git 里改过、还没提交的文章（新建的不算，它还没发布过） */
function changedPosts(): Target[] {
  const out = git(["status", "--porcelain", "--no-renames", "--", POSTS_DIR]);
  return out
    .split("\n")
    .filter(line => /^(M.|.M)/.test(line))
    .map(line => postOf(line.slice(3)))
    .filter(target => target !== undefined);
}

/** 某个提交里改过的文章（新建的不算）和那个提交的日期 */
function committedPosts(rev: string): { targets: Target[]; date: string } {
  const out = git([
    "diff-tree",
    "-r",
    "--root",
    "--no-commit-id",
    "--no-renames",
    "--name-status",
    rev,
    "--",
    POSTS_DIR,
  ]);
  const targets = out
    .split("\n")
    .filter(line => line.startsWith("M\t"))
    .map(line => postOf(line.slice(2)))
    .filter(target => target !== undefined);
  const seconds = Number(git(["show", "-s", "--format=%ct", rev]).trim());
  return { targets, date: dateOf(new Date(seconds * 1000)) };
}

async function main() {
  const { args, flags } = parse(process.argv.slice(2));
  const [command, ...rest] = args;
  const json = flags.has("json");
  const apply = flags.has("yes");
  const { posts, images, ops } = createStores(
    root,
    findPublishFile(root),
    () => {}
  );
  const need = (count: number) => {
    if (rest.length < count) throw new EditError(400, `参数不够\n\n${HELP}`);
  };
  const show = (data: unknown, text: () => void) =>
    json ? print(JSON.stringify(data, null, 2)) : text();

  switch (command) {
    case "posts": {
      const lang = String(flags.get("lang") ?? DEFAULT_LANG);
      const list = (await posts.list()).filter(p => p.lang === lang);
      return show(list, () => {
        for (const p of list)
          print(
            `${p.slug}\t${p.meta.draft ? "草稿" : "已发布"}\t${p.meta.publishedAt}\t${p.meta.title}`
          );
      });
    }
    case "rename-post": {
      need(2);
      const plan = await ops.renamePost(rest[0], rest[1], apply);
      return show(plan, () => printPlan(plan, "rename", flags));
    }
    case "delete-post": {
      need(1);
      const lang = String(flags.get("lang") ?? DEFAULT_LANG);
      const plan = await ops.deletePost(
        lang,
        rest[0],
        {
          removeRefs: flags.has("remove-refs"),
          deleteImages: flags.has("delete-images"),
        },
        apply
      );
      return show(plan, () => printPlan(plan, "delete", flags));
    }
    case "touch": {
      const lang = String(flags.get("lang") ?? DEFAULT_LANG);
      const commit = flags.get("commit");
      const rev = commit === true ? "HEAD" : commit;
      const committed = rev === undefined ? undefined : committedPosts(rev);
      const date = String(flags.get("date") ?? committed?.date ?? today());
      const targets = committed
        ? committed.targets
        : flags.has("changed")
          ? changedPosts()
          : rest.map(slug => ({ lang, slug }));
      if (!targets.length)
        throw new EditError(
          400,
          committed
            ? `${rev} 里没有改过的文章`
            : flags.has("changed")
              ? "没有改过的文章"
              : `参数不够\n\n${HELP}`
        );
      const result: {
        lang: string;
        slug: string;
        result: Awaited<ReturnType<typeof posts.touch>>;
      }[] = [];
      for (const target of targets)
        result.push({
          ...target,
          result: await posts.touch(target.lang, target.slug, date),
        });
      const label = {
        updated: `写成 ${date}`,
        draft: "草稿，不写",
        same: "已经是这一天",
      };
      return show(result, () => {
        for (const r of result)
          print(`${r.slug}（${r.lang}）\t${label[r.result]}`);
      });
    }
    case "images": {
      const list = await ops.listImages();
      return show(list, () => {
        for (const image of list) {
          print(
            `${image.name}\t${Math.round(image.size / 1024)} KB\t${image.refs.length ? `${image.refs.length} 处引用` : "没被引用"}`
          );
          for (const ref of image.refs) print(`  ${ref.file}:${ref.line}`);
        }
      });
    }
    case "add-image": {
      need(1);
      const file = path.resolve(rest[0]);
      const ext = extOf(file);
      if (!ext) throw new EditError(400, `认不出图片格式：${rest[0]}`);
      const name = flags.get("name");
      const saved = await images.add(
        await readFile(file),
        ext,
        typeof name === "string" ? name : undefined
      );
      const markdown = `![](${images.markdownPath(saved.name)})`;
      return show({ ...saved, markdown }, () => {
        if (saved.existed) print(`内容一样的图片已经有了：${saved.name}`);
        print(markdown);
      });
    }
    case "rename-image": {
      need(2);
      const plan = await ops.renameImage(rest[0], rest[1], apply);
      return show(plan, () => printPlan(plan, "rename", flags));
    }
    case "delete-image": {
      need(1);
      const plan = await ops.deleteImage(
        rest[0],
        { removeRefs: flags.has("remove-refs") },
        apply
      );
      return show(plan, () => printPlan(plan, "delete", flags));
    }
    default:
      print(HELP);
      if (command && command !== "help") process.exitCode = 1;
  }
}

main().catch(err => {
  printError(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
