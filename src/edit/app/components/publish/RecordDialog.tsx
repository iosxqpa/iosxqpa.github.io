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
import { Field, FieldGroup, FieldLabel } from "@/edit/app/components/ui/field";
import { Input } from "@/edit/app/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/edit/app/components/ui/select";
import { columnsOf, platformName, platformOf } from "@/edit/app/lib/publish";
import { today } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import type { PublishRecord, RecordStatus } from "@/edit/types";

export type PostRef = { slug: string; title: string };

// Select 的值不能是空字符串
const AUTO = "auto";
const SENT = "sent";

/** 记一条 / 改一条发布记录。index 是 null 时是新记 */
export function RecordDialog({
  post,
  column,
  index,
  onClose,
}: {
  post: PostRef;
  column: string;
  index: number | null;
  onClose: () => void;
}) {
  const { state, mutatePublish } = useStore();
  const data = state.publish!;
  const record = index === null ? null : data.records[index];
  const [platform, setPlatform] = useState(column || AUTO);
  const [url, setUrl] = useState(record?.url ?? "");
  const [date, setDate] = useState(record?.publishAt || today());
  const [status, setStatus] = useState<string>(record?.status ?? SENT);

  async function save() {
    const next: PublishRecord = {
      url: url.trim(),
      publishAt: date,
      articleSlug: post.slug,
    };
    // 平台能从地址认出来就不写 platform，认不出来（比如没地址）才写
    if (platform !== AUTO && platformOf(next, data.platforms) !== platform)
      next.platform = platform;
    if (status !== SENT) next.status = status as RecordStatus;
    const ok = await mutatePublish(d => {
      if (index === null) d.records.push(next);
      else d.records[index] = next;
    });
    if (ok) onClose();
  }

  async function remove() {
    if (index === null || !confirm("删除这条发布记录？")) return;
    if (await mutatePublish(d => void d.records.splice(index, 1))) onClose();
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            void save();
          }}
        >
          <DialogHeader>
            <DialogTitle>{record ? "修改发布记录" : "记一条发布"}</DialogTitle>
            <DialogDescription>
              {post.title} · {post.slug}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel>平台</FieldLabel>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger aria-label="平台">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {columnsOf(data).map(id => (
                      <SelectItem key={id} value={id}>
                        {platformName(id, data.platforms)}（{id}）
                      </SelectItem>
                    ))}
                    <SelectItem value={AUTO}>按地址自动认</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="record-url">地址（还没有就留空）</FieldLabel>
              <Input
                id="record-url"
                type="url"
                placeholder="https://"
                autoComplete="off"
                value={url}
                onChange={e => setUrl(e.target.value)}
                autoFocus
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="record-date">日期</FieldLabel>
                <Input
                  id="record-date"
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>状态</FieldLabel>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger aria-label="状态">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={SENT}>发出去了</SelectItem>
                      <SelectItem value="rejected">审核不通过</SelectItem>
                      <SelectItem value="rejected_repeatedly">
                        审核多次不通过（不再提醒）
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter>
            {record && (
              <Button
                type="button"
                variant="destructive"
                className="mr-auto"
                onClick={remove}
              >
                删除这条
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit">保存</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
