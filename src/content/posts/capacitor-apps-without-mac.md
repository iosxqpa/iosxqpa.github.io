---
title: 没有 Mac，在 Linux 上编译 Capacitor 开源 App：编过的项目和怎么编
description: 在 Linux 上用 kxapp 把 Capacitor（含 Ionic）开源 App 编成 iOS App：编过哪些、用的哪个提交和版本，构建网页、cap sync、编译每一步怎么做。
tags:
  - iOS开发
  - 没有Mac
  - Capacitor
  - Ionic
  - kxapp
  - 开源项目
  - Linux
  - Swift Package Manager
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 6
---

从 GitHub 上挑 Capacitor 写的开源 App（含 Ionic：用 Capacitor 套壳的 Ionic 工程在这篇，用 Cordova 的见 [Cordova 那篇](/blog/cordova-apps-without-mac/)），在一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加步骤：编过了哪些，Capacitor 项目不用 Mac 时怎么编。目前只编了一个，以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。更深的功能没有逐个测。

每个项目是怎么编过的、一条命令编译的脚本，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/capacitor) 的 `capacitor/` 目录里。和 Capacitor 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件，工程里声明的能力要去掉，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-capacitor -->

| 项目 | 是什么 | 提交 | Capacitor | Ionic |
|---|---|---|---|---|
| [ionic-team/ionic-conference-app](https://github.com/ionic-team/ionic-conference-app) | [Ionic 官方的会议 App 示例：日程、讲者、地图（Angular）](https://github.com/iosxqpa/kxbuild-samples/tree/master/capacitor/ionic-conference-app) | `61b2531` | 9.2.0 | 9.1.1 |

<!-- /projects:built-capacitor -->

<!-- projects:built-summary-capacitor -->

目前 1 个。

<!-- /projects:built-summary-capacitor -->

ionic-conference-app 的界面是 Ionic + Angular 写的网页，用 Node 26 构建。日程、讲者这些数据是 App 里带的 JSON，不要服务端；登录页是演示用的，填什么用户名都能进。它只有一个 target，没有声明能力，上游的提交一处没改，一次就编过，Release 编译不到 30 秒。

## 怎么编

Capacitor 的 App 是一个网页套在原生壳里，编成 iOS App 分三段：先把网页构建出来；`npx cap sync ios` 把网页和插件同步进 iOS 工程；再像普通的 Xcode 工程一样编。前两段只要 Node，在 Linux 上照常能跑，只有最后一段要 Xcode，换成 kxapp。

每个项目都是这几步：

1. 用项目要的 Node 版本，按锁文件装 JS 依赖（npm 是 `npm ci`）。
2. 构建网页：`npm run build`，输出到 `capacitor.config` 里写的 `webDir`（ionic-conference-app 是 `www/`）。
3. `npx cap sync ios`：把网页复制进 iOS 工程（`ios/App/App/public`），按装了的插件更新 iOS 这边的依赖。
4. `kxapp doctor <工程>`：有 `.xcworkspace` 用它，没有就用 `.xcodeproj`。
5. 去掉工程里声明的能力：`kxbuildfix appcaps rm-cap <工程> --all`（[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是一个改 iOS 工程的小工具）。
6. `kxapp build <工程> -c Release`。

iOS 这边的依赖有两种管法。Capacitor 8 起，新工程用 Swift Package：插件写在 `ios/App/CapApp-SPM/Package.swift` 里，由 `npx cap sync ios` 按装了的插件更新，kxapp 编的时候解析，不用 CocoaPods。老工程用 CocoaPods，iOS 工程里的 Podfile 有依赖时，sync 之后再 `pod install`。ionic-conference-app 是前一种（Capacitor 9.2.0，6 个插件），没有 Podfile。它的 `ios/` 提交在仓库里，也不用 `npx cap add ios`。

也可以在 VS Code 里用 kxapp 的插件编：打开项目的根目录，插件认出 `ios/App/App.xcodeproj`；在终端里构建网页、`npx cap sync ios` 以后点 Build & Run，编 Debug 版、装到手机上并打开。

## 用 Capacitor 自己的命令

装着 kxapp 时，`PATH` 上有它的 `xcodebuild`、`xcrun`，Capacitor 的命令行调的就是它们。试了两条，编译都过了，但走不到最后：

- `npx cap run ios --target <手机的 UDID>`：sync、编译（Debug）都过了，装到手机那一步失败：

  ```
  ERR_UNKNOWN: Unable to retrieve simulator list: xcrun: error: unable to find utility "simctl", not a developer tool or in PATH
  ```

  `npx cap run ios --list` 能列出连着的手机。

- `npx cap build ios`：打 archive 过了，导出 ipa 时要上架用（App Store）的描述文件，手上只有开发用的：

  ```
  exportArchive no iOS App Store provisioning profile for io.ionic.conference.angular with its certificate found
  ```

所以编和装还是用上面的 `kxapp build`，或者 VS Code 插件的 Build & Run。

## 小结

- Capacitor 项目的步骤是固定的：装 JS 依赖、构建网页、`npx cap sync ios`、`kxapp doctor`、编译。前三步只要 Node。
- Capacitor 8 起的新工程用 Swift Package，不用 CocoaPods，kxapp 编的时候解析。
- Capacitor 自己的 `cap run ios`、`cap build ios` 走不到底，编、装用 `kxapp build`。

想自己试的话，在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 的根目录：

```bash
node build.mjs ionic-conference-app --install
```
