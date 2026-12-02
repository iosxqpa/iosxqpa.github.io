export { cn } from "cn";

/**
 * 切换按钮按下时的样子。shadcn 的 Toggle 按下只是 bg-muted，在浅色主题里和底色几乎一样，
 * 看不出哪个是开的，这里加上主色的淡底、字和边框
 */
export const toggleOn =
  "data-[state=on]:border-primary/50 data-[state=on]:bg-primary/10 data-[state=on]:text-primary";
