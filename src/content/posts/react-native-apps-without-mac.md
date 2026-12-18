---
title: 没有 Mac，在 Linux 上编译 React Native 开源 App：编过的项目和遇到的报错
description: 在 Linux 上用 kxbuild 把 React Native、Expo 开源 App 编成 iOS App：编过哪些、用的哪个提交和版本，遇到的报错怎么改。
tags:
  - iOS开发
  - 没有Mac
  - React Native
  - Expo
  - kxbuild
  - 开源项目
  - Linux
  - CocoaPods
publishedAt: 2026-12-08
series: 没有 Mac 编译开源项目
seriesOrder: 3
updatedAt: 2026-12-18
---

从 GitHub 上挑 React Native 写的开源 App（有几个用了 Expo），在一台 Ubuntu 上用 kxbuild（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加问题：编过了哪些，遇到了哪些报错、怎么改。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。更深的功能（登录、播放在线音乐等）没有逐个测。有一个项目编成了、装上了，但一打开就报错，单独写在[后面](#编过但打不开的)。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 的 `react-native/` 目录里。和 React Native 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里，这里用到时链过去。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件，所以工程里声明的能力都去掉了，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。
- 「编了几次」是 `kxbuild build` 一共跑了几次才成功，1 就是一次过。下面只写有代表性的报错，每个项目做过的全部步骤写在 kxbuild-samples 里它自己的目录。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-react-native -->

| 项目 | 是什么 | 提交 | React Native | Expo |
|---|---|---|---|---|
| [czy0729/Bangumi](https://github.com/czy0729/Bangumi) | [番组计划客户端](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/Bangumi) | `3f4ab4a` | 0.88.1 | 58.0.23 |
| [maotoumao/MusicFree](https://github.com/maotoumao/MusicFree) | [插件化音乐播放器](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/MusicFree) | `edc7835` | 0.88.1 | 58.1.0 |
| [codedogQBY/ReadAny/packages/app-expo](https://github.com/codedogQBY/ReadAny) | [电子书阅读器](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny) | `0ae7b6b` | 0.81.5 | 54.0.33 |
| [tiajinsha/JKVideo](https://github.com/tiajinsha/JKVideo) | [B 站第三方客户端](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo) | `v1.0.19` | 0.83.2 | 55.0.5 |
| [mapxn/lx-music-mobile](https://github.com/mapxn/lx-music-mobile) | [洛雪音乐（社区的 iOS 移植）](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/lx-music-mobile-ios) | `a76b406` | 0.73.11 |  |
| [tamagui/tamagui/code/kitchen-sink](https://github.com/tamagui/tamagui) | [跨端样式和组件库 Tamagui 的组件大全（完整版，带导航和测试用例）](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/tamagui-kitchen-sink) | `1d5e750` | 0.88.0 | 58.0.14 |
| [callstack/react-native-paper/example](https://github.com/callstack/react-native-paper) | [Material Design 组件库 React Native Paper 的示例 App](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/react-native-paper-example) | `0fffd28` | 0.88.1 | 58.0.23 |
| [heroui-inc/heroui-native/example](https://github.com/heroui-inc/heroui-native) | [HeroUI（原 NextUI）的 React Native 组件库 HeroUI Native 的示例 App](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/heroui-native-example) | `13a4530` | 0.88.0 | 58.0.14 |
| [lyswhut/lx-music-mobile](https://github.com/lyswhut/lx-music-mobile) | [洛雪音乐](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/lx-music-mobile)（编过但打不开） | `v1.9.4` | 0.73.11 |  |

<!-- /projects:built-react-native -->

<!-- projects:built-summary-react-native -->

目前 8 个编过，另有 1 个编过但打不开。

<!-- /projects:built-summary-react-native -->

步骤每个项目都一样：用项目要的 Node 版本按锁文件装 JS 依赖，`kxbuild doctor <工程>`，`cd ios && pod install`，`kxbuild build ios/<工程>.xcworkspace -c Release`。Bangumi、MusicFree、lx-music-mobile 的 `ios/` 提交在仓库里；ReadAny、JKVideo 是没有 `ios/` 的 Expo 工程，`kxbuild doctor` 会替你跑 `expo prebuild` 生成。

依赖里的原生代码（`node_modules` 里各个包的 `ios/`）由 `pod install` 接进工程。要改这些代码时，改的是 `node_modules`，重新装依赖就没了，要做成补丁、每次装完再打一遍。

## 不用 Mac 才会遇到的

<!-- projects:issues-mac-only -->

### CMake 没有 Xcode 生成器

```
CMake Error: Could not create named generator Xcode
```

后面跟着 `error: PhaseScriptExecution failed (in target 'ReactNativeStaticServer' from project 'Pods')`。ReadAny、JKVideo 都遇到。

它们都用了 `@dr.pogodin/react-native-static-server`，在 App 里开一个本地 HTTP 服务（ReadAny 用它给阅读器页面供文件）。这个依赖的 Pod 里有一个脚本阶段，编译时用 CMake 现编 lighttpd 和 PCRE2，写死了 `-GXcode`：让 CMake 生成 Xcode 工程，再用 Xcode 编。Linux 上的 CMake 没有 Xcode 生成器（`cmake --help` 列出的生成器里没有它），第一步就停了。

这是[构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)的一种。改法是在 Linux 上换一条路，Mac 上不变：

- 编译时按这次编译的 SDK、最低系统版本和 clang 写一份 CMake 工具链文件（`CMAKE_SYSTEM_NAME iOS`、`CMAKE_OSX_SYSROOT`、`CMAKE_OSX_ARCHITECTURES arm64`……），用 Ninja 生成、编译；
- PCRE2 是这个依赖顶层的 `CMakeLists.txt` 里另起的一个 CMake 构建，也写死了 `-GXcode`，同样换成 Ninja；
- lighttpd 编译时要先在本机编一个代码生成工具 lemon 并运行它，原来的脚本去找 macOS 的 SDK，Linux 上不找。

改的是 `node_modules` 里的三个文件，补丁在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny) 里，两个项目用的是同一份（版本 0.26.2 和 0.26.0）。Linux 上要装 `cmake` 和 `ninja-build`。

遇到的项目：[ReadAny](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny)、[JKVideo](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo)。

### 装依赖时去下 GPU 版

```
node_modules/onnxruntime-node postinstall: Error: Failed to download the binaries: 404 Not Found.
```

ReadAny 是一个 pnpm 的 monorepo，桌面端的 `onnxruntime-node` 也会一起装。它的安装脚本在 Linux 上找不到 `nvcc` 时，就当成有 CUDA 12，去下 GPU 版的二进制文件，那个地址 404，`pnpm install` 整个失败。在 Mac 上它不会去下 GPU 版。

报错下面提示了开关，装依赖时加上这个环境变量：

```bash
npm_config_onnxruntime_node_install_cuda=skip pnpm install --frozen-lockfile
```

手机上用不到 `onnxruntime-node`，跳过不影响 iOS 版。

遇到的项目：[ReadAny](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny)。

### Sentry 上传 source map 的脚本

JKVideo 带 Sentry，打包 JS 那一步被 Sentry 的脚本包了一层：打包完用 `sentry-cli react-native xcode` 把 source map 传到 Sentry。编译时先报：

```
[[: not found
```

工程里用 `/bin/sh` 运行这个脚本，而脚本是写给 bash 的，见[Ubuntu 上的 sh 不是 bash](/blog/ios-build-without-mac-errors/#ubuntu-上的-sh-不是-bash)。接着：

```
error: sentry-cli - error: unrecognized subcommand 'xcode'
```

Linux 版的 `sentry-cli` 没有 `xcode` 这个子命令（2.58.4 的 `sentry-cli react-native --help` 只列出 `gradle`）。何况编的人也没有作者 Sentry 的组织、项目和 token，本来就传不上去。用 Sentry 自己的开关关掉上传，写进 `ios/.xcode.env.local`（本机的编译设置，不进 git）：

```bash
export SENTRY_DISABLE_AUTO_UPLOAD=true
```

再把工程里运行 Sentry 两个脚本的 `/bin/sh` 改成 `/bin/bash`。编译日志里会出现 `SENTRY_DISABLE_AUTO_UPLOAD=true, skipping ...`。

遇到的项目：[JKVideo](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo)。

<!-- /projects:issues-mac-only -->

## 用 Mac 也一样会遇到的

<!-- projects:issues-also-on-mac -->

### 依赖里的原生代码编不过

```
node_modules/expo-av/ios/EXAV/EXAV.h:10:9: error: 'ExpoModulesCore/EXEventEmitter.h' file not found
```

JKVideo 用的是 Expo 55，`package.json` 里还留着 Expo 54 那一代的 `expo-av` 16.0.8。Expo 55 的 `expo-modules-core` 里已经没有 `EXEventEmitter.h`，换谁来编都一样。JS 代码里没有用到 `expo-av`，所以让 iOS 不自动链接它：

```json
"expo": {
  "autolinking": {
    "ios": {
      "exclude": ["expo-av"]
    }
  }
}
```

加在 `package.json` 里，再 `pod install`。

```
node_modules/expo-router/ios/LinkPreview/LinkPreviewNativeActionView.swift:141:20: error: 'subtitle' is only available in iOS 16.0 or newer
```

还是 JKVideo。这次用的是 iOS 27.1 的 SDK，Swift 认为 `UIAction.subtitle` 要 iOS 16，而 `expo-router` 要求的最低版本是 15.1；SDK 里 Objective-C 的头文件写的却是 15.0，为什么 Swift 这边是 16 没有查清，Mac 上用同一版 SDK 会不会报也没有验证。改法是给这一行加上版本判断，iOS 15 上不显示菜单项的副标题：

```swift
if #available(iOS 16.0, *), let subtitle = subtitle {
  baseUiAction.subtitle = subtitle
}
```

这两个改的都是依赖，第一个改 `package.json`，第二个改 `node_modules`，后者要做成补丁每次装完依赖再打。

遇到的项目：[JKVideo](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo)。

### 下载地址失效

```
[!] Error installing onnxruntime-c
curl: (60) SSL: no alternative certificate subject name matches target host name 'download.onnxruntime.ai'
```

`pod install` 时 ReadAny 遇到。它用 `onnxruntime-react-native` 在手机上跑模型，依赖的 Pod `onnxruntime-c` 只能从 `download.onnxruntime.ai` 下载。这个地址返回的证书对不上，忽略证书去取也是 404，2026-12-07、12-08 都是这样；没有在别的网络上试过，看起来是上游的下载地址失效了，和有没有 Mac 无关。

微软在 NuGet 上发的 `Microsoft.ML.OnnxRuntime` 包里也带着 iOS 的库（`runtimes/ios/native/onnxruntime.xcframework.zip`）。取出来按 CocoaPods 上 `onnxruntime-c` 那份 podspec 要的样子（`onnxruntime.xcframework`、`Headers/`、`LICENSE`）打成 zip，写一份只把下载地址换成本地 zip 的 podspec，在 `ios/Podfile` 里指定用它：

```ruby
pod 'onnxruntime-c', :podspec => '/path/to/onnxruntime-c.podspec.json'
```

版本取 1.24.3，和 JS 包 `onnxruntime-react-native` 一致；不指定的话 CocoaPods 会取最新的 1.30.0。这几步在 kxbuild-samples 的 ReadAny 目录里写成了脚本。

遇到的项目：[animeko](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/animeko)、[ReadAny](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny)。

<!-- /projects:issues-also-on-mac -->

## 和 React Native 无关的

下面这些在 React Native 项目里遇到，但原因和 React Native 无关，写在[另一篇](/blog/ios-build-without-mac-errors/)里：

- [Ubuntu 上的 sh 不是 bash](/blog/ios-build-without-mac-errors/#ubuntu-上的-sh-不是-bash)：JKVideo 的 Sentry 脚本。
- [构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)：ReadAny、JKVideo 的 `react-native-static-server`。
- [源码不全](/blog/ios-build-without-mac-errors/#源码不全)：MusicFree 读写音频标签的 TagLib 是子模块，它里面还有一层子模块，要 `git submodule update --init --recursive`。只取第一层时报 `tstring.cpp:31:10: error: 'utf8.h' file not found with <angled> include; use "quotes" instead`。
- [日志里找真正的报错](/blog/ios-build-without-mac-errors/#日志里找真正的报错)：React Native 的日志很长（几万行），搜 `error:`。

## 编过但打不开的

[lyswhut/lx-music-mobile](https://github.com/lyswhut/lx-music-mobile)（洛雪音乐的手机版）编成了，也装上了，一打开就弹出 App 自己的错误框，点关闭后没有界面：

```
Fatal: Error The package 'react-native-file-system' doesn't seem to be linked.
```

它依赖作者自己写的两个包 `react-native-file-system`、`react-native-local-media-metadata`，这两个包只有 Android 的原生代码，没有 `ios/` 目录，翻两个仓库的历史，也从来没有过。podspec 里写的源文件是 `ios/**/*.{h,m,mm}`，一个也匹配不到，于是这两个 Pod 编出来是空的，编译时不报任何错，到运行时 JS 找不到原生模块才报。

上游 README 写着「目前没有计划支持 iOS」，仓库里的 `ios/` 还是 React Native 模板原样的工程（Bundle ID 都是模板的 `org.reactjs.native.example.*`）。要在 iOS 上用，得给这两个包写 iOS 的实现（读写文件、读本地音频的标签和封面），不是改配置能解决的，所以停在这里。

社区有人把这些补上了：[mapxn/lx-music-mobile](https://github.com/mapxn/lx-music-mobile) 的 `ios-adaptation` 分支给只有 Android 的原生模块都写了 iOS 版，用 GitHub Actions 的 Mac 机器编。不用 Mac 也编得出来，装上能打开（上面表里的「洛雪音乐（社区的 iOS 移植）」），要改两处：`pod install` 时编自带 libFLAC 的脚本按 Mac 写（见[构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)）；均衡器的 Swift 代码按旧的 SDK 写，新 SDK 里 `MTAudioProcessingTapCreate` 的出参类型变了，编不过。改法在 [kxbuild-samples 的 lx-music-mobile-ios](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/lx-music-mobile-ios)。

编译本身改了一处：用 Podfile 自带的开关 `NO_FLIPPER=1 pod install` 去掉 Flipper（Debug 时用的调试工具），不去掉的话 Release 也会编它，报 `'openssl/pem.h' file not found`。

挑 React Native 项目时先看两样：README 有没有说支持 iOS，`ios/` 是不是一直有人改（MusicFree 的 README 也没提 iOS，但 `ios/` 跟着 Expo 的版本在改，编出来能用）。

## 小结

- React Native 项目的步骤是固定的：装 JS 依赖、`kxbuild doctor`、`pod install`、编译。没有 `ios/` 的 Expo 工程，doctor 会跑 prebuild 生成。
- 用项目自己写的 Node 版本和包管理器，按锁文件装，能少很多意外。
- 最麻烦的是依赖在编译时自己编一段 C/C++ 的（`react-native-static-server`），和 Flutter 那篇里的 RustDesk 是同一类问题，要换成交叉编译的工具链。
- 要改依赖里的代码时，改的是 `node_modules`，要做成补丁，每次装完依赖再打。
- 能编过不等于能用：依赖只写了 Android 的原生代码，编译不会报错，打开才发现。

想自己试的话，从 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 挑一个：

```bash
./build.sh MusicFree --install
```
