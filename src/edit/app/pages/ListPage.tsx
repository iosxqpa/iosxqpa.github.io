import {
  ChevronDownIcon,
  ChevronRightIcon,
  GripVerticalIcon,
  PlusIcon,
} from "lucide-react";
import { Fragment, useEffect, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { LangSwitch } from "@/edit/app/components/LangSwitch";
import { NewPostDialog } from "@/edit/app/components/NewPostDialog";
import { PlatformDialog } from "@/edit/app/components/publish/PlatformDialog";
import { RecordCell } from "@/edit/app/components/publish/RecordCell";
import { Badge } from "@/edit/app/components/ui/badge";
import { Button } from "@/edit/app/components/ui/button";
import { Checkbox } from "@/edit/app/components/ui/checkbox";
import { Label } from "@/edit/app/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/edit/app/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/edit/app/components/ui/table";
import { groupPosts, type Group } from "@/edit/app/lib/posts";
import {
  cellState,
  columnsOf,
  needsWork,
  platformName,
  platformOf,
  recordsOf,
  UNKNOWN,
} from "@/edit/app/lib/publish";
import { langName, listHref, postHref, today } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import { patchPost, reorderSeries } from "@/edit/app/lib/api";
import { cn } from "@/edit/app/lib/utils";
import { DEFAULT_LANG, type Platform, type PostInfo } from "@/edit/types";

const COLLAPSED_KEY = "edit-collapsed-series";
const ONLY_MISSING_KEY = "edit-only-missing";

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const saved = localStorage.getItem(key);
    return saved === null ? initial : (JSON.parse(saved) as T);
  });
  const set = (next: T) => {
    setValue(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return [value, set] as const;
}

/** 首页：合集像目录一样列出来，后面跟着各平台的发布情况 */
export function ListPage({ lang }: { lang: string }) {
  const { state, reload, setDirty } = useStore();
  const [collapsed, setCollapsed] = useStored<string[]>(COLLAPSED_KEY, []);
  const [onlyMissing, setOnlyMissing] = useStored(ONLY_MISSING_KEY, false);
  /** 拖过、还没保存的顺序：合集名 → 这个合集里文章的新顺序 */
  const [pending, setPending] = useState<Record<string, string[]>>({});
  const [dragging, setDragging] = useState<{ slug: string; series: string }>();
  const [drop, setDrop] = useState<{ slug: string; after: boolean }>();
  const [newPost, setNewPost] = useState(false);
  const [platform, setPlatform] = useState<Platform | null | undefined>();

  const hasPending = Object.keys(pending).length > 0;
  useEffect(() => setDirty(() => hasPending), [hasPending, setDirty]);
  useEffect(() => () => setDirty(() => false), [setDirty]);

  const posts = state.posts.filter(p => p.lang === lang);
  const publish = state.publish;
  const columns = publish ? columnsOf(publish) : [];
  const hasUnknown =
    !!publish &&
    publish.records.some(r => platformOf(r, publish.platforms) === UNKNOWN);
  const cellColumns = [...columns, ...(hasUnknown ? [UNKNOWN] : [])];

  // 草稿还没发到博客上，不算「别的平台还没发」
  const missing = new Map(
    posts.map(post => [
      post.slug,
      publish && !post.meta.draft
        ? columns.filter(c =>
            needsWork(cellState(recordsOf(publish, post.slug, c)))
          )
        : [],
    ])
  );
  const totalMissing = [...missing.values()].reduce((n, l) => n + l.length, 0);
  const visible = (post: PostInfo) =>
    !onlyMissing || missing.get(post.slug)!.length > 0;

  /** 合集里的文章按现在显示的顺序：拖过的用拖出来的，没拖过的用文件里的 */
  const ordered = (group: Group) => {
    const order = pending[group.series];
    if (!order) return group.posts;
    const rank = (p: PostInfo) => {
      const i = order.indexOf(p.slug);
      return i < 0 ? order.length : i;
    };
    return [...group.posts].sort((a, b) => rank(a) - rank(b));
  };
  const groups = groupPosts(posts);
  const movedCount = groups.reduce(
    (n, g) =>
      n +
      (pending[g.series]
        ? ordered(g).filter((p, i) => p.meta.seriesOrder !== i + 1).length
        : 0),
    0
  );

  async function act(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (err) {
      toast.error((err as Error).message);
    }
    await reload();
  }

  async function saveOrder() {
    await act(async () => {
      for (const order of Object.values(pending))
        await reorderSeries(lang, order);
      setPending({});
    });
  }

  function onDrop(group: Group, target: string, after: boolean) {
    if (!dragging || dragging.series !== group.series) return;
    // 先只改显示，点「保存顺序」才写进文件
    const order = ordered(group)
      .map(p => p.slug)
      .filter(s => s !== dragging.slug);
    order.splice(order.indexOf(target) + (after ? 1 : 0), 0, dragging.slug);
    const unchanged = group.posts.every(
      (p, i) => p.slug === order[i] && p.meta.seriesOrder === i + 1
    );
    const next = { ...pending };
    if (unchanged) delete next[group.series];
    else next[group.series] = order;
    setPending(next);
  }

  function postRow(post: PostInfo, group: Group, index: number) {
    const { slug, meta } = post;
    const inSeries = !!group.series;
    const moved = !!pending[group.series] && meta.seriesOrder !== index + 1;
    const lacks = missing.get(slug)!;
    const ref = { slug, title: meta.title || slug };
    const zh =
      lang !== DEFAULT_LANG &&
      state.posts.find(p => p.slug === slug && p.lang === DEFAULT_LANG);
    const isDropTarget = drop?.slug === slug && dragging?.slug !== slug;
    const after = (e: DragEvent) => {
      const box = e.currentTarget.getBoundingClientRect();
      return e.clientY > box.top + box.height / 2;
    };

    return (
      <TableRow
        key={`${lang}:${slug}`}
        data-slug={slug}
        className={cn(
          dragging?.slug === slug && "opacity-40",
          isDropTarget &&
            (drop.after
              ? "border-b-primary border-b-2"
              : "border-t-primary border-t-2")
        )}
        onDragOver={e => {
          if (
            !inSeries ||
            dragging?.series !== group.series ||
            dragging.slug === slug
          )
            return;
          e.preventDefault();
          setDrop({ slug, after: after(e) });
        }}
        onDragLeave={() => setDrop(undefined)}
        onDrop={e => {
          if (!inSeries) return;
          e.preventDefault();
          onDrop(group, slug, after(e));
          setDrop(undefined);
        }}
      >
        <TableCell
          className={cn(
            "max-w-md min-w-72 align-top whitespace-normal",
            moved && "bg-accent"
          )}
        >
          <div className={cn("flex items-start gap-2", inSeries && "pl-3")}>
            {inSeries && (
              <span
                draggable
                aria-label="拖动来调整在合集里的顺序"
                title="拖动来调整在合集里的顺序"
                className="text-muted-foreground hover:text-foreground cursor-grab"
                onDragStart={e => {
                  setDragging({ slug, series: group.series });
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", slug);
                  const row = e.currentTarget.closest("tr");
                  if (row) e.dataTransfer.setDragImage(row, 16, 16);
                }}
                onDragEnd={() => {
                  setDragging(undefined);
                  setDrop(undefined);
                }}
              >
                <GripVerticalIcon className="size-4" />
              </span>
            )}
            {inSeries && (
              <span className="text-muted-foreground min-w-5 text-center font-mono">
                {index + 1}
              </span>
            )}
            {moved && (
              <Badge variant="outline">
                {meta.seriesOrder === null
                  ? "原来没写"
                  : `原来第 ${meta.seriesOrder}`}
              </Badge>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <a
                href={postHref(slug, lang)}
                className="font-medium underline underline-offset-4"
              >
                {meta.title || slug}
              </a>
              {lang !== DEFAULT_LANG && (
                <span className="text-muted-foreground text-xs">
                  {zh ? zh.meta.title : "没有中文版"}
                </span>
              )}
              <span className="text-muted-foreground font-mono text-xs">
                {slug}
              </span>
              {lacks.length > 0 && (
                <span className="text-destructive text-xs">
                  还差 {lacks.length} 个：
                  {lacks
                    .map(c => platformName(c, publish!.platforms))
                    .join("、")}
                </span>
              )}
            </div>
          </div>
        </TableCell>
        <TableCell className="align-top">
          <Select
            value={meta.draft ? "draft" : "live"}
            onValueChange={value =>
              act(() => patchPost(lang, slug, { draft: value === "draft" }))
            }
          >
            <SelectTrigger size="sm" aria-label="状态">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="live">已发布</SelectItem>
                <SelectItem value="draft">草稿</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          {!meta.draft && meta.publishedAt.slice(0, 10) > today() && (
            <div className="text-muted-foreground mt-1 text-xs">还没到日期</div>
          )}
        </TableCell>
        <TableCell className="align-top whitespace-nowrap">
          {meta.publishedAt}
          {meta.updatedAt && (
            <div className="text-muted-foreground text-xs">
              改于 {meta.updatedAt}
            </div>
          )}
        </TableCell>
        {publish &&
          cellColumns.map(column => {
            const records = recordsOf(publish, slug, column);
            const draftEmpty = meta.draft && !records.length;
            const cell =
              column === UNKNOWN || draftEmpty ? "" : cellState(records);
            return (
              <TableCell
                key={column}
                className={cn(
                  "min-w-28 align-top",
                  (cell === "missing" || cell === "rejected") &&
                    "bg-destructive/5",
                  cell === "gave-up" && "bg-muted"
                )}
              >
                {draftEmpty ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <RecordCell post={ref} column={column} />
                )}
              </TableCell>
            );
          })}
      </TableRow>
    );
  }

  const drafts = posts.filter(p => p.meta.draft).length;
  const columnCount = 3 + cellColumns.length;

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-3 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">文章</h1>
        <LangSwitch lang={lang} href={listHref} />
        <Button onClick={() => setNewPost(true)}>
          <PlusIcon data-icon="inline-start" />
          {lang === DEFAULT_LANG ? "新建文章" : `新建${langName(lang)}版`}
        </Button>
        {publish && (
          <Button variant="outline" onClick={() => setPlatform(null)}>
            加平台
          </Button>
        )}
        {hasPending && (
          <div className="bg-accent flex items-center gap-2 rounded-lg px-2 py-1 text-sm">
            <Button size="sm" onClick={saveOrder}>
              保存顺序
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPending({})}>
              放弃
            </Button>
            改了顺序还没保存，保存会改 {movedCount} 篇的 seriesOrder
          </div>
        )}
        {publish && (
          <div className="ml-auto flex items-center gap-2">
            <Checkbox
              id="only-missing"
              checked={onlyMissing}
              onCheckedChange={v => setOnlyMissing(v === true)}
            />
            <Label htmlFor="only-missing">只看别的平台没发全的</Label>
          </div>
        )}
      </div>
      <p className="text-muted-foreground text-sm">
        {posts.length} 篇，其中草稿 {drafts} 篇。
        {publish &&
          (totalMissing ? (
            <b className="text-destructive">
              别的平台还有 {totalMissing} 处没发。
            </b>
          ) : (
            "别的平台都发全了。"
          ))}
        {lang !== DEFAULT_LANG && ` ${langName(lang)}版只在本地，不进站点。`}
        {!publish &&
          " 没有指定发布记录文件（PUBLISH_RECORDS），不显示各平台的发布情况。"}
      </p>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>文章</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>发布日期</TableHead>
              {columns.map(column => {
                const p = publish!.platforms.find(x => x.id === column);
                const lacking = posts.filter(post =>
                  missing.get(post.slug)!.includes(column)
                ).length;
                return (
                  <TableHead key={column} className="h-auto py-2 align-top">
                    {p ? (
                      <Button
                        variant="link"
                        className="h-auto p-0"
                        title="改这个平台"
                        onClick={() => setPlatform(p)}
                      >
                        {p.name}
                      </Button>
                    ) : (
                      column
                    )}
                    <div className="text-muted-foreground text-xs font-normal">
                      {lacking ? `差 ${lacking} 篇` : "发全了"}
                      {p && !p.allowLinks && (
                        <span className="text-destructive"> · 不能带外链</span>
                      )}
                    </div>
                  </TableHead>
                );
              })}
              {hasUnknown && (
                <TableHead className="h-auto py-2 align-top">
                  没标平台
                  <div className="text-muted-foreground text-xs font-normal">
                    点「改」补上平台或地址
                  </div>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map(group => {
              const shown = group.posts.filter(visible);
              if (!shown.length) return null;
              if (!group.series) return postRow(group.posts[0], group, 0);
              const isCollapsed = collapsed.includes(group.series);
              const lacking = group.posts.reduce(
                (n, p) => n + missing.get(p.slug)!.length,
                0
              );
              return (
                <Fragment key={`series:${group.series}`}>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={columnCount} className="py-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setCollapsed(
                            isCollapsed
                              ? collapsed.filter(s => s !== group.series)
                              : [...collapsed, group.series]
                          )
                        }
                      >
                        {isCollapsed ? (
                          <ChevronRightIcon data-icon="inline-start" />
                        ) : (
                          <ChevronDownIcon data-icon="inline-start" />
                        )}
                        <span className="font-semibold">{group.series}</span>
                      </Button>
                      <span className="text-muted-foreground text-xs">
                        合集 · {group.posts.length} 篇 · {group.date}
                        {lacking > 0 && ` · 还差 ${lacking} 处`}
                      </span>
                    </TableCell>
                  </TableRow>
                  {!isCollapsed &&
                    ordered(group).map((post, index) =>
                      visible(post) ? postRow(post, group, index) : null
                    )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {newPost && (
        <NewPostDialog lang={lang} onClose={() => setNewPost(false)} />
      )}
      {platform !== undefined && (
        <PlatformDialog
          platform={platform}
          onClose={() => setPlatform(undefined)}
        />
      )}
    </div>
  );
}
