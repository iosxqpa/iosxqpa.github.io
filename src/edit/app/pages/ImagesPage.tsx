import {
  CopyIcon,
  ImageIcon,
  PencilIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { usePlanConfirm } from "@/edit/app/components/PlanDialog";
import { Badge } from "@/edit/app/components/ui/badge";
import { Button } from "@/edit/app/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/edit/app/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/edit/app/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/edit/app/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/edit/app/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/edit/app/components/ui/input-group";
import { Spinner } from "@/edit/app/components/ui/spinner";
import { langName, postHref } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import { cn } from "@/edit/app/lib/utils";
import {
  deleteImage,
  imageUrl,
  listImages,
  renameImage,
  uploadImage,
} from "@/edit/app/lib/api";
import { DEFAULT_LANG, type ImageInfo } from "@/edit/types";

const STEM = "[A-Za-z0-9][A-Za-z0-9_\\-]*";

/** 从剪贴板或拖进来的东西里取出图片文件 */
const imageFiles = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter(file => file.type.startsWith("image/"));

const sizeText = (bytes: number) =>
  bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const extOf = (file: File) =>
  (file.name.split(".").pop() || file.type.split("/")[1] || "")
    .toLowerCase()
    .replace("jpeg", "jpg");

/** 图片管理：.imgs 里的所有图片，谁在用、改名、删除、上传 */
export function ImagesPage() {
  const { state, reload } = useStore();
  const [images, setImages] = useState<ImageInfo[]>();
  const [version, setVersion] = useState("");
  const [uploading, setUploading] = useState<File[]>();
  const [renaming, setRenaming] = useState<ImageInfo>();
  const [over, setOver] = useState(false);
  const [planDialog, confirmPlan] = usePlanConfirm();
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [list] = await Promise.all([listImages(), reload()]);
      setImages(list);
      setVersion(Date.now().toString());
    } catch (err) {
      toast.error((err as Error).message);
    }
  }, [reload]);
  useEffect(() => void load(), [load]);

  // 整页都能粘贴、拖进图片；弹窗开着时不接
  useEffect(() => {
    const busy = () => !!document.querySelector("[role=dialog]");
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFiles(e.clipboardData);
      if (busy() || !files.length) return;
      e.preventDefault();
      setUploading(files);
    };
    const onDragOver = (e: DragEvent) => {
      if (busy() || !e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setOver(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setOver(false);
    };
    const onDrop = (e: DragEvent) => {
      setOver(false);
      const files = imageFiles(e.dataTransfer);
      if (busy() || !files.length) return;
      e.preventDefault();
      setUploading(files);
    };
    document.addEventListener("paste", onPaste);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
    };
  }, []);

  async function remove(image: ImageInfo) {
    try {
      const plan = await deleteImage(image.name, {}, false);
      const options = await confirmPlan({
        title: `删除图片 ${image.name}`,
        plan,
        kind: "delete",
        options: [{ key: "removeRefs", label: "同时去掉文章里引用它的地方" }],
        confirmText: "删除",
      });
      if (!options) return;
      await deleteImage(image.name, options, true);
      toast.success(`删掉了 ${image.name}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
    await load();
  }

  const refLabel = (file: string) => {
    const post = state.posts.find(p => p.file === file);
    if (!post) return { label: file, href: null };
    const label = `${post.meta.title || post.slug}${post.lang === DEFAULT_LANG ? "" : `（${langName(post.lang)}）`}`;
    return { label, href: postHref(post.slug, post.lang) };
  };

  const unused = images?.filter(i => !i.refs.length).length ?? 0;

  return (
    <div
      className={cn(
        "mx-auto flex max-w-[1500px] flex-col gap-4 p-6",
        over &&
          "outline-primary rounded-xl outline-2 -outline-offset-8 outline-dashed"
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">图片</h1>
        <Button onClick={() => picker.current?.click()}>
          <UploadIcon data-icon="inline-start" />
          上传图片
        </Button>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={e => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) setUploading(files);
          }}
        />
      </div>
      <p className="text-muted-foreground text-sm">
        {images
          ? `${images.length} 张${unused ? `，其中 ${unused} 张没被引用` : ""}。`
          : ""}
        也可以直接粘贴或拖进这一页。正文里写{" "}
        <code className="bg-muted rounded px-1 font-mono text-xs">
          ![说明](./.imgs/文件名)
        </code>
        ，在编辑正文时粘贴或拖进图片会自动存好并插入这一行。
      </p>
      {!images ? (
        <Spinner />
      ) : !images.length ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ImageIcon />
            </EmptyMedia>
            <EmptyTitle>还没有图片</EmptyTitle>
            <EmptyDescription>
              粘贴、拖进来，或者点「上传图片」。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
          {images.map(image => {
            const markdown = `![](./.imgs/${image.name})`;
            return (
              <Card key={image.name} size="sm" className="pt-0">
                <a
                  href={imageUrl(image.name, version)}
                  target="_blank"
                  className="bg-muted flex h-40 items-center justify-center overflow-hidden"
                >
                  <img
                    src={imageUrl(image.name, version)}
                    alt={image.name}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain"
                  />
                </a>
                <CardHeader>
                  <CardTitle className="font-mono text-xs break-all">
                    {image.name}
                  </CardTitle>
                  <CardDescription>{sizeText(image.size)}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 text-xs">
                  {image.refs.length ? (
                    <ul className="flex flex-col gap-0.5">
                      {image.refs.map(ref => {
                        const { label, href } = refLabel(ref.file);
                        return (
                          <li key={`${ref.file}:${ref.line}`} title={ref.text}>
                            {href ? (
                              <a
                                href={href}
                                className="underline underline-offset-2"
                              >
                                {label}
                              </a>
                            ) : (
                              label
                            )}
                            <span className="text-muted-foreground">
                              {" "}
                              第 {ref.line} 行
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <Badge variant="destructive">没被引用</Badge>
                  )}
                </CardContent>
                <CardFooter className="gap-1">
                  <Button
                    variant="ghost"
                    size="xs"
                    title={markdown}
                    onClick={async () => {
                      await navigator.clipboard.writeText(markdown);
                      toast.success("复制好了");
                    }}
                  >
                    <CopyIcon data-icon="inline-start" />
                    Markdown
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setRenaming(image)}
                  >
                    <PencilIcon data-icon="inline-start" />
                    改名
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="text-destructive"
                    onClick={() => remove(image)}
                  >
                    <Trash2Icon data-icon="inline-start" />
                    删除
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
      {uploading && (
        <UploadDialog
          files={uploading}
          onClose={() => setUploading(undefined)}
          onDone={() => void load()}
        />
      )}
      {renaming && (
        <RenameImageDialog
          image={renaming}
          onClose={() => setRenaming(undefined)}
          confirmPlan={confirmPlan}
          onDone={() => void load()}
        />
      )}
      {planDialog}
    </div>
  );
}

/** 上传前给每张图起名，留空用 md5 */
function UploadDialog({
  files,
  onClose,
  onDone,
}: {
  files: File[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [names, setNames] = useState(() => files.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previews = useRef(files.map(f => URL.createObjectURL(f)));
  useEffect(
    () => () => previews.current.forEach(url => URL.revokeObjectURL(url)),
    []
  );

  async function upload() {
    setBusy(true);
    setError("");
    try {
      for (const [i, file] of files.entries()) {
        const saved = await uploadImage(
          file,
          file.name || `paste.${extOf(file)}`,
          names[i].trim()
        );
        if (saved.existed)
          toast.info(
            `${file.name || "粘贴的图片"} 和已有的 ${saved.name} 一样，没有另存`
          );
      }
      onDone();
      onClose();
    } catch (err) {
      setError((err as Error).message);
      onDone();
    }
    setBusy(false);
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={e => {
            e.preventDefault();
            void upload();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {files.length > 1 ? `上传 ${files.length} 张图片` : "上传图片"}
            </DialogTitle>
            <DialogDescription>
              存到
              src/content/posts/.imgs/。名字只能用英文、数字、连字符和下划线；内容一样的图片已经有了就不再存。
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {files.map((file, i) => (
              <div key={i} className="flex items-center gap-3">
                <img
                  src={previews.current[i]}
                  alt=""
                  className="bg-muted size-16 shrink-0 rounded-md object-contain"
                />
                <Field className="min-w-0 flex-1">
                  <FieldLabel htmlFor={`upload-${i}`} className="truncate">
                    {file.name || "粘贴的图片"}
                  </FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id={`upload-${i}`}
                      placeholder="留空用 md5"
                      pattern={STEM}
                      autoComplete="off"
                      autoFocus={i === 0}
                      value={names[i]}
                      onChange={e =>
                        setNames(
                          names.map((n, j) => (j === i ? e.target.value : n))
                        )
                      }
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>.{extOf(file)}</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>
              </div>
            ))}
            {error && <p className="text-destructive text-sm">{error}</p>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              上传
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** 图片改名：先看会改到哪些地方，确认后再改 */
function RenameImageDialog({
  image,
  onClose,
  confirmPlan,
  onDone,
}: {
  image: ImageInfo;
  onClose: () => void;
  confirmPlan: ReturnType<typeof usePlanConfirm>[1];
  onDone: () => void;
}) {
  const stem = image.name.replace(/\.[^.]+$/, "");
  const ext = image.name.slice(stem.length);
  const [to, setTo] = useState(stem);
  const [error, setError] = useState("");

  async function next() {
    try {
      const plan = await renameImage(image.name, to.trim(), false);
      onClose();
      const ok = await confirmPlan({
        title: `${image.name} 改名为 ${to.trim()}${ext}`,
        plan,
        kind: "rename",
        confirmText: "改名",
      });
      if (!ok) return;
      await renameImage(image.name, to.trim(), true);
      onDone();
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
            <DialogTitle>图片改名</DialogTitle>
            <DialogDescription>{image.name}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!error || undefined}>
            <FieldLabel htmlFor="image-rename">新名字</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="image-rename"
                required
                autoFocus
                pattern={STEM}
                value={to}
                aria-invalid={!!error || undefined}
                onChange={e => setTo(e.target.value)}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>{ext}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>文章里引用它的路径跟着改</FieldDescription>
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
