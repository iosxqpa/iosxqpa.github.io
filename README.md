# iosxqpa.github.io

艾欧饲的博客：没有 Mac，在 Windows、Linux 上做 iOS 开发的笔记。地址：https://iosxqpa.github.io/

- 显示的名字「艾欧饲」、网址、作者在 `astro-paper.config.ts`；账号和网址里的 id 是 iosxqpa
- 首页是艾欧饲的个人主页（`src/pages/index.astro`）：一句话介绍和铅笔小画，下面三节：① 看视频 ② 最近写的（最多 4 篇，全部文章在 `/blog/`）③ 用到的工具
- 发视频的平台（B 站、YouTube）在 `src/data/channels.ts`：首页「看视频」的卡片和页脚的图标都从这里取，图标是 `src/assets/icons/socials/` 里自己画的 SVG
- 「用到的工具」和页脚的工具链接在 `src/data/tools.ts`，中英文各一份；写了 `github` 的工具名字后面多一个 GitHub 链接
- 访问统计用 [Umami Cloud](https://umami.is/)（不用 cookie），脚本和 Website ID 在 `src/custom/Head.astro`；只在 `pnpm build` 出来的页面里加载，`pnpm dev` 不加载，只统计 iosxqpa.github.io 上的访问（本地 preview 不算）。要关掉，删掉那个文件里的 `<script>`

基于 [AstroPaper](https://github.com/satnaing/astro-paper)（MIT，许可证见 `LICENSE`）改的：功能沿用它的（搜索、标签、归档（画成一条时间线）、文章旁的大纲、亮暗切换、RSS、sitemap），外观换成我们视频的「铅笔说明书」画风。推到 `main` 后由 GitHub Actions 构建、发布到 GitHub Pages（`.github/workflows/deploy.yml`）。

```bash
pnpm install
pnpm dev       # 本地预览 http://localhost:4321（搜索要先 build 一次才有索引）
pnpm build     # 类型检查 + 构建到 dist/ + 生成 Pagefind 搜索索引
pnpm preview   # 看构建好的站
```

改了 `src/utils/rehypeStepHeadings.ts` 这类处理 Markdown 的插件，本地要先删掉 `node_modules/.astro/` 再 build，不然文章会用缓存里旧的渲染结果（GitHub Actions 每次都是新的，不受影响）。

## 写文章

一篇一个文件，放 `src/content/posts/<slug>.md`。文件名用英文（小写、连字符），它就是网址：`https://iosxqpa.github.io/blog/<slug>/`，发出去以后不要改名，视频简介里引用的就是这个地址。

YAML 头：

| 字段 | 说明 |
|---|---|
| `title` | 标题 |
| `description` | 一两句摘要，用在列表页、搜索结果和分享卡片 |
| `pubDatetime` | 发布日期，如 `2026-11-30`；比构建那天晚的不会出现（按北京时间算） |
| `modDatetime` | 发布后改过时写，可选；列表按它排序 |
| `tags` | 标签，可选，`[a, b]` 或块列表都行；网址里保留中文，英文转小写 |
| `featured` | `true` 时在首页「最近写的」里排最前，带一块「先读这篇」标签，可选 |
| `draft` | `true` 时不发布，可选 |
| `hideToc` | `true` 时不显示文章旁的大纲，可选 |
| `ogImage` | 这篇的分享图，可选；不写用 `public/default-og.png` |
| `series` | 合集名，可选，如 `SideStore 与 iOS 侧载`；名字一样的文章归成一个合集 |
| `seriesOrder` | 在合集里排第几（1、2、3…），可选；不写的按发布时间排在写了的后面 |

写了 `series` 的文章，标题下面有一张合集卡：「合集：xxx · 共 N 篇，这是第 k 篇」，列出同合集的每一篇，当前这篇铺一条淡色带。所有合集在 `/series/`，每个合集一页 `/series/<合集名>/`（网址里合集名的写法和标签一样：保留中文，英文转小写，空格换成连字符），导航里的「合集」就是它。

文章末尾（上一篇 / 下一篇上面）有一节「接着读」：在合集里的文章先给出合集的下一篇；再按共同标签数推荐最多 3 篇合集外面的文章（同一合集的已经在合集卡里列过，不重复）。一篇都没有就不显示。

二级标题会自动加上编号徽章（①②③）和一条淡色带：标题里自己写了序号（`## 一、现场`），就用写的序号，序号文字由徽章代替；都没写就按顺序编。没写序号的标题（比如 `## 最后`）不编号。

### 提示框

正文里要提醒读者的话，用 GitHub 的写法写成引用块，第一行是类型：

```markdown
> [!NOTE]
> 免费账号签的 App 7 天过期，到期后图标还在，点开就闪退。

> [!TIP]
> 有源码时用 `kxbuild project add-setting` 改 Bundle ID，不用改包。

> [!WARNING]
> 卸载 App 不会退还 App ID 的名额。

> [!CAUTION]
> 吊销证书以后，这张证书签过的 App 全部打不开。

> [!TIP] 自己写的标题
> 类型后面写了字，标签就用写的字。

> [!NOTE]- 默认收起
> 类型后面加 `-` 是能折叠的，默认收起；加 `+` 默认展开。
```

画出来是一张贴在纸上的便签：手画边框，左上角一小块手写标签。

| 写法 | 标签 | 颜色 |
|---|---|---|
| `[!NOTE]`（也可以写 `[!INFO]`） | 注意 | 天蓝 |
| `[!TIP]`（`[!HINT]`） | 提示 | 薄荷 |
| `[!IMPORTANT]` | 重要 | 淡紫 |
| `[!WARNING]`（`[!ATTENTION]`） | 警告 | 沙色底、盖章黄标签 |
| `[!CAUTION]`（`[!DANGER]`、`[!ERROR]`） | 危险 | 砖红：只给会弄坏东西、丢数据这类 |

标签文字（中、英各一套）和别名在 `src/utils/callouts.ts`，样式在 `src/styles/article.css` 末尾。普通的 `>` 引用块不受影响，还是左边一道铅笔括号。

## 英文版

站点支持英文文章，网址是 `/en/blog/<slug>/`。现在一篇英文文章都没有，所以 `/en/` 下面什么页面都不生成（不会有一堆空页面被搜索引擎收录）；放进第一篇英文文章，下面这些就一起出现：

- `/en/`（英文首页）、`/en/blog/`、`/en/blog/<slug>/`、`/en/tags/`、`/en/tags/<tag>/`、`/en/archives/`；英文文章里写了 `series` 才有 `/en/series/`
- 这些页面的界面文字是英文（`src/i18n/lang/en.ts`），`<html lang="en">`，日期写成 `Nov 30, 2026`
- 英文首页和中文首页同样的结构，文字是英文（工具、视频平台的英文说明在 `tools.ts`、`channels.ts` 的 `en` 里）；英文页面上没有搜索（搜索页只有中文的），RSS 只有中文文章

加一篇英文文章：

1. 放在 `src/content/posts/en/<slug>.md`，按目录判断语言，不用写 `lang` 字段。YAML 头和中文文章一样（标题、描述、标签都写英文）
2. 是某篇中文文章的翻译时，文件名用和中文那篇**一样的 slug**，比如 `src/content/posts/en/sidestore-invalidvpn-heartbeat.md`。两篇的页头会各出现一个切换（中文页上是「EN」，英文页上是「中文」；手机上放在日期那一行），`<head>` 里也会写上 `hreflang`，告诉搜索引擎这是同一篇的两个语言。只有一边有的文章不显示切换
3. 英文文章的标签、合集、相关文章、上一篇 / 下一篇、时间线都只在英文文章之间算，不和中文的混在一起
4. 提示框（`> [!NOTE]` 等）在英文文章里自动用英文标签（Note、Tip、Important、Warning、Caution）

代码上：文章语言和网址在 `src/utils/postLang.ts`、`src/utils/getPostPaths.ts`；英文页面在 `src/pages/[lang]/`，每个文件只是引用对应的中文页面、按语言生成路径（`src/utils/staticPaths.ts`），页面本身两种语言共用。要再加一种语言：在 `postLang.ts` 的 `EXTRA_LANGS`、`astro.config.ts` 的 `i18n.locales` 里加上，再在 `src/i18n/lang/` 放一份界面文字。

## 评论

文章最下面（上一篇 / 下一篇后面）是评论区，用 [Giscus](https://giscus.app)：评论存在本仓库的 GitHub Discussions 里，读者用 GitHub 账号登录后留言；一篇文章按网址（pathname）对应一条讨论，第一条评论发出时自动建。

- 参数都在 `src/data/giscus.ts`：仓库、仓库 ID、分类、分类 ID、对应方式、评论框在上还是在下。界面语言按页面走（中文页 `zh-CN`，英文页 `en`）
- 换分类：在 Discussions 里建好新分类，到 giscus.app 填上本仓库、选这个分类，把它生成的 `data-category`、`data-category-id` 两个值抄进 `giscus.ts` 的 `category`、`categoryId`。已有的评论还在旧分类的讨论里，不会自动搬过去
- 亮暗跟着站点切换（`src/components/Comments.astro` 用 postMessage 通知 giscus 换主题）。主题是 `public/giscus-light.css`、`public/giscus-dark.css`（纸色、石墨字、铅笔框），颜色抄自 `theme.css`，改 `theme.css` 时一起改。giscus 只认公网地址，所以这两个文件只在正式网址 `https://iosxqpa.github.io/` 上用，本地预览时是 giscus 自带的 light / dark
- 页面组件在 `src/custom/PostEnd.astro`；某些文章不要评论的话，在那里按 `post` 判断

## 画风

规则来自视频账号的画风规范（铅笔说明书）：

- 颜色和字体只在 `src/styles/theme.css` 里定义（亮色取自视频的 `pencil` 调色板，暗色是同一套角色在深色石墨底上的版本），别处只用变量。
- 铅笔线、色带、手画方框这些形状在 `src/styles/pencil.css`，文章正文的排版在 `src/styles/article.css`。
- 编号徽章的 SVG 由 `src/utils/stepBadge.ts` 生成，正文标题、侧边大纲、首页共用。
- 字体都自托管：手写的地方（标题、步骤名、大纲、标签）用霞鹜文楷屏幕阅读版（按字切片，浏览器只下载用到的字）；正文用系统黑体（思源黑体 / 苹方 / 微软雅黑），和视频字幕同一类字，长文读着不累；编号数字用 Alfa Slab One；代码用 Maple Mono。
- 蓝色只用在大纲里「当前读到的一节」；砖红只表示错误（404）。
- 分享图 `public/default-og.png` 是封面画法：左边橙色色块上放大标题，右边纸上放首页那张铅笔小画。
