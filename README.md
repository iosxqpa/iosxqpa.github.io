# iosxqpa.github.io

艾欧饲的博客：没有 Mac，在 Windows、Linux 上做 iOS 开发的笔记。地址：https://iosxqpa.github.io/

- 显示的名字「艾欧饲」、网址、作者在 `astro-paper.config.ts`；账号和网址里的 id 是 iosxqpa
- 首页是一张名片（`src/pages/index.astro`），电脑上一屏看完：头像和站名、大标题「没有 Mac，也做 iOS 开发」、一段介绍和铅笔小画（首页的导航栏不放头像和站名，别的页面导航栏左上角是头像加站名；网页标题还是站名），下面按组列链接（视频、iOS 开发工具），左边手写组名，右边每行「名字 —— 一句说明 →」。首页不列文章，文章从导航栏的「文章」（`/blog/`）进，RSS 在页脚
- 发视频的平台（B 站、YouTube）在 `src/data/channels.ts`：首页「视频」那一组和页脚的图标都从这里取，图标是 `src/assets/icons/socials/` 里自己画的 SVG
- 首页「iOS 开发工具」那一组在 `src/data/tools.ts`；写了 `github` 的工具名字后面多一个 GitHub 小链接
- 页脚只有版权和 RSS、B 站、YouTube、GitHub 四个图标
- 头像 `src/assets/avatar.jpg`：从作者给的 1200×1200 原图里裁出以人物为中心的正方形（x 400–900、y 440–940，右上的竖排字不要），页面上由 Astro 的 `<Image>` 按用到的尺寸输出 webp。用在两处：首页名片（大圆头像，外面一圈铅笔圆）和其他页面导航栏站名前的小圆头像
- 访问统计用 [Umami Cloud](https://umami.is/)（不用 cookie），脚本和 Website ID 在 `src/custom/Head.astro`；只在 `pnpm build` 出来的页面里加载，`pnpm dev` 不加载，只统计 iosxqpa.github.io 上的访问（本地 preview 不算）。要关掉，删掉那个文件里的 `<script>`

基于 [AstroPaper](https://github.com/satnaing/astro-paper)（MIT，许可证见 `LICENSE`）改的：功能沿用它的（搜索、标签、归档（画成一条时间线）、文章旁的大纲、亮暗切换、RSS、sitemap），外观换成我们视频的「铅笔说明书」画风。推到 `master` 后由 GitHub Actions 构建、发布到 GitHub Pages（`.github/workflows/deploy.yml`）。

```bash
pnpm install
pnpm dev       # 本地预览 http://localhost:4321（搜索要先 build 一次才有索引）
pnpm build     # 类型检查 + 构建到 dist/ + 生成 Pagefind 搜索索引
pnpm preview   # 看构建好的站
```

改了 `src/utils/rehypeStepHeadings.ts` 这类处理 Markdown 的插件，本地要先删掉 `node_modules/.astro/` 再 build，不然文章会用缓存里旧的渲染结果（GitHub Actions 每次都是新的，不受影响）。

## 写文章

一篇一个文件，放 `src/content/posts/<slug>.md`。别的语言版本放同一个目录，叫 `<slug>.<语言>.md`（比如 `<slug>.en.md`），不进站点。文件名用英文（小写、连字符），它就是网址：`https://iosxqpa.github.io/blog/<slug>/`，发出去以后不要改名，视频简介里引用的就是这个地址。

每篇文章自成一篇：正文不提视频（不写「配套视频」「视频里讲了」之类），读者不一定看过视频。几篇相关的文章用合集（`series`）串起来。

图片都放 `src/content/posts/.imgs/`，各文章、各语言版本共用，正文里写相对路径：`![说明](./.imgs/图片名.png)`。构建时会转成 webp、压缩并写上宽高。图片名用英文、数字、连字符和下划线；在编辑模式或命令行里存图片，不起名就用内容的 md5，内容一样的图片只存一份。

YAML 头：

| 字段 | 说明 |
|---|---|
| `title` | 标题 |
| `description` | 一两句摘要，用在列表页、搜索结果和分享卡片 |
| `publishedAt` | 发布日期，如 `2026-11-30`；比构建那天晚的不会出现（按北京时间算） |
| `updatedAt` | 发布后改过时写，可选；列表按它排序 |
| `tags` | 标签，可选，`[a, b]` 或块列表都行；网址里保留中文，英文转小写 |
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

标签文字和别名在 `astro.config.ts` 的 `rehypeCallouts` 设置里，样式在 `src/styles/article.css` 末尾。普通的 `>` 引用块不受影响，还是左边一道铅笔括号。

## 评论

文章最下面（上一篇 / 下一篇后面）是评论区，用 [Giscus](https://giscus.app)：评论存在本仓库的 GitHub Discussions 里，读者用 GitHub 账号登录后留言；一篇文章按网址（pathname）对应一条讨论，第一条评论发出时自动建。

- 参数都在 `src/data/giscus.ts`：仓库、仓库 ID、分类、分类 ID、对应方式、评论框在上还是在下。界面语言固定 `zh-CN`
- 换分类：在 Discussions 里建好新分类，到 giscus.app 填上本仓库、选这个分类，把它生成的 `data-category`、`data-category-id` 两个值抄进 `giscus.ts` 的 `category`、`categoryId`。已有的评论还在旧分类的讨论里，不会自动搬过去
- 亮暗跟着站点切换（`src/components/Comments.astro` 用 postMessage 通知 giscus 换主题）。主题是 `public/giscus-light.css`、`public/giscus-dark.css`（纸色、石墨字、铅笔框），颜色抄自 `theme.css`，改 `theme.css` 时一起改。giscus 只认公网地址，所以这两个文件只在正式网址 `https://iosxqpa.github.io/` 上用，本地预览时是 giscus 自带的 light / dark
- 页面组件在 `src/custom/PostEnd.astro`；某些文章不要评论的话，在那里按 `post` 判断

## 画风

规则来自视频账号的画风规范（铅笔说明书）：

- 颜色和字体只在 `src/styles/theme.css` 里定义（亮色取自视频的 `pencil` 调色板，暗色是同一套角色在深色石墨底上的版本），别处只用变量。
- 铅笔线、色带、手画方框这些形状在 `src/styles/pencil.css`，文章正文的排版在 `src/styles/article.css`。
- 编号徽章的 SVG 由 `src/utils/stepBadge.ts` 生成，正文标题和侧边大纲共用。
- 字体都自托管：手写的地方（标题、步骤名、大纲、标签）用霞鹜文楷屏幕阅读版（按字切片，浏览器只下载用到的字）；正文用系统黑体（思源黑体 / 苹方 / 微软雅黑），和视频字幕同一类字，长文读着不累；编号数字用 Alfa Slab One；代码用 Maple Mono。
- 蓝色只用在大纲里「当前读到的一节」；砖红只表示错误（404）。
- 分享图 `public/default-og.png` 是封面画法：左边橙色色块上放大标题，右边纸上放首页那张铅笔小画。
