import { MoonIcon, SunIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/edit/app/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/edit/app/components/ui/select";
import {
  applyMode,
  applyTheme,
  currentMode,
  currentTheme,
  THEMES,
} from "@/edit/app/lib/themes";

// Select 的值不能是空字符串，默认主题用这个占位
const DEFAULT = "default";

/** 右上角：选主题、切亮暗 */
export function ThemePicker() {
  const [theme, setTheme] = useState(currentTheme() || DEFAULT);
  const [mode, setMode] = useState(currentMode);
  const dark = mode === "dark";

  return (
    <div className="flex items-center gap-1">
      <Select
        value={theme}
        onValueChange={value => {
          setTheme(value);
          applyTheme(value === DEFAULT ? "" : value);
        }}
      >
        <SelectTrigger size="sm" aria-label="主题">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {THEMES.map(t => (
              <SelectItem key={t.id || DEFAULT} value={t.id || DEFAULT}>
                {t.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={dark ? "换成亮色" : "换成暗色"}
        onClick={() => {
          const next = dark ? "light" : "dark";
          setMode(next);
          applyMode(next);
        }}
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </Button>
    </div>
  );
}
