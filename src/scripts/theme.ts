/*
 * 亮 / 暗切换。
 * - 默认跟随系统（prefers-color-scheme）；
 * - 用户点过切换按钮，就把选择记在 localStorage，以后都用它；
 * - 首屏不闪：<head> 里的内联脚本（Layout.astro）在第一次绘制前已经把 data-theme 设好，这里只接着用。
 */
const THEME_KEY = "theme";
const LIGHT = "light";
const DARK = "dark";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function storedTheme(): string | null {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === LIGHT || v === DARK ? v : null;
  } catch {
    return null;
  }
}

let themeValue: string =
  (window as unknown as { __theme?: { value: string } }).__theme?.value ??
  storedTheme() ??
  (systemDark.matches ? DARK : LIGHT);

function reflect(): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", themeValue);
  root.classList.toggle("dark", themeValue === DARK);
  document
    .querySelector("#theme-btn")
    ?.setAttribute(
      "aria-label",
      document.documentElement.lang.startsWith("en")
        ? themeValue === DARK
          ? "Switch to light (now dark)"
          : "Switch to dark (now light)"
        : themeValue === DARK
          ? "切换到亮色（现在是暗色）"
          : "切换到暗色（现在是亮色）"
    );

  // 安卓浏览器地址栏的颜色跟着纸色
  const bg = window.getComputedStyle(document.body).backgroundColor;
  document
    .querySelector("meta[name='theme-color']")
    ?.setAttribute("content", bg);
}

function setup(): void {
  reflect();
  document.querySelector("#theme-btn")?.addEventListener("click", () => {
    themeValue = themeValue === LIGHT ? DARK : LIGHT;
    try {
      localStorage.setItem(THEME_KEY, themeValue);
    } catch {
      /* 隐私模式存不了，就只管这一页 */
    }
    reflect();
  });
}

setup();

// 页面切换（View Transitions）后重新绑定按钮
document.addEventListener("astro:after-swap", setup);

// 切页时把 theme-color 带过去，免得安卓的导航栏闪一下
document.addEventListener("astro:before-swap", event => {
  const color = document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute("content");
  if (color) {
    (event as { newDocument: Document }).newDocument
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", color);
  }
});

// 系统切了亮暗：用户没自己选过才跟着变，而且不记下来
systemDark.addEventListener("change", ({ matches }) => {
  if (storedTheme()) return;
  themeValue = matches ? DARK : LIGHT;
  reflect();
});
