---
title: 没有 Mac，在 Linux 上编 24 个 Flutter 开源 App：遇到的每一种报错
description: 把 24 个 Flutter 开源项目在 Linux 上编译成 iOS App 装进 iPhone，一共编了 46 次。哪些报错是不用 Mac 才会遇到的，哪些用 Mac 也一样，各自怎么改，还有 4 个没编成的卡在哪。
tags:
  - iOS开发
  - 没有Mac
  - Flutter
  - kxbuild
  - 开源项目
  - Linux
  - Swift Package Manager
  - CocoaPods
  - Rust
publishedAt: 2026-12-02
draft: true
series: 没有 Mac 编译 Flutter 开源项目
seriesOrder: 2
---

从 GitHub 上挑了 24 个 Flutter 写的开源 App，在一台 Ubuntu 上用 [kxbuild](https://www.kxbuild.net) 编译成 iOS App，装到 iPhone X 上，正好排满一屏主屏幕。里面有俄罗斯方块这样的小项目，也有 LocalSend、AppFlowy、RustDesk 这样的大项目。

结果先说：24 个都编过了，装上能打开。13 个一次就过，11 个改了才过，一共编了 46 次。另外试过 4 个没编成。

这篇按问题的种类写，不按项目流水账。报错都照抄原文，方便搜到。每个项目的补丁和一条命令编译的脚本在 [flutter-ios-without-mac](https://github.com/iosxqpa/flutter-ios-without-mac)，项目的清单在[另一篇](/blog/flutter-apps-built-without-mac/)。

> [!NOTE]
> 「编过」指编译成功、装到手机上、能打开、点几下不闪退。登录、传文件、远程连接这些没有逐个测。签名用的是不带任何能力的通配符描述文件，所以工程里声明的能力都去掉了。

问题分成两类。一类是不用 Mac 才会遇到的，这些项目的作者都在 Mac 上开发，没有踩过。另一类和 Mac 无关：项目很久没更新，跟不上新版的 Flutter，换谁来编都一样。

## 一、不用 Mac 才会遇到的

### 插件没有接进 iOS 工程

```
error: module 'audioplayers_darwin' not found
```

引号里是某个插件的名字。24 个里 16 个遇到，是最常见的一个。

新版 Flutter 把插件的 iOS 代码打成一个 Swift 包，放在 `ios/Flutter/ephemeral/Packages/FlutterGeneratedPluginSwiftPackage`，iOS 工程要引用这个包才找得到插件。在 Mac 上，第一次 `flutter build ios` 会自动把这个引用加进工程；很多作者没有把这次改动提交上来。Linux 上没有 `flutter build ios` 这一步，包生成了，工程却没引用。

要改两处：工程引用这个包；工程的 scheme 在编译前先准备好 Flutter 框架（不加的话接着报 `unable to resolve module dependency: 'Flutter'`）。这两处做成了一条命令：

```bash
kxbuild doctor <工程>
kxbuildfix flutter spm-link <工程>
```

[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是为这批项目写的一个小工具，下面还会用到它的几个命令。

24 个里有 6 个的作者已经把这次改动提交了，不用做；2 个没有带原生代码的插件，也不用做。

### Flutter 3.50 的插件包是空的

```
error: module 'sentry_flutter' not found
```

报错和上一个一样，但接上包也没用。Saber、Butterfly 遇到，它们要求 Flutter 3.50。

kxbuild 会改 Flutter 工具的几处代码，让它在没有 Xcode 的电脑上也生成插件包。3.50.0 和 3.50.1 上有一处没改成功，因为那段代码换了写法；`kxbuild doctor` 没有提示，加 `-v` 看到的还是 `already patched xcode_project.dart`。结果是包生成了，里面没有插件。

```bash
kxbuildfix flutter spm-enable <Flutter SDK 目录>
```

改的是 Flutter SDK 里的一处判断，每个 Flutter 版本做一次，然后重新 doctor。3.47 没有这个问题。

### 用 sh 跑了 bash 的脚本

```
cargokit/build_pod.sh: 40: Syntax error: "(" unexpected
```

LocalSend、kelivo、NipaPlay、AppFlowy 都遇到。带 Rust 的 Flutter 插件多半用 cargokit 编译，它是这样调用脚本的：

```
sh "$PODS_TARGET_SRCROOT/../cargokit/build_pod.sh" ...
```

脚本的第 40 行是一个数组，这是 bash 才有的写法。Mac 上的 `sh` 就是 bash，所以没人发现；Ubuntu 上的 `sh` 是 dash，不认。把 `sh` 改成 `bash` 就过了：

```bash
kxbuildfix flutter sh-to-bash <工程>
cd ios && pod install
```

NipaPlay 还多一处同样的问题：`pod install` 时用 `make` 下载播放内核，`make` 默认也用 `sh`，报 `/bin/sh: 1: Syntax error: redirection unexpected`。用 `MAKEFLAGS=SHELL=/bin/bash pod install`。

### 目录名的大小写

```
The file ".../ios/shareExtension/shareExtension.entitlements" could not be opened: ... no such file or directory
```

anx-reader 的工程里写的目录是小写的 `shareExtension`，仓库里的目录是大写的 `ShareExtension`。Mac 的文件系统默认不分大小写，Linux 分。建一个链接：

```bash
ln -s ShareExtension ios/shareExtension
```

RustDesk 也有一处：`'fmdb/FMDB.h' file not found`，框架叫 `FMDB`，头文件里写的是小写的 `fmdb`。

### 脚本默认「在 Mac 上给 iPhone 编」

这一类在带 Rust、带 C/C++ 的大项目里最集中。它们的构建脚本没有考虑过在别的系统上给 iPhone 编，于是从各个方向出错。

| 报错 | 哪个项目 | 原因 | 怎么改 |
|---|---|---|---|
| `c++: error: unrecognized command-line option '-arch'` | NipaPlay | 脚本直接用系统的 `c++`。Mac 上它是苹果的 clang，认 `-arch arm64`；Linux 上是 gcc | 没解决 |
| `<instantiation>:9:25: error: unexpected token in '.section' directive` | RustDesk（ffmpeg） | ffmpeg 的配置脚本没被告知目标系统，按编译用的电脑当成了 Linux | 配置加 `--target-os=darwin` |
| `Could not find openssl via pkg-config` | RustDesk | 有一部分代码要先给编译用的电脑编一份。Mac 上用系统自带的加密库，Linux 上要 OpenSSL 的开发文件 | 把 `libssl-dev` 的包下载解开，用环境变量指过去 |
| `build.rs:156:83: ... Os { code: 2, kind: NotFound }` | RustDesk（libsodium） | 它调 `xcode-select -p` 找 SDK | 放一个同名的小脚本，输出 kxbuild 的目录 |
| `linux.cpp:10:10: fatal error: 'sys/prctl.h' file not found` | RustDesk（hwcodec） | 构建脚本判断「是不是 Linux」时，判断的是编译用的电脑，于是给 iPhone 编时带上了 Linux 的源文件 | 改成判断目标系统 |
| `cargo lipo` 用不了 | AppFlowy | 官方用它一次编出几个架构，要 Mac | 直接 `cargo build --target aarch64-apple-ios`，只编真机这一个架构 |

Rust 里夹带的 C 代码（rocksdb、sqlite、zstd 这些）反而不难：设几个环境变量，让它找到 kxbuild 带的 clang 和 iPhone 的 SDK 就行。AppFlowy 的 Rust 核心一轮就编过了，12 分 46 秒。

RustDesk 依赖的 6 个 C/C++ 库（aom、libjpeg-turbo、opus、libvpx、libyuv、ffmpeg）是照官方用 vcpkg 编的，另外写了一份面向 iPhone 的工具链文件，再给 clang 包了一层，让只会写 `-arch arm64` 的脚本也能用。

### 能力要去掉

```
Provisioning profile "dev" doesn't include the App Groups capability.
```

这个严格说不是没有 Mac 的问题，是签名用的描述文件的问题：通配符描述文件不带任何能力，工程里声明了推送、App Group 之类就签不上。用别人的工程、自己的账号签，在 Mac 上也一样。

```bash
kxbuildfix appcaps rm-cap <工程> --all
```

去掉之后 App 还能不能用，看作者怎么写。LocalSend 声明了三项，全去掉之后实测：

| 去掉的能力 | 它管什么 | 结果 |
|---|---|---|
| 组播 | 自动发现附近设备 | 照样能发现电脑上的 LocalSend、能发文字。源码里另有一条不靠组播的路：1 秒内没发现设备，就按 IP 逐个探测 |
| 推送 | 声明了，代码里没找到在用 | 没影响 |
| App Group | 分享扩展把文件交给主 App | 从相册「分享到 LocalSend」不能用了 |

## 二、用 Mac 也一样会遇到的

这批项目里，报错次数最多的其实是这一类：项目几个月到一年没更新，依赖跟不上新版的 Flutter。这次能用来编译的 Flutter 是 3.47 和 3.50（Flutter 要先被 kxbuild 改过才能用，试过的旧版本 3.19 它不支持），所以没有退回项目当初用的旧版本，而是往前改。

### 依赖解不出来

```
Because pokedex depends on both hive_generator ^2.0.1 and source_gen 2.0.0, version solving failed.
```

这是 `flutter pub get` 的报错，出现在 `kxbuild doctor` 的输出里。注意 doctor 这时的退出码还是 0，不看输出会以为没事，到编译时才报 `could not find included file 'Generated.xcconfig'`。

改法看是哪个依赖卡住：

- 只在生成代码时用的开发依赖（`build_runner`、`hive_generator`、`freezed` 这些），如果生成好的代码已经在仓库里，直接从 `pubspec.yaml` 去掉。flutter_pokedex 去掉了 7 个。
- 写死了版本的，放开或者升上去。AppFlowy 的 `flutter pub get` 跑了 8 次才解出来：升 `leak_tracker`、`intl`，删掉三处写死的 `analyzer: 6.11.0`，删掉只在测试时用的 `bloc_test`。
- 项目要求的 Flutter 比手上的新，就换新的。flutter/samples 要 Dart 3.14，报 `The current Dart SDK version is 3.13.2`，换成 Flutter 3.50。

### 依赖里的代码编不过

```
font_awesome_flutter-10.12.0/lib/src/icon_data.dart:6:30: Error: The class 'IconData' can't be extended outside of its library because it's a final class.
```

```
extended_text_field-16.0.1/.../editable_text.dart:4894:31: Error: Type 'ExtendSelectionByPageIntent' not found.
```

报错的文件在 `~/.pub-cache` 里，不是项目自己的代码：旧版的依赖用了新 Flutter 里已经改掉的东西。升这个依赖：

```bash
flutter pub upgrade --major-versions font_awesome_flutter
```

升完经常带出下一个报错，因为依赖的大版本变了，项目里用它的地方也要跟着改。Best-Flutter-UI-Templates 升完图标库后，三处 `Icon(FontAwesomeIcons.xxx)` 要换成 `FaIcon(...)`。

实在升不上去的（更高的版本被别的依赖卡住），就在缓存里给那个类补上新 Flutter 要求的成员。AppFlowy 有两处是这么过的。

### Flutter 里改了名的类

```
lib/presenter/themes/themes.dart:57:22: Error: The argument type 'TabBarTheme' can't be assigned to the parameter type 'TabBarThemeData?'.
```

新 Flutter 把一批主题类拆成了组件和数据两个，名字后面多了 `Data`：`TabBarTheme` → `TabBarThemeData`，`DialogTheme`、`CardTheme`、`InputDecorationTheme`、`BottomAppBarTheme` 同理。照报错的位置改名。

### 生成的代码不在仓库里

```
lib/models/sync_state_model.dart:4:6: Error: Error when reading 'lib/models/sync_state_model.freezed.dart': No such file or directory
```

README 里一般写了要自己生成：

```bash
dart run build_runner build --delete-conflicting-outputs
```

AppFlowy 在这里多绕了一圈。用 Flutter 3.47 生成时报 `Exception: Missing implementation of visitDotShorthandPropertyAccess`：项目用的代码生成器读不了新版的 Dart。办法是另装一个 Flutter 3.27.4，只用它在一份没改过的源码里生成代码，再把生成的 153 个文件拷回来。3.27.4 不参与编译，所以不需要 kxbuild 支持它。

### 其他

- `The sandbox is not in sync with the Podfile.lock`：工程里留着 CocoaPods 的检查步骤，`cd ios && pod install`。
- `pod install` 报 `required a higher minimum deployment target`：`ios/Podfile` 开头的 `# platform :ios, '12.0'` 去掉 `#`，版本改成 Flutter 现在要求的 15.0。
- `Error when reading 'lib/common/config/ignoreConfig.dart'`：gsy_github_app_flutter 放登录参数的文件，不进仓库，照它的 README 建一个。
- 依赖在 git 子模块里：`git submodule update --init`。
- 日志最后一行常常只是 `PhaseScriptExecution failed`，真正的原因在前面，搜 `Error:`。

## 三、两个大的：AppFlowy 和 RustDesk

这两个都是 Rust 写核心、Flutter 写界面。编译本身各只有 3 次，前面的准备长得多。

AppFlowy 走了四步：单独编 Rust 核心（12 分 46 秒）；把依赖解出来（8 次）；另装一个旧版 Flutter 生成代码；编译（3 次，中间升了 4 个依赖，给 2 个依赖各补一个成员）。整个过程里不用 Mac 才有的只有第一步，其余都是老项目跟不上新 Flutter。

RustDesk 反过来，不用 Mac 才有的问题最集中：6 个 C/C++ 库、Rust 库的 4 处、头文件的大小写。Dart 和 Rust 之间的桥接代码没有自己生成，用的是官方 CI 的产物。官方的 iOS 版用的是 Flutter 3.24.5，好在仓库里有一份给 3.44 准备的补丁脚本，在 3.47 上够用。

两个装上后都能打开、界面能点。AppFlowy 没有试登录，RustDesk 没有试远程连接。

## 四、没编成的四个

| 项目 | 卡在哪 |
|---|---|
| harmonoid | 10 个 git 子模块里 9 个要登录才能拉，公开的源码不全 |
| wechat_flutter | 8 个月没更新，升了 5 个依赖还有报错，第 4 次后放弃 |
| NipaPlay-Reload | 第 8 次时 Rust 和 26 个原生插件都编过了，卡在工程里用 CMake 编 C++ 的一步 |
| kelivo | Flutter 部分编完了，卡在工程里用 meson 把 iSH（一个 Linux 模拟器）编成 iPhone 的库的一步 |

前两个和有没有 Mac 无关。后两个是上面说的「脚本默认在 Mac 上编」：工程里自带一段 C/C++ 的编译。RustDesk 那套办法应该也能用在它们身上，没有回头去试，所以只能说这次没编成。

## 最后

把 24 个项目遇到的问题数一遍，大致是这样：

- 只有「插件没接进工程」是几乎每个项目都有的，一条命令解决。
- 带 Rust 的项目多一个 `sh` 和 bash 的问题，也是一条命令。
- 普通的 Flutter 项目到这里基本就够了，13 个一次编过的大多属于这种。
- 剩下的报错大多和 Mac 无关，是项目旧了。
- 真正难的是工程里自带 C/C++ 编译的项目，要自己配交叉编译的工具链，目前是一个个项目单独处理。

想自己试的话，从 [flutter-ios-without-mac](https://github.com/iosxqpa/flutter-ios-without-mac) 挑一个：

```bash
./build.sh flutter-tetris --install
```
