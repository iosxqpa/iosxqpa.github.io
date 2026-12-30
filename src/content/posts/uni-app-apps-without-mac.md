---
title: 没有 Mac，在 Windows 上用 HBuilderX 编译 uni-app 开源 App：编过的项目和遇到的问题
description: 在 Windows 的 HBuilderX 里用 kxapp 的插件把 uni-app 开源 App 编成 iOS App：编过哪些、用的哪个提交，AppID、图标、页面不更新、服务端这些问题怎么办。
tags:
  - iOS开发
  - 没有Mac
  - uni-app
  - HBuilderX
  - kxapp
  - 开源项目
  - Windows
  - 离线打包
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 8
---

从 Gitee、GitHub 上挑 uni-app 写的开源 App，在一台 Windows 11 上用 HBuilderX 和 kxapp（一个跨平台编译 iOS 的工具）的 HBuilderX 插件编译成 iOS App，装到手机上。这篇是清单加问题：编过了哪些，uni-app 项目不用 Mac 时怎么编，遇到了哪些问题、怎么改。目前只编了一个，以后编了新的接着往里加。

uni-app 的 App 是两层：页面由 HBuilderX 编；原生的壳是 DCloud 的 iOS 离线 SDK，要编成 iOS 的程序、签名。平时这一步要么交给 DCloud 的云打包，要么在 Mac 上用 Xcode 离线打包。kxapp 的插件在 Windows 上做离线打包：导出 Xcode 工程、编译、签名、装进手机。HBuilderX 在 Linux 上只有命令行版，没试过，所以这篇在 Windows 上编。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。商城这类 App 要有服务端才能用，这里在本机起了服务端，浏览、登录、加购物车、下单都走通了；付款要微信支付，到「去付款」为止。

每个项目打哪些补丁、在 HBuilderX 里怎么编，写在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app) 的 `uni-app/` 目录里各项目的 README。那边一条命令编译的脚本还不支持 uni-app，要照 README 一步一步做。和 uni-app 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里，这里用到时链过去。

- App 在 Windows 11 上编：HBuilderX 5.39，iOS 离线 SDK 5.39.0；手机 iPhone X（iOS 16.7.11）。服务端在 Linux 上的 Docker 里。
- 签名用的是不带任何能力的通配符开发描述文件，工程里声明的能力要去掉，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-uni-app -->

| 项目 | 是什么 | 提交 | Vue |
|---|---|---|---|
| [fuyang_lipengjun/platform/uni-mall](https://gitee.com/fuyang_lipengjun/platform) | [微同商城的 uni-app 端（Java 21 后端在同一个仓库）](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app/platform-uni-mall) | `db63cca` | 2 |

<!-- /projects:built-uni-app -->

<!-- projects:built-summary-uni-app -->

目前 1 个。

<!-- /projects:built-summary-uni-app -->

微同商城是 Gitee 上的开源微信小程序商城，后台、App 的接口服务（Spring Boot，Java 21）和手机端都在一个仓库里，手机端 `uni-mall/` 是 HBuilderX 工程（Vue 2）。

## 怎么编

### 要先准备的

- HBuilderX（Windows 版）和同一个版本的 iOS 离线 SDK。
- kxapp 和它的 HBuilderX 插件：装好后 HBuilderX 的 Run 菜单里多出 Run on iPhone (KXApp)、Push Pages to iPhone (KXApp)。
- 签名用的证书和描述文件。
- DCloud 的 AppID、离线打包的 AppKey、Bundle ID，三样是一套：
  - AppID 是 `manifest.json` 的 `appid`，要在登录了的 HBuilderX 里重新获取，换成自己账号下的。别人账号下的 AppID，HBuilderX 不给编 App 资源，报「您不是这个应用的项目成员」。
  - AppKey 在 dev.dcloud.net.cn 按 Bundle ID 申请，插件里填的 Bundle ID 要和申请时一样。
  - 只想看编不编得过的话，这几样对不上也能编，装上以后打开会提示 AppKey 不对。

### 编和装

1. 打补丁，改好服务端地址这类项目自己的配置（见各项目的 README）。
2. 在 HBuilderX 里打开工程，手机连上电脑，Run → Run on iPhone (KXApp)：导出 Xcode 工程、编译、签名、装进手机、启动，一次走完。它会先检查手机，没连手机时连导出都不做。
3. 之后只改了页面，用 Run → Push Pages to iPhone (KXApp)：只编页面、推到手机上再重启 App，不重新安装，登录和本地数据都还在。

> [!NOTE] 覆盖安装不会更新页面
> uni-app 运行时用的是沙盒里 `Library/Pandora/apps/<AppID>/www` 那份页面，第一次打开时从安装包拷出来，以后不再拷。manifest 的 `versionCode`、`versionName`，导出工程里 `control.xml` 的 `appver`，改了都不会让它重新拷（微同商城上试过）。所以插件的 Run on iPhone 发现页面变了，会先卸载再装，本地数据清掉；不经过插件、自己覆盖安装的，要先卸载。同一个 AppID、Bundle ID 装过别的工程，打开看到的也是那个工程的页面。

> [!TIP] 只看编不编得过
> HBuilderX 开着时，它的命令行 `cli.exe` 也能调这个插件：`cli kxapp --action run|push|export|ipa --project <工程目录>`。不连手机时，先 `--action export` 导出到 `unpackage/kxapp/`，再 `kxapp build unpackage/kxapp/HBuilder-Hello/HBuilder-Hello.xcworkspace -s HBuilder -c Debug --no-ipa`。插件的控制台输出不写文件，要留日志也用这条命令。

### 工程的两种写法

- HBuilderX 工程：`manifest.json`、`pages.json` 在工程根目录，用 HBuilderX 自带的编译器，大多是 Vue 2。微同商城就是这种。
- 命令行工程（vite、vue-cli）：`package.json` 里有 `@dcloudio/uni-app`，源码多在 `src/`；有的 `manifest.json`、`pages.json` 是构建时生成的，仓库里没有。kxapp 的插件能不能直接导出这种工程，还没试。

## 遇到的问题

### 图标不在仓库里

DCloud 的 iOS 离线 SDK 里，`AppIcon` 是空的，图标要由项目提供：kxapp 的插件导出时，把 `manifest.json` 里配的 iOS 图标填进去。项目没配 iOS 图标，编图片资源这一步就报：

```
...\unpackage\kxapp\HBuilder-Hello\HBuilder\Images.xcassets: error: None of the input catalogs contained a matching stickers icon set, app icon set, or icon stack named  "AppIcon".
```

配了也可能不在：图标一般放在 `unpackage/res/icons/`，很多仓库的 `.gitignore` 不收 `/unpackage`，克隆下来 manifest 里有路径，文件却没有，照样编不过。微同商城就是这样。

改法：照 manifest 里的文件名放一套 iOS 图标。这里放的是别的工程的一套，所以手机桌面上是 uni-app 默认的图标。HBuilderX 里 manifest 的「App 图标配置」能从一张图生成一套，这个项目上没试过。

遇到的项目：[platform-uni-mall](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app/platform-uni-mall)。

### manifest 里要去掉的

- 广告（`sdkConfigs.ad`）：要 uni-AD 账号，SDK 还要从 CocoaPods 拉。
- 关联域名（`applinks:demo.com`）：开发描述文件没有这项能力，签不了名，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。

两处都改在 kxbuild-samples 的 `manifest.patch` 里。`manifest.json` 里勾了、却没配提供方的模块（OAuth、Payment、Push、Share），导出时会跳过（`WARN left out (no matching subspec)`），不影响编译，不用去掉。

遇到的项目：[platform-uni-mall](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app/platform-uni-mall)。

### 第一次打开，页面是空的

服务端在局域网 IP 上的，第一次打开时 iOS 先弹「本地网络」权限。点允许之前发出去的请求都失败，首页是空的，重开一次 App 就好。

遇到的项目：[platform-uni-mall](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app/platform-uni-mall)。

### 商城要自己起服务端

GitHub、Gitee 上星多的 uni-app 项目，大多是商城、后台、聊天系统的手机端，要有自己的服务端才能用。这里不连作者的线上演示站，用仓库自带的 Docker 配置在本机起服务端，数据用仓库自带的示例数据。微同商城为此改了这些：

- 登录：后端的登录全要真的微信（小程序、公众号、App 微信登录都要微信的 AppID 和密钥），商品详情、购物车、订单又都要登录。服务端加了一个只在本机打开（`DEVLOGIN_ENABLED=true`）的测试账号登录，App 的登录页换成「测试账号登录」。付款同理，到「去付款」为止。
- 接口地址：`uni-mall/utils/util.js` 的 `domain` 改成本机服务端的地址。
- 图片：示例数据里放在作者阿里云 OSS 上的图片打不开（403），首页轮播、「新品首发」「人气推荐」的底图换成自己画的，放在本机的 nginx 上。
- 商品详情的大图是空的：图集的 `img_url` 在数据库里是 `longblob`，实体里是 `byte[]`，App 的详情接口直接返回实体，被 Jackson 编成了 base64，`<image>` 显示不出来。后台的接口转成了字符串，App 的没转，照着转。这是上游的问题。
- 「我的」页头像读的是 `userInfo.avatar`，后端用户的字段叫 `headImgUrl`，加上它。
- 服务端本身：MySQL 的严格模式和字符集、表名大小写、日志、Redis 的配置键、Druid 的 SQL 防火墙（拦了专题列表的分页统计）这几处，都改在 kxbuild-samples 的 `docker-compose.local.yml` 里。

补丁、本机起服务端用的文件和步骤都在 kxbuild-samples 的 [platform-uni-mall](https://github.com/iosxqpa/kxbuild-samples/tree/master/uni-app/platform-uni-mall)。

## 小结

- uni-app 不用 Mac 的做法：Windows 上的 HBuilderX 加 kxapp 的插件做离线打包，Run on iPhone 一次走完导出、编译、签名、安装。
- 每个项目先把 AppID 换成自己账号下的，AppKey、Bundle ID 对上；仓库里没有图标的，补一套 iOS 图标。
- 改了页面用 Push Pages to iPhone，覆盖安装不会更新页面。
- 商城这类项目要自己起服务端；国内的商城多半只有微信登录，本机要另加一个测试登录。
