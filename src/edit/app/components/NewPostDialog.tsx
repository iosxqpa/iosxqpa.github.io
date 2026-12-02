import { useState } from "react";
import { Button } from "@/edit/app/components/ui/button";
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
} from "@/edit/app/components/ui/field";
import { Input } from "@/edit/app/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/edit/app/components/ui/select";
import { Textarea } from "@/edit/app/components/ui/textarea";
import { createPost } from "@/edit/app/lib/api";
import { langName, postHref } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import { DEFAULT_LANG } from "@/edit/types";

/**
 * 新建文章，建出来是草稿。别的语言版本跟着中文的 slug：只能给还没有这个语言版本的中文文章建
 */
export function NewPostDialog({
  lang,
  onClose,
}: {
  lang: string;
  onClose: () => void;
}) {
  const { state } = useStore();
  const isZh = lang === DEFAULT_LANG;
  const has = new Set(
    state.posts.filter(p => p.lang === lang).map(p => p.slug)
  );
  const candidates = state.posts
    .filter(p => p.lang === DEFAULT_LANG && !has.has(p.slug))
    .sort((a, b) => b.meta.publishedAt.localeCompare(a.meta.publishedAt));
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState(isZh ? "" : (candidates[0]?.slug ?? ""));
  const [error, setError] = useState("");

  async function submit() {
    try {
      await createPost(lang, slug.trim(), title.trim());
      onClose();
      // 进这篇的编辑页；那边会重新读一遍文章
      location.hash = postHref(slug.trim(), lang);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {isZh ? "新建文章" : `新建${langName(lang)}版`}
            </DialogTitle>
            <DialogDescription>
              {isZh
                ? "建出来是草稿，发布日期先写今天。"
                : "选一篇中文文章，建出它的这个语言版本，文件名和中文的一样。建出来是草稿。"}
            </DialogDescription>
          </DialogHeader>
          {!isZh && !candidates.length ? (
            <p className="text-muted-foreground text-sm">
              每篇中文文章都已经有{langName(lang)}版了。
            </p>
          ) : (
            <FieldGroup>
              {!isZh && (
                <Field>
                  <FieldLabel>中文文章</FieldLabel>
                  <Select value={slug} onValueChange={setSlug}>
                    <SelectTrigger aria-label="中文文章">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {candidates.map(p => (
                          <SelectItem key={p.slug} value={p.slug}>
                            {p.meta.title}（{p.slug}）
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="new-title">标题</FieldLabel>
                <Textarea
                  id="new-title"
                  rows={2}
                  required
                  autoFocus
                  value={title}
                  onChange={e => setTitle(e.target.value.replace(/\n/g, " "))}
                  onKeyDown={e => e.key === "Enter" && e.preventDefault()}
                />
              </Field>
              {isZh && (
                <Field>
                  <FieldLabel htmlFor="new-slug">
                    文件名（英文小写、数字、连字符）
                  </FieldLabel>
                  <Input
                    id="new-slug"
                    required
                    placeholder="my-new-post"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    value={slug}
                    onChange={e => setSlug(e.target.value)}
                  />
                  <FieldDescription>
                    就是网址 /blog/&lt;文件名&gt;/，发出去以后不要改
                  </FieldDescription>
                </Field>
              )}
              {error && <p className="text-destructive text-sm">{error}</p>}
            </FieldGroup>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" disabled={!isZh && !candidates.length}>
              新建
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
