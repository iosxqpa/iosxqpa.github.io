import { XIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/edit/app/components/ui/badge";

/** 标签：回车或逗号加一个，点 × 去掉，退格删最后一个；可以从已有的标签里选 */
export function TagsInput({
  id,
  value,
  known,
  onChange,
}: {
  id?: string;
  value: string[];
  known: string[];
  onChange: (tags: string[]) => void;
}) {
  const [text, setText] = useState("");

  const add = (input = text) => {
    const fresh = input
      .split(/[,，]/)
      .map(t => t.trim())
      .filter(t => t && !value.includes(t));
    setText("");
    if (fresh.length) onChange([...value, ...fresh]);
  };

  return (
    <div className="border-input focus-within:border-ring focus-within:ring-ring/50 dark:bg-input/30 flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1.5 focus-within:ring-3">
      {value.map(tag => (
        <Badge key={tag} variant="secondary" className="gap-0.5 pr-0.5">
          {tag}
          <button
            type="button"
            aria-label={`去掉 ${tag}`}
            className="hover:bg-background rounded-sm p-0.5"
            onClick={() => onChange(value.filter(t => t !== tag))}
          >
            <XIcon className="size-3" />
          </button>
        </Badge>
      ))}
      <input
        id={id}
        list="edit-known-tags"
        className="placeholder:text-muted-foreground min-w-36 flex-1 bg-transparent text-sm outline-none"
        placeholder="加标签，回车确认"
        value={text}
        onChange={e => {
          // 从候选里点选时直接加上
          if (known.includes(e.target.value)) add(e.target.value);
          else setText(e.target.value);
        }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" || e.key === "," || e.key === "，") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add()}
      />
      <datalist id="edit-known-tags">
        {known.map(t => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </div>
  );
}
