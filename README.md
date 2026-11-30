# iosxqpa.github.io

没有 Mac，在 Windows、Linux 上做 iOS 开发的笔记。地址：https://iosxqpa.github.io/

用 [Astro](https://astro.build/) 的博客模板生成，推到 `main` 后由 GitHub Actions 构建、发布到 GitHub Pages（`.github/workflows/deploy.yml`）。

```bash
pnpm install
pnpm dev       # 本地预览 http://localhost:4321
pnpm build     # 构建到 dist/
```

## 写文章

一篇一个文件，放 `src/content/blog/<slug>.md`。文件名用英文（小写、连字符），它就是网址：`https://iosxqpa.github.io/blog/<slug>/`，发出去以后不要改名，视频简介里引用的就是这个地址。

YAML 头：

| 字段 | 说明 |
|---|---|
| `title` | 标题 |
| `description` | 一两句摘要，用在列表页和分享卡片 |
| `pubDate` | 发布日期，如 `2026-11-30` |
| `updatedDate` | 发布后改过时写，可选 |
| `tags` | 标签，可选 |
| `heroImage` | 题图，可选，相对路径指向 `src/assets/` 里的图 |
