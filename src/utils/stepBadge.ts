/**
 * 编号徽章的 SVG，照视频里的 ①②③ 画：
 * 纸色星（锯齿一圈，细铅笔描边）→ 铅笔圈 → 番茄色片（往右下错开一点，压在线下）→ Alfa Slab One 的数字。
 * 颜色全用 CSS 变量（--badge-*，见 theme.css），亮暗模式自动换。
 * 正文标题（rehypeStepHeadings）、侧边大纲、首页都用这一个函数，长得一样。
 */

const C = 25; // viewBox 0 0 50 50 的圆心

function starPoints(spikes: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    // 尖角长短稍微不齐，像手画的
    const jitter = i % 2 === 0 ? ((i * 37) % 5) * 0.18 : 0;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push(
      `${(C + (r + jitter) * Math.cos(a)).toFixed(2)},${(C + (r + jitter) * Math.sin(a)).toFixed(2)}`
    );
  }
  return pts.join(" ");
}

const STAR = starPoints(16, 23.2, 18.6);

export function stepBadgeSvg(num: number | string) {
  const text = String(num);
  const size = text.length > 1 ? 15 : 19;
  return (
    `<svg viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg" focusable="false">` +
    `<polygon points="${STAR}" style="fill:var(--badge-star);stroke:var(--badge-line);stroke-width:.7;stroke-linejoin:round"/>` +
    `<circle cx="26.4" cy="26.6" r="14.2" style="fill:var(--badge-fill)"/>` +
    `<path d="M26.48 10.88A14.2 14.2 0 0 1 23.52 39.12A14.6 14.6 0 1 1 29.99 11.28" style="fill:none;stroke:var(--badge-line);stroke-width:1.9;stroke-linecap:round"/>` +
    `<text x="25" y="26" text-anchor="middle" dominant-baseline="central" style="font-family:var(--font-slab);font-size:${size}px;fill:var(--badge-num)">${text}</text>` +
    `</svg>`
  );
}
