---
title: 没有 Mac，在 Linux 上编译 Cordova 开源 App：编过的项目和遇到的问题
description: 在 Linux 上用 kxapp 把 Cordova 开源 App 编成 iOS App：编过哪些、用的哪个提交和版本，platform add、prepare、编译的步骤，遇到的问题怎么改。
tags:
  - iOS开发
  - 没有Mac
  - Cordova
  - kxapp
  - 开源项目
  - Linux
  - CocoaPods
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 7
---

从 GitHub 上挑 Cordova 写的开源 App（含 Ionic 的 Cordova 工程；用 Capacitor 的见 [Capacitor 那篇](/blog/capacitor-apps-without-mac/)），在一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加问题：编过了哪些，Cordova 项目不用 Mac 时怎么编，遇到了哪些问题、怎么改。目前只编了一个，以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。更深的功能没有逐个测。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/cordova) 的 `cordova/` 目录里。和 Cordova 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里，这里用到时链过去。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件，工程里声明的能力要去掉，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-cordova -->

| 项目 | 是什么 | 提交 | cordova-ios | cordova |
|---|---|---|---|---|
| [BelinChung/HiApp](https://github.com/BelinChung/HiApp) | [一个演示用的社交 App（Framework7 + Vue）](https://github.com/iosxqpa/kxbuild-samples/tree/master/cordova/HiApp) | `f7c2013` | 5.0.1 | 9.0.0 |

<!-- /projects:built-cordova -->

<!-- projects:built-summary-cordova -->

目前 1 个。

<!-- /projects:built-summary-cordova -->

HiApp 有时间线、看大图、写帖子、联系人和聊天，设置里能切中英文，界面是 Framework7 4 + Vue 2 写的网页。上游 2019-09-27 以后就没再提交过，这里照它当年写的版本原样编，一个不升级：cordova-ios 5.0.1（`package.json` 锁着）、cordova 9.0.0（README 要求 `^9.0.0`）、Node 12.22.12。

cordova-ios 5 用的还是 UIWebView（cordova-ios 6.0.0 把 WKWebView 收了进来，删掉了 UIWebView 的代码），在 iOS 16.7 上照样能跑。工程写的最低 iOS 是 10.0，kxapp 按 SDK 支持的最低版本 15.0 编。

另有两样 kxapp 不支持、也不打算支持，要在工程里改：cordova-ios 5 默认用的那套启动图（`LaunchImage`，改用 launch storyboard），和 Xcode 5 以前格式的 `MainViewController.xib`（换成内容一样的新格式），做法写在 [HiApp](https://github.com/iosxqpa/kxbuild-samples/tree/master/cordova/HiApp) 的 README 里。

## 怎么编

Cordova 的 App 是一个网页套在原生壳里，iOS 工程一般不进仓库：先把网页构建到 `www/`，`cordova platform add ios` 生成 `platforms/ios`（一个普通的 Xcode 工程），`cordova prepare ios` 把 `www/` 和插件放进去，最后 `cordova build ios` 调 Xcode 编。前几步只要 Node，在 Linux 上照常能跑；最后一步不用 `cordova build ios`，编译、出 ipa 换成 kxapp。

每个项目都是这几步：

1. 用项目要的 Node 版本，按锁文件装 JS 依赖（npm 是 `npm ci`）。
2. 构建网页：`npm run build`，输出到 `www/`。
3. `cordova platform add ios@<版本>`，版本照 `package.json` 里写的 cordova-ios：生成 `platforms/ios`，`config.xml`、`package.json` 里记着的插件跟着装进工程（HiApp 是 7 个）。
4. `cordova prepare ios`：把 `www/` 复制进 `platforms/ios/www`，按 `config.xml` 写 Info.plist、图标、启动图。
5. `platforms/ios/Podfile` 里有 `pod` 才 `pod install`，见[下面](#空的-podfile-不要-pod-install)。
6. `kxapp doctor platforms/ios/<App>.xcworkspace`。
7. 去掉工程里声明的能力：`kxbuildfix appcaps rm-cap <工程> --all`（[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是一个改 iOS 工程的小工具）。
8. `kxapp build platforms/ios/<App>.xcworkspace -c Release`。

cordova 命令行也要用项目当年的版本，在项目要的 Node 下运行。不用全局装，用 `npx -p cordova@9.0.0 cordova platform add ios@5.0.1` 这样临时取就行。

> [!TIP]
> 在终端里常敲 cordova 的话，全局装进项目用的那个 Node 更快（`npm i -g cordova@9.0.0`）：在 npm 6 上，`npx cordova@9.0.0` 每次都要重装 440 个包，要 48 秒。

也可以在 VS Code 里用 kxapp 的插件编（Build & Run，Debug 版）。要先 `cordova platform add ios`，插件才认得出 `platforms/ios` 里的 `HiApp.xcworkspace`；`platforms/ios` 还没生成时，它列出来的是 Cordova 插件自带的测试工程（`CDVCameraTest.xcworkspace`）。

## 遇到的问题

### 空的 Podfile 不要 pod install

```
The sandbox is not in sync with the Podfile.lock
```

cordova-ios 5 在 `platforms/ios` 里总会放一个 Podfile。插件都不带 CocoaPods 依赖时（HiApp 的 7 个插件就是），这个 Podfile 是空的，`pods-release.xcconfig` 也是空的，Cordova 自己这时不跑 `pod install`。见到 Podfile 就 `pod install` 的话，工程里会多出检查 `Podfile.lock` 的脚本阶段，可 `PODS_ROOT` 是空的，编译时就报上面这一行。

改法：Podfile 里有 `pod` 才 `pod install`。已经装过的，删掉 `platforms/ios`，重新 `cordova platform add`。

报错和[报错合集里 CocoaPods 那一条](/blog/ios-build-without-mac-errors/#cocoapods)一样，原因却相反：那边是该 `pod install` 的没装，这边是不该装的装了。

遇到的项目：[HiApp](https://github.com/iosxqpa/kxbuild-samples/tree/master/cordova/HiApp)。

### 首页一直转圈：数据和图片要从网上取

HiApp 没有自己的服务端。数据是作者另一个仓库 [BelinChung/api-mock](https://github.com/BelinChung/api-mock)（MIT）里的 JSON，App 打开后从 raw.githubusercontent.com 现取；头像、帖子配图从 loremflickr.com 取。编的时候 raw.githubusercontent.com 时好时坏，loremflickr.com 返回 401，装上以后首页一直转圈，图片是空的。这和有没有 Mac 无关。

改法是把它们打包进 App，不再联网取：

- 按 api-mock 的提交 `2ebd9e9` 取下 JSON，放进 `src/mock/`，给 axios 换一个直接从这些 JSON 返回的 adapter。webpack 把 JSON 打进网页代码，不发请求。
- 头像、帖子配图换成 [Framework7 的占位图](https://cdn.framework7.io/placeholder/)（帖子配图同尺寸、同编号），下载一次，和 api-mock 里作者自己的头像一起放进 `public/mock/`，Vue CLI 原样放进 `www/`。

先试过把 JSON 放进 `www/`，让 App 用 `file://` 读，页面照样转圈：axios 0.19 读 `file://` 时状态码是 0，不在 200–299 里，不算成功。

遇到的项目：[HiApp](https://github.com/iosxqpa/kxbuild-samples/tree/master/cordova/HiApp)。

## 小结

- Cordova 项目的步骤是固定的：装 JS 依赖、构建网页、`cordova platform add ios`、`cordova prepare ios`、`kxapp doctor`、编译。到 prepare 为止只要 Node。
- 老项目照它当年的版本编（cordova、cordova-ios、Node 都用当年的），不升级，cordova-ios 5 的 UIWebView 在 iOS 16 上还能跑。
- cordova-ios 5 放的 Podfile 是空的时候，不要 `pod install`。
- 数据、图片要从网上取的演示 App，把它们打包进去，装上就能看。

想自己试的话，在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 的根目录：

```bash
node build.mjs HiApp --install
```
