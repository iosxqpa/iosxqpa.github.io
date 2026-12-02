// 编辑页的主题：shadcn 默认，加上 themes/generate.ts 从 tweakcn 取的几个
export const THEMES = [
  { id: "", name: "默认" },
  { id: "claude", name: "Claude" },
  { id: "vercel", name: "Vercel" },
  { id: "supabase", name: "Supabase" },
  { id: "caffeine", name: "Caffeine" },
  { id: "notebook", name: "Notebook" },
] as const;

export const THEME_KEY = "edit-theme";

export function applyTheme(id: string) {
  if (id) document.documentElement.dataset.theme = id;
  else delete document.documentElement.dataset.theme;
  localStorage.setItem(THEME_KEY, id);
}

export const currentTheme = () => localStorage.getItem(THEME_KEY) ?? "";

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
