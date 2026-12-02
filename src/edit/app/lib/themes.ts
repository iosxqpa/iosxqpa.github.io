// 编辑页的主题：themes/generate.ts 从 tweakcn 取的几个，默认 Claude
export const THEMES = [
  { id: "claude", name: "Claude" },
  { id: "vercel", name: "Vercel" },
  { id: "supabase", name: "Supabase" },
  { id: "caffeine", name: "Caffeine" },
  { id: "notebook", name: "Notebook" },
] as const;

export const THEME_KEY = "edit-theme";
export const DEFAULT_THEME = "claude";

export function applyTheme(id: string) {
  document.documentElement.dataset.theme = id;
  localStorage.setItem(THEME_KEY, id);
}

/** 存着的主题；没存过或者存的已经不在列表里了，用默认的 */
export const currentTheme = () => {
  const saved = localStorage.getItem(THEME_KEY);
  return THEMES.some(t => t.id === saved) ? saved! : DEFAULT_THEME;
};

// ---- 亮暗色：html 上有 dark 类就是暗色；不选时跟随系统 ----

export const MODE_KEY = "edit-color-mode";
export type Mode = "light" | "dark";

const systemDark = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export function currentMode(): Mode {
  const saved = localStorage.getItem(MODE_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return systemDark() ? "dark" : "light";
}

export function applyMode(mode: Mode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
  localStorage.setItem(MODE_KEY, mode);
}
