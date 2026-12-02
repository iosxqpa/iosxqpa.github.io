// 从 tweakcn（https://tweakcn.com）取主题，生成 themes.css，编辑页右上角可以切换。
// 加一个主题：在 THEMES 里加上 tweakcn 的主题名，再跑 node src/edit/app/themes/generate.ts；
// 然后把它加进 ../lib/themes.ts 的列表和 ../page.astro 开头那段脚本
import { writeFile } from "node:fs/promises";

export const THEMES = ["claude", "vercel", "supabase", "caffeine", "notebook"];

// 只取颜色、圆角和字体；阴影、字距这些 shadcn 的组件用不到
const COLORS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
];

type Vars = Record<string, string>;
type Item = { cssVars: { theme?: Vars; light?: Vars; dark?: Vars } };

const block = (selector: string, vars: string[]) =>
  `${selector} {\n${vars.map(line => `  ${line}`).join("\n")}\n}\n`;

const colors = (vars: Vars = {}) =>
  COLORS.filter(key => vars[key]).map(key => `--${key}: ${vars[key]};`);

let css =
  "/* 由 generate.ts 从 tweakcn 生成，不要手改。html 上的 data-theme 选主题，.dark 是暗色；带上 html 是为了压过 styles.css 里的 :root */\n\n";
for (const name of THEMES) {
  const res = await fetch(`https://tweakcn.com/r/themes/${name}.json`);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const { cssVars } = (await res.json()) as Item;
  const theme = { ...cssVars.theme, ...cssVars.light };
  const shared = [
    theme["font-sans"] && `--app-font-sans: ${theme["font-sans"]};`,
    theme["font-mono"] && `--app-font-mono: ${theme["font-mono"]};`,
    theme.radius && `--radius: ${theme.radius};`,
  ].filter((line): line is string => !!line);
  css += block(`html[data-theme="${name}"]`, [
    ...shared,
    ...colors(cssVars.light),
  ]);
  css += block(`html.dark[data-theme="${name}"]`, colors(cssVars.dark)) + "\n";
}

await writeFile(new URL("./themes.css", import.meta.url), css);
process.stdout.write(`themes.css：${THEMES.join("、")}\n`);
