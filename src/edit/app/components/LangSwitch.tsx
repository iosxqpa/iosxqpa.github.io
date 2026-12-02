import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/edit/app/components/ui/toggle-group";
import { langName } from "@/edit/app/lib/route";
import { useStore } from "@/edit/app/lib/store";

/** 切换语言。href 给出每个语言要去的地方，返回 null 表示这篇没有这个语言 */
export function LangSwitch({
  lang,
  href,
}: {
  lang: string;
  href: (lang: string) => string | null;
}) {
  const { state } = useStore();
  if (state.langs.length < 2) return null;
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={lang}
      onValueChange={value => {
        const target = value && href(value);
        if (target) location.hash = target;
      }}
      aria-label="语言"
    >
      {state.langs.map(l => (
        <ToggleGroupItem
          key={l}
          value={l}
          disabled={!href(l)}
          title={href(l) ? undefined : "这篇还没有这个语言的版本"}
        >
          {langName(l)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
