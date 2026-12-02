import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/edit/app/components/ui/badge";
import { Button } from "@/edit/app/components/ui/button";
import {
  cellState,
  recordsOf,
  STATUS_LABEL,
  UNKNOWN,
} from "@/edit/app/lib/publish";
import { useStore } from "@/edit/app/lib/store";
import { type PostRef, RecordDialog } from "./RecordDialog";

/** 一篇文章在一个平台上的记录：每条一个日期链接加「改」，没有就是「没发 · 记一条」 */
export function RecordCell({
  post,
  column,
}: {
  post: PostRef;
  column: string;
}) {
  const { state } = useStore();
  const data = state.publish!;
  const [editing, setEditing] = useState<number | null | undefined>(undefined);
  const records = recordsOf(data, post.slug, column);
  const canAdd = column !== UNKNOWN;

  return (
    <div className="flex flex-col items-start gap-1">
      {records.map(record => {
        const index = data.records.indexOf(record);
        const label = record.status
          ? STATUS_LABEL[record.status]
          : record.publishAt || "已发";
        return (
          <div
            key={index}
            className="flex items-center gap-1 whitespace-nowrap"
          >
            {record.status ? (
              <Badge
                variant={
                  record.status === "rejected" ? "destructive" : "secondary"
                }
              >
                {label}
              </Badge>
            ) : record.url ? (
              <a
                href={record.url}
                target="_blank"
                rel="noreferrer"
                title={record.url}
                className="font-medium underline underline-offset-4"
              >
                {label}
              </a>
            ) : (
              <span title="没有地址">{label} 无地址</span>
            )}
            <Button variant="ghost" size="xs" onClick={() => setEditing(index)}>
              改
            </Button>
          </div>
        );
      })}
      {records.length > 1 && cellState(records) === "ok" && (
        <span className="text-muted-foreground text-xs">
          有 {records.length} 条
        </span>
      )}
      {canAdd &&
        (records.length ? (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="再记一条"
            onClick={() => setEditing(null)}
          >
            <PlusIcon />
          </Button>
        ) : (
          <Button
            variant="outline"
            size="xs"
            className="text-destructive border-dashed"
            onClick={() => setEditing(null)}
          >
            没发 · 记一条
          </Button>
        ))}
      {editing !== undefined && (
        <RecordDialog
          post={post}
          column={column}
          index={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
