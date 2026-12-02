import { useState } from "react";
import { Button } from "@/edit/app/components/ui/button";
import { Checkbox } from "@/edit/app/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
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
import { useStore } from "@/edit/app/lib/store";
import type { Platform } from "@/edit/types";

/** 加一个平台 / 改一个平台。平台列表存在发布记录文件里 */
export function PlatformDialog({
  platform,
  onClose,
}: {
  platform: Platform | null;
  onClose: () => void;
}) {
  const { mutatePublish } = useStore();
  const [id, setId] = useState(platform?.id ?? "");
  const [name, setName] = useState(platform?.name ?? "");
  const [hosts, setHosts] = useState(platform?.hosts.join(", ") ?? "");
  const [allowLinks, setAllowLinks] = useState(platform?.allowLinks ?? true);
  const [error, setError] = useState("");

  async function save() {
    const next: Platform = {
      id: id.trim(),
      name: name.trim(),
      hosts: hosts
        .split(/[,，\s]+/)
        .map(x => x.trim())
        .filter(Boolean),
      allowLinks,
    };
    let duplicate = false;
    const ok = await mutatePublish(d => {
      const index = d.platforms.findIndex(p => p.id === next.id);
      if (index >= 0 && !platform) duplicate = true;
      else if (index >= 0) d.platforms[index] = next;
      else d.platforms.push(next);
    });
    if (duplicate) setError(`已经有 ${next.id} 这个平台`);
    else if (ok) onClose();
  }

  async function remove() {
    if (!platform || !confirm(`去掉平台「${platform.name}」？发布记录不会删。`))
      return;
    const ok = await mutatePublish(d => {
      d.platforms = d.platforms.filter(p => p.id !== platform.id);
    });
    if (ok) onClose();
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
            <DialogTitle>
              {platform ? `平台：${platform.name}` : "加一个平台"}
            </DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="platform-id">id</FieldLabel>
                <Input
                  id="platform-id"
                  required
                  placeholder="英文短名，比如 juejin"
                  value={id}
                  readOnly={!!platform}
                  onChange={e => setId(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="platform-name">名字</FieldLabel>
                <Input
                  id="platform-name"
                  required
                  placeholder="比如 掘金"
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="platform-hosts">域名</FieldLabel>
              <Input
                id="platform-hosts"
                placeholder="juejin.cn"
                value={hosts}
                onChange={e => setHosts(e.target.value)}
              />
              <FieldDescription>
                用来从文章地址认出这个平台；多个用逗号隔开，子域名也算
              </FieldDescription>
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="platform-links"
                checked={allowLinks}
                onCheckedChange={v => setAllowLinks(v === true)}
              />
              <FieldLabel htmlFor="platform-links">正文里能带外链</FieldLabel>
            </Field>
            {error && <p className="text-destructive text-sm">{error}</p>}
          </FieldGroup>
          <DialogFooter>
            {platform && (
              <Button
                type="button"
                variant="destructive"
                className="mr-auto"
                onClick={remove}
              >
                去掉这个平台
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
