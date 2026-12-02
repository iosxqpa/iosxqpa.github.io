import { useEffect, useRef } from "react";
import { createMarkdownEditor } from "@/edit/app/lib/markdownEditor";

export type MarkdownHandle = { get(): string; focus(): void };

/**
 * 正文的源码编辑框（CodeMirror）。只在第一次渲染时用 initial，之后内容由编辑框自己管，
 * 通过 onReady 拿到的 handle 读取
 */
export function MarkdownEditor({
  initial,
  onChange,
  upload,
  onReady,
  className,
}: {
  initial: string;
  onChange: () => void;
  upload: (file: File) => Promise<string>;
  onReady: (handle: MarkdownHandle) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  // 回调可能每次渲染都是新的，存起来让编辑框总是调到最新的
  const latest = useRef({ onChange, upload });
  latest.current = { onChange, upload };

  useEffect(() => {
    const handle = createMarkdownEditor(
      box.current!,
      initial,
      () => latest.current.onChange(),
      file => latest.current.upload(file)
    );
    onReady(handle);
    return () => handle.destroy();
    // 只建一次
  }, []);

  return <div ref={box} className={className} />;
}
