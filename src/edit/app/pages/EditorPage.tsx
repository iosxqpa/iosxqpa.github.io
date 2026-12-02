import { ArrowLeftIcon, ExternalLinkIcon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { LangSwitch } from "@/edit/app/components/LangSwitch";
import {
  MarkdownEditor,
  type MarkdownHandle,
} from "@/edit/app/components/MarkdownEditor";
import { usePlanConfirm } from "@/edit/app/components/PlanDialog";
import { RecordCell } from "@/edit/app/components/publish/RecordCell";
import { TagsInput } from "@/edit/app/components/TagsInput";
import { Badge } from "@/edit/app/components/ui/badge";
import { Button } from "@/edit/app/components/ui/button";
import { Checkbox } from "@/edit/app/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/edit/app/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/edit/app/components/ui/field";
import { Input } from "@/edit/app/components/ui/input";
import { Spinner } from "@/edit/app/components/ui/spinner";
import { Textarea } from "@/edit/app/components/ui/textarea";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/edit/app/components/ui/toggle-group";
import { columnsOf, platformName } from "@/edit/app/lib/publish";
import { langName, listHref, postHref } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import { cn, toggleOn } from "@/edit/app/lib/utils";
import {
  deletePost,
  openPost,
  renamePost,
  savePost,
  uploadImage,
} from "@/edit/app/lib/api";
import { DEFAULT_LANG, type PostInfo, type PostMeta } from "@/edit/types";

const PANES_KEY = "edit-panes";
type Pane = "meta" | "body" | "preview";
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const uploadFile = async (file: File) =>
  (await uploadImage(file, file.name || `paste.${file.type.split("/")[1]}`))
    .path;

/** 一篇文章：进来时从磁盘读最新的 */
export function EditorPage({ lang, slug }: { lang: string; slug: string }) {
  const [opened, setOpened] = useState<{ info: PostInfo; body: string }>();
  const [error, setError] = useState("");
  useEffect(() => {
    openPost(lang, slug).then(setOpened, err =>
      setError((err as Error).message)
    );
  }, [lang, slug]);

  if (error)
    return (
      <div className="flex flex-col gap-2 p-8">
        <p className="text-destructive">{error}</p>
        <a href={listHref(lang)} className="underline">
          ← 全部文章
        </a>
      </div>
    );
  if (!opened)
    return (
      <div className="p-8">
        <Spinner />
      </div>
    );
  return (
    <Editor
      post={opened.info}
      initialBody={opened.body.replace(/\r\n/g, "\n")}
    />
  );
}

function Editor({
  post,
  initialBody,
}: {
  post: PostInfo;
  initialBody: string;
}) {
  const { state, setDirty } = useStore();
  const { lang, slug } = post;
  const isZh = lang === DEFAULT_LANG;
  const [base, setBase] = useState({
    meta: post.meta,
    hash: post.hash,
    body: initialBody,
  });
  const [meta, setMeta] = useState<PostMeta>(post.meta);
  const [bodyVersion, setBodyVersion] = useState(0);
  const [status, setStatus] = useState<{
    text: string;
    kind: "dirty" | "ok" | "error" | "";
  }>({ text: "", kind: "" });
  const [saving, setSaving] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [planDialog, confirmPlan] = usePlanConfirm();
  const body = useRef<MarkdownHandle>(null);
  const preview = useRef<HTMLIFrameElement>(null);
  const [panes, setPanes] = useState<Pane[]>(() => {
    const saved = JSON.parse(localStorage.getItem(PANES_KEY) ?? "null") as
      Pane[] | null;
    return saved?.length ? saved : ["meta", "body", "preview"];
  });
  // 别的语言版本不进站点，没有页面可以预览
  const shown = panes.filter(p => isZh || p !== "preview");

  const others = state.posts
    .filter(p => p.slug === slug && p.lang !== lang)
    .map(p => p.lang);
  const zh =
    !isZh && state.posts.find(p => p.slug === slug && p.lang === DEFAULT_LANG);
  const known = useMemo(() => {
    const unique = (values: string[]) =>
      [...new Set(values.filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "zh")
      );
    return {
      tags: unique(state.posts.flatMap(p => p.meta.tags)),
      series: unique(state.posts.map(p => p.meta.series)),
    };
  }, [state.posts]);

  const metaDirty = JSON.stringify(meta) !== JSON.stringify(base.meta);
  const bodyDirty = () => (body.current?.get() ?? base.body) !== base.body;
  // bodyVersion 只用来在正文变了以后重新渲染
  const dirty = metaDirty || (bodyVersion >= 0 && bodyDirty());
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => setDirty(() => dirtyRef.current), [setDirty]);
  useEffect(() => () => setDirty(() => false), [setDirty]);

  const set = <K extends keyof PostMeta>(key: K, value: PostMeta[K]) =>
    setMeta(m => ({ ...m, [key]: value }));

  async function save() {
    if (!dirtyRef.current || saving) return;
    setSaving(true);
    setStatus({ text: "保存中…", kind: "" });
    const sentBody = body.current!.get();
    const change: { meta?: PostMeta; body?: string } = {};
    if (metaDirty)
      change.meta = {
        ...meta,
        title: meta.title.trim(),
        description: meta.description.trim(),
      };
    if (sentBody !== base.body) change.body = sentBody;
    try {
      const saved = await savePost(lang, slug, base.hash, change);
      setBase({ meta: saved.meta, hash: saved.hash, body: sentBody });
      setMeta(saved.meta);
      setStatus({ text: "已保存", kind: "ok" });
      // 开发服务器看到文件变了会让预览页自己刷新，但那时内容可能还没同步好（要半秒多），
      // 所以过一会儿总是再刷一次
      setTimeout(() => preview.current?.contentWindow?.location.reload(), 1200);
    } catch (err) {
      setStatus({ text: (err as Error).message, kind: "error" });
    }
    setSaving(false);
  }
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function remove() {
    if (dirty && !confirm("有没保存的修改，还是要删除？")) return;
    try {
      const plan = await deletePost(lang, slug, {}, false);
      const options = await confirmPlan({
        title: isZh ? `删除文章 ${slug}` : `删除 ${slug} 的${langName(lang)}版`,
        plan,
        kind: "delete",
        options: [
          {
            key: "removeRefs",
            label: "同时去掉别处指向它的链接（留下文字）和它的发布记录",
          },
          { key: "deleteImages", label: "同时删掉只被这篇用到的图片" },
        ],
        confirmText: "删除",
      });
      if (!options) return;
      await deletePost(lang, slug, options, true);
      setDirty(() => false);
      location.hash = listHref(lang);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const statusLabel =
    dirty && status.kind !== "error"
      ? { text: "有修改没保存", kind: "dirty" as const }
      : status;
  const publish = state.publish;
  const ref = { slug, title: base.meta.title || slug };

  return (
    <div className="flex h-[calc(100svh-49px)] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
        <Button variant="ghost" size="sm" asChild>
          <a href={listHref(lang)}>
            <ArrowLeftIcon data-icon="inline-start" />
            全部文章
          </a>
        </Button>
        <LangSwitch
          lang={lang}
          href={l =>
            l === lang || others.includes(l) ? postHref(slug, l) : null
          }
        />
        <span className="text-muted-foreground font-mono text-xs">
          {post.file}
        </span>
        {isZh ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              dirty ? toast.warning("先保存，再改文件名。") : setRenaming(true)
            }
          >
            改文件名
          </Button>
        ) : (
          <span
            className="text-muted-foreground text-xs"
            title="在中文版改，这个语言的文件名跟着改"
          >
            文件名跟着中文版
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive"
          onClick={remove}
        >
          <Trash2Icon data-icon="inline-start" />
          {isZh ? "删除" : `删除${langName(lang)}版`}
        </Button>
        <ToggleGroup
          type="multiple"
          variant="outline"
          size="sm"
          value={shown}
          onValueChange={value => {
            if (!value.length) return;
            const next = value as Pane[];
            setPanes(next);
            // 别的语言版本没有预览栏，不把「预览收起」记下来
            if (isZh) localStorage.setItem(PANES_KEY, JSON.stringify(next));
          }}
          aria-label="显示哪几栏"
        >
          <ToggleGroupItem value="meta" className={toggleOn}>
            属性
          </ToggleGroupItem>
          <ToggleGroupItem value="body" className={toggleOn}>
            正文
          </ToggleGroupItem>
          {isZh && (
            <ToggleGroupItem value="preview" className={toggleOn}>
              预览
            </ToggleGroupItem>
          )}
        </ToggleGroup>
        <span className="flex-1" />
        {statusLabel.text && (
          <Badge
            variant={
              statusLabel.kind === "error"
                ? "destructive"
                : statusLabel.kind === "ok"
                  ? "secondary"
                  : "outline"
            }
            className="max-w-md truncate"
          >
            {statusLabel.text}
          </Badge>
        )}
        <Button
          size="sm"
          disabled={!dirty || saving}
          onClick={save}
          title="Ctrl+S"
        >
          {saving && <Spinner data-icon="inline-start" />}
          保存
        </Button>
        {isZh && (
          <Button variant="ghost" size="sm" asChild>
            <a href={`/blog/${slug}/`} target="_blank">
              单独打开
              <ExternalLinkIcon data-icon="inline-end" />
            </a>
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        <form
          hidden={!shown.includes("meta")}
          className={cn(
            "overflow-y-auto border-r p-4",
            shown.length === 1
              ? "mx-auto w-full max-w-2xl border-r-0"
              : "w-[400px] shrink-0"
          )}
          onSubmit={e => e.preventDefault()}
        >
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel htmlFor="meta-title">标题</FieldLabel>
              <Textarea
                id="meta-title"
                rows={1}
                className="min-h-0 resize-none text-base font-semibold"
                value={meta.title}
                // 标题不换行：回车不起作用，粘贴进来的换行变成空格
                onKeyDown={e => e.key === "Enter" && e.preventDefault()}
                onChange={e =>
                  set("title", e.target.value.replace(/\s*[\r\n]+\s*/g, " "))
                }
              />
              {zh && <FieldDescription>中文：{zh.meta.title}</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel htmlFor="meta-description">描述</FieldLabel>
              <Textarea
                id="meta-description"
                rows={4}
                className="max-h-60"
                value={meta.description}
                onChange={e => set("description", e.target.value)}
              />
              <FieldDescription>
                {meta.description.trim().length} 字
              </FieldDescription>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="meta-published">发布日期</FieldLabel>
                <Input
                  id="meta-published"
                  type={
                    !meta.publishedAt || DATE_ONLY.test(meta.publishedAt)
                      ? "date"
                      : "text"
                  }
                  value={meta.publishedAt}
                  onChange={e => set("publishedAt", e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="meta-updated">更新日期</FieldLabel>
                <Input
                  id="meta-updated"
                  type={
                    !meta.updatedAt || DATE_ONLY.test(meta.updatedAt)
                      ? "date"
                      : "text"
                  }
                  value={meta.updatedAt}
                  onChange={e => set("updatedAt", e.target.value)}
                />
                <FieldDescription>发布后改过才写</FieldDescription>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="meta-tags">标签</FieldLabel>
              <TagsInput
                id="meta-tags"
                value={meta.tags}
                known={known.tags}
                onChange={tags => set("tags", tags)}
              />
            </Field>
            <div className="grid grid-cols-[1fr_7rem] gap-3">
              <Field>
                <FieldLabel htmlFor="meta-series">合集</FieldLabel>
                <Input
                  id="meta-series"
                  list="edit-known-series"
                  placeholder="不属于合集就留空"
                  value={meta.series}
                  onChange={e => set("series", e.target.value)}
                />
                <datalist id="edit-known-series">
                  {known.series.map(s => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </Field>
              <Field>
                <FieldLabel htmlFor="meta-order">第几篇</FieldLabel>
                <Input
                  id="meta-order"
                  type="number"
                  min={1}
                  step={1}
                  value={meta.seriesOrder ?? ""}
                  onChange={e =>
                    set(
                      "seriesOrder",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                />
              </Field>
            </div>
            <Field orientation="horizontal">
              <Checkbox
                id="meta-draft"
                checked={meta.draft}
                onCheckedChange={v => set("draft", v === true)}
              />
              <FieldLabel htmlFor="meta-draft">草稿（不发布）</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="meta-toc"
                checked={meta.hideToc}
                onCheckedChange={v => set("hideToc", v === true)}
              />
              <FieldLabel htmlFor="meta-toc">不显示文章旁的大纲</FieldLabel>
            </Field>
            <details
              open={!!(base.meta.ogImage || base.meta.canonicalURL)}
              className="flex flex-col gap-3"
            >
              <summary className="text-muted-foreground cursor-pointer text-sm">
                少用的
              </summary>
              <div className="mt-3 flex flex-col gap-3">
                <Field>
                  <FieldLabel htmlFor="meta-og">分享图 ogImage</FieldLabel>
                  <Input
                    id="meta-og"
                    placeholder="不写用默认分享图"
                    value={meta.ogImage}
                    onChange={e => set("ogImage", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="meta-canonical">canonicalURL</FieldLabel>
                  <Input
                    id="meta-canonical"
                    placeholder="一般不用写"
                    value={meta.canonicalURL}
                    onChange={e => set("canonicalURL", e.target.value)}
                  />
                </Field>
              </div>
            </details>
            {publish && (
              <>
                <FieldSeparator />
                <section className="flex flex-col gap-2">
                  <h2 className="text-sm font-medium">发到别的平台</h2>
                  {columnsOf(publish).map(column => (
                    <div key={column} className="flex items-baseline gap-3">
                      <span className="text-muted-foreground w-16 shrink-0 text-sm">
                        {platformName(column, publish.platforms)}
                      </span>
                      <RecordCell post={ref} column={column} />
                    </div>
                  ))}
                </section>
              </>
            )}
          </FieldGroup>
        </form>
        <MarkdownEditor
          className={cn(
            "bg-muted/30 min-w-0 flex-[1.1] overflow-hidden border-r",
            !shown.includes("body") && "hidden"
          )}
          initial={initialBody}
          onChange={() => setBodyVersion(v => v + 1)}
          upload={uploadFile}
          onReady={handle => {
            body.current = handle;
          }}
        />
        {isZh && (
          <iframe
            ref={preview}
            title="文章预览"
            src={`/blog/${slug}/`}
            className={cn(
              "min-w-0 flex-1 border-0",
              !shown.includes("preview") && "hidden"
            )}
          />
        )}
      </div>
      {renaming && (
        <RenameDialog
          post={{ ...post, meta: base.meta }}
          others={others}
          onClose={() => setRenaming(false)}
          confirmPlan={confirmPlan}
        />
      )}
      {planDialog}
    </div>
  );
}

/** 改文件名：先看会改到哪些地方，确认后再改 */
function RenameDialog({
  post,
  others,
  onClose,
  confirmPlan,
}: {
  post: PostInfo;
  others: string[];
  onClose: () => void;
  confirmPlan: ReturnType<typeof usePlanConfirm>[1];
}) {
  const [to, setTo] = useState(post.slug);
  const [error, setError] = useState("");

  async function next() {
    const name = to.trim();
    if (name === post.slug) return onClose();
    try {
      const plan = await renamePost(post.slug, name, false);
      onClose();
      const ok = await confirmPlan({
        title: `${post.slug} 改名为 ${name}`,
        plan,
        kind: "rename",
        confirmText: "改名",
      });
      if (!ok) return;
      await renamePost(post.slug, name, true);
      location.hash = postHref(name);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={e => {
            e.preventDefault();
            void next();
          }}
        >
          <DialogHeader>
            <DialogTitle>改文件名</DialogTitle>
            <DialogDescription>
              {post.meta.draft
                ? "文件名就是网址 /blog/<文件名>/。"
                : "这篇已经发布了。改文件名会让原来的网址打不开，站外（视频简介、别的平台）引用它的链接要自己改。"}
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!error || undefined}>
            <FieldLabel htmlFor="rename-to">
              文件名（英文小写、数字、连字符）
            </FieldLabel>
            <Input
              id="rename-to"
              required
              autoFocus
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={to}
              aria-invalid={!!error || undefined}
              onChange={e => setTo(e.target.value)}
            />
            {others.length > 0 && (
              <FieldDescription>
                {others.map(langName).join("、")}版的文件名跟着一起改。
              </FieldDescription>
            )}
            {error && <p className="text-destructive text-sm">{error}</p>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit">下一步</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
