import { useState, type ReactNode } from "react";
import { Badge } from "@/edit/app/components/ui/badge";
import { Button } from "@/edit/app/components/ui/button";
import { Checkbox } from "@/edit/app/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/edit/app/components/ui/dialog";
import { Field, FieldLabel } from "@/edit/app/components/ui/field";
import { ScrollArea } from "@/edit/app/components/ui/scroll-area";
import { postHref } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";
import type { DeleteOptions, Plan, Ref } from "@/edit/types";

type Option = { key: keyof DeleteOptions; label: string };

export type PlanRequest = {
  title: string;
  plan: Plan;
  kind: "rename" | "delete";
  /** 删除时可以勾的选项；没有相关的东西时不显示 */
  options?: Option[];
  confirmText: string;
};

function Section({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-2 text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

/**
 * 改名、删除之前，把会动到的文件、引用到的地方、会一起删的图片列出来，确认后才做。
 * 选项只有整体勾或不勾，不能挑其中几处
 */
function PlanDialog({
  request,
  onDone,
}: {
  request: PlanRequest;
  onDone: (result: DeleteOptions | null) => void;
}) {
  const { state } = useStore();
  const { plan, kind } = request;
  const [chosen, setChosen] = useState<DeleteOptions>({});
  const removable = plan.refs.some(ref => ref.removable);
  const options = (request.options ?? []).filter(o =>
    o.key === "removeRefs" ? removable : plan.images.length > 0
  );

  const tag = (ref: Ref): [string, "secondary" | "outline" | "destructive"] => {
    if (kind === "rename") return ["跟着改", "secondary"];
    if (!ref.removable) return ["要手动改", "outline"];
    return chosen.removeRefs
      ? ["会去掉", "destructive"]
      : ["留着", "secondary"];
  };
  const linkOf = (ref: Ref) => {
    const post = state.posts.find(p => p.file === ref.file);
    return post ? postHref(post.slug, post.lang) : null;
  };

  return (
    <Dialog open onOpenChange={open => !open && onDone(null)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{request.title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Section title={kind === "rename" ? "改名" : "删除"}>
            <ul className="font-mono text-xs break-all">
              {plan.files.map(f => (
                <li key={f.from}>
                  {f.from}
                  {f.to && ` → ${f.to}`}
                </li>
              ))}
            </ul>
          </Section>
          <Section
            title={
              plan.refs.length
                ? `引用（${plan.refs.length} 处）`
                : "没有别处引用"
            }
          >
            {plan.refs.length > 0 && (
              <ScrollArea className="max-h-[40vh] rounded-md border">
                <ul className="divide-y">
                  {plan.refs.map(ref => {
                    const [label, variant] = tag(ref);
                    const where =
                      ref.kind === "record"
                        ? `${ref.file} 第 ${ref.line} 条`
                        : `${ref.file}:${ref.line}`;
                    const href = linkOf(ref);
                    return (
                      <li
                        key={`${ref.file}:${ref.line}:${ref.kind}`}
                        className="flex flex-col gap-1 px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant={variant}>{label}</Badge>
                          {href ? (
                            <a
                              href={href}
                              className="font-mono text-xs underline"
                              onClick={() => onDone(null)}
                            >
                              {where}
                            </a>
                          ) : (
                            <span className="font-mono text-xs">{where}</span>
                          )}
                        </div>
                        <span className="text-muted-foreground text-xs break-all">
                          {ref.text}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </ScrollArea>
            )}
          </Section>
          {plan.images.length > 0 && (
            <Section
              title={
                <>
                  只被这篇用到的图片（{plan.images.length} 张）
                  <Badge
                    variant={chosen.deleteImages ? "destructive" : "secondary"}
                  >
                    {chosen.deleteImages ? "会删" : "留着"}
                  </Badge>
                </>
              }
            >
              <ul className="font-mono text-xs">
                {plan.images.map(name => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </Section>
          )}
          {options.map(o => (
            <Field key={o.key} orientation="horizontal">
              <Checkbox
                id={`plan-${o.key}`}
                checked={!!chosen[o.key]}
                onCheckedChange={v =>
                  setChosen({ ...chosen, [o.key]: v === true })
                }
              />
              <FieldLabel htmlFor={`plan-${o.key}`}>{o.label}</FieldLabel>
            </Field>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onDone(null)}>
            取消
          </Button>
          <Button
            variant={kind === "delete" ? "destructive" : "default"}
            onClick={() => onDone(chosen)}
          >
            {request.confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 用法：const [dialog, confirmPlan] = usePlanConfirm(); 渲染 dialog，await confirmPlan({...}) 得到勾的选项或 null */
export function usePlanConfirm() {
  const [current, setCurrent] = useState<{
    request: PlanRequest;
    resolve: (result: DeleteOptions | null) => void;
  } | null>(null);

  const confirmPlan = (request: PlanRequest) =>
    new Promise<DeleteOptions | null>(resolve =>
      setCurrent({ request, resolve })
    );

  const dialog = current && (
    <PlanDialog
      request={current.request}
      onDone={result => {
        current.resolve(result);
        setCurrent(null);
      }}
    />
  );
  return [dialog, confirmPlan] as const;
}
