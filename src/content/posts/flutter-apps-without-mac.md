---
title: 没有 Mac，在 Linux 上编译 Flutter 开源 App：编过的项目和遇到的报错
description: 在 Linux 上用 kxbuild 把 Flutter 开源 App 编成 iOS 版装进 iPhone：编过哪些、用的哪个提交和 Flutter 版本，Flutter 特有的报错怎么改。
tags:
  - iOS开发
  - 没有Mac
  - Flutter
  - kxbuild
  - 开源项目
  - Linux
  - Swift Package Manager
  - Rust
publishedAt: 2026-12-03
series: 没有 Mac 编译开源项目
seriesOrder: 1
updatedAt: 2026-12-18
---

从 GitHub 上挑 Flutter 写的开源 App，在一台 Ubuntu 上用 kxbuild（一个跨平台编译 iOS 的工具）编译成 iOS App，装到 iPhone 上。这篇是清单加问题：编过了哪些，Flutter 项目会遇到哪些报错、怎么改。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了 iPhone 上、能打开、点几下不闪退。更深的功能（登录、传文件等）没有逐个测。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples)。和 Flutter 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里，这里用到时链过去。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件，所以工程里声明的能力（推送、App Group 等）都去掉了，对应的功能会受影响，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。
- 「编了几次」是 `kxbuild build` 一共跑了几次才成功，1 就是一次过。一次过的项目多数在编之前也做过准备，见下面的报错。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-flutter -->

| 项目 | 是什么 | 提交 | Flutter |
|---|---|---|---|
| [boyan01/flutter-tetris](https://github.com/boyan01/flutter-tetris) | [俄罗斯方块](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-tetris) | `25354c4` | 3.47.2 |
| [saber-notes/saber](https://github.com/saber-notes/saber) | [手写笔记](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/saber)（带 Rust） | `0c22757` | 3.50.0 |
| [mitesh77/Best-Flutter-UI-Templates/best_flutter_ui_templates](https://github.com/mitesh77/Best-Flutter-UI-Templates) | [一组界面模板](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Best-Flutter-UI-Templates) | `c85450c` | 3.47.2 |
| [kxbuild/flutter-gallery](https://github.com/kxbuild/flutter-gallery) | [Flutter 官方示例](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-gallery) | `00cad16` | 3.47.2 |
| [imaNNeo/fl_chart/example](https://github.com/imaNNeo/fl_chart) | [图表](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/fl_chart) | `77cbd37` | 3.47.2 |
| [fleaflet/flutter_map/example](https://github.com/fleaflet/flutter_map) | [地图](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_map) | `2461d1e` | 3.47.2 |
| [localsend/localsend/app](https://github.com/localsend/localsend) | [局域网互传文件](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/localsend)（带 Rust、带扩展） | `v1.19.0` | 3.47.2 |
| [flutter/games/samples/crossword](https://github.com/flutter/games) | [填字游戏](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/games-crossword) | `e3ba3c5` | 3.47.2 |
| [flutter/games/templates/card](https://github.com/flutter/games) | [纸牌小游戏](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/games-card) | `e3ba3c5` | 3.47.2 |
| [flutter/games/templates/endless_runner](https://github.com/flutter/games) | [跑酷小游戏](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/games-endless_runner)（横屏） | `e3ba3c5` | 3.47.2 |
| [flutter/samples/simple_shader](https://github.com/flutter/samples) | [着色器演示](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-simple_shader) | `a5bccd2` | 3.50.0 |
| [hungps/flutter_pokedex](https://github.com/hungps/flutter_pokedex) | [宝可梦图鉴](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_pokedex) | `7e2b6d4` | 3.47.2 |
| [gskinnerTeam/flutter-wonderous-app](https://github.com/gskinnerTeam/flutter-wonderous-app) | [世界奇观图鉴](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-wonderous-app)（带扩展） | `30ccc36` | 3.47.2 |
| [LinwoodDev/Butterfly/app](https://github.com/LinwoodDev/Butterfly) | [白板画板](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Butterfly)（带 Rust） | `5eec2b5` | 3.50.1 |
| [flutter/samples/material_3_demo](https://github.com/flutter/samples) | [Material 3 演示](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-material_3_demo) | `a5bccd2` | 3.50.0 |
| [Anxcye/anx-reader](https://github.com/Anxcye/anx-reader) | [电子书阅读器](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/anx-reader)（带扩展） | `v1.15.0-alpha.35` | 3.47.2 |
| [darkmoonight/Rain](https://github.com/darkmoonight/Rain) | [天气](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Rain) | `9afa1fd` | 3.50.0 |
| [CarGuo/gsy_flutter_demo](https://github.com/CarGuo/gsy_flutter_demo) | [动画和着色器例子](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/gsy_flutter_demo) | `ac1ae70` | 3.47.2 |
| [simplezhli/flutter_deer](https://github.com/simplezhli/flutter_deer) | [商家端界面](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_deer) | `7b86fd0` | 3.47.2 |
| [flutter/samples/compass_app/app](https://github.com/flutter/samples) | [旅行规划示例](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-compass_app) | `a5bccd2` | 3.50.0 |
| [toly1994328/FlutterUnit](https://github.com/toly1994328/FlutterUnit) | [Flutter 组件图鉴](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/FlutterUnit) | `ec1effa` | 3.47.2 |
| [CarGuo/gsy_github_app_flutter](https://github.com/CarGuo/gsy_github_app_flutter) | [GitHub 客户端](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/gsy_github_app_flutter) | `f5e6565` | 3.47.2 |
| [abuanwar072/E-commerce-Complete-Flutter-UI](https://github.com/abuanwar072/E-commerce-Complete-Flutter-UI) | [电商界面](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/E-commerce-Complete-Flutter-UI) | `6d35616` | 3.47.2 |
| [AppFlowy-IO/AppFlowy/frontend/appflowy_flutter](https://github.com/AppFlowy-IO/AppFlowy) | [笔记和知识库](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)（带 Rust） | `0.15.0` | 3.47.2 |
| [rustdesk/rustdesk/flutter](https://github.com/rustdesk/rustdesk) | [远程桌面](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)（带 Rust） | `e78e6ab` | 3.47.2 |
| [AimesSoft/NipaPlay-Reload](https://github.com/AimesSoft/NipaPlay-Reload) | [视频播放器](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/NipaPlay-Reload)（带 Rust） | `800fae0` | 3.47.2 |
| [jameskokoska/Cashew/budget](https://github.com/jameskokoska/Cashew) | [记账](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Cashew) | `9cfbe50` | 3.50.1 |

<!-- /projects:built-flutter -->

<!-- projects:built-summary-flutter -->

目前 27 个。

<!-- /projects:built-summary-flutter -->

flutter/samples 的旅行规划示例，原来的图片地址（`storage.googleapis.com/tripedia-images/`）已经失效，返回 403；补丁里换成了 picsum.photos 的免费风景照，所以图片和地名不对应。

## 不用 Mac 才会遇到的

这两个是 Flutter 的 iOS 工程在没有 Xcode 的电脑上生成时缺的东西，项目的作者在 Mac 上开发，没有踩过。

<!-- projects:issues-mac-only -->

### 插件没有接进 iOS 工程

> [!NOTE]
> 2026-12-04：kxbuild（1.0.2026120416）的 `kxbuild doctor` 已经会自己把插件包接进工程，kxbuildfix 的 `flutter spm-link` 随之废弃。下面是当时的做法。

```
error: module 'audioplayers_darwin' not found
```

引号里是某个插件的名字。目前 26 个里 16 个遇到，是最常见的一个。

新版 Flutter 把插件的 iOS 代码打成一个 Swift 包，放在 `ios/Flutter/ephemeral/Packages/FlutterGeneratedPluginSwiftPackage`，由 `flutter pub get` 生成（`kxbuild doctor` 会替你运行它）。iOS 工程要接入这个包才找得到插件，接入要两样东西：

- Runner 工程引用这个包（`project.pbxproj` 里）；
- Runner 的 scheme 里，Build 的前置动作（Pre-actions）加一段 Run Script，名字叫「Run Prepare Flutter Framework Script」，运行 `"$FLUTTER_ROOT/packages/flutter_tools/bin/xcode_backend.sh" prepare`，在正式编译前把 Flutter.framework 准备好。插件包里的代码要 `import Flutter`，没有这一步会接着报 `unable to resolve module dependency: 'Flutter'`。

新版 Flutter 新建的工程，模板里本来就带这两样，不会遇到这个问题。用旧版 Flutter 建的工程没有：在 Mac 上用新版 Flutter `flutter build ios`、`flutter run` 时，Flutter 会在编译前自动加上；但这两个命令只能在 macOS 上运行，kxbuild 自己编译，不走这一步。开源项目大多建得早，所以最常见。实测 Flutter 3.19.6 的模板里没有，3.27.4 的已经有了。

两样都做成了一条命令：

```bash
kxbuild doctor <工程>
kxbuildfix flutter spm-link <工程>
```

[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是为这批项目写的一个小工具，下面还会用到它的几个命令。

26 个里有 8 个的工程里已经有这两样，不用做；2 个没有带原生代码的插件，也不用做。

遇到的项目：[flutter-tetris](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-tetris)、[saber](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/saber)、[fl_chart](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/fl_chart)、[flutter_map](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_map)、[localsend](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/localsend)、[flutter_pokedex](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_pokedex)、[Butterfly](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Butterfly)、[samples-material_3_demo](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-material_3_demo)、[anx-reader](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/anx-reader)、[Rain](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Rain)、[flutter_deer](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_deer)、[samples-compass_app](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-compass_app)、[FlutterUnit](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/FlutterUnit)、[E-commerce-Complete-Flutter-UI](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/E-commerce-Complete-Flutter-UI)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[rustdesk](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)。

### Flutter 3.50 的插件包是空的

> [!NOTE]
> 2026-12-04：kxbuild（1.0.2026120416）在 Flutter 3.50.x 上也能改好这一处，kxbuildfix 的 `flutter spm-enable` 随之废弃。下面是当时的情况。

```
error: module 'sentry_flutter' not found
```

报错和上一个一样，但接上包也没用。Saber、Butterfly 遇到，它们要求 Flutter 3.50。

kxbuild 会改 Flutter 工具的几处代码，让它在没有 Xcode 的电脑上也生成插件包。3.50.0 和 3.50.1 上有一处没改成功，因为那段代码换了写法；`kxbuild doctor` 没有提示，加 `-v` 看到的还是 `already patched xcode_project.dart`。结果 Flutter 判定这个工程不用 Swift Package，包生成了，里面没有插件，插件改走 CocoaPods。只支持 Swift Package 的插件（比如 `sentry_flutter` 10.6）两边都没有；工程里没有 `Podfile` 的（新版 Flutter 新建的工程就没有），连普通插件都找不到。

```bash
kxbuildfix flutter spm-enable <Flutter SDK 目录>
```

改的是 Flutter SDK 里的一处判断，每个 Flutter 版本做一次，然后重新 doctor。3.47 没有这个问题。

遇到的项目：[saber](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/saber)、[Butterfly](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Butterfly)。

<!-- /projects:issues-mac-only -->

## 用 Mac 也一样会遇到的

报错次数最多的其实是这一类：项目几个月到一年没更新，依赖跟不上新版的 Flutter，换谁来编都一样。这次能用来编译的 Flutter 是 3.47 和 3.50（Flutter 要先被 kxbuild 改过才能用，试过的旧版本 3.19 它不支持），所以没有退回项目当初用的旧版本，而是往前改。

<!-- projects:issues-also-on-mac -->

### 依赖解不出来

```
Because pokedex depends on both hive_generator ^2.0.1 and source_gen 2.0.0, version solving failed.
```

这是 `flutter pub get` 的报错，出现在 `kxbuild doctor` 的输出里。注意 doctor 这时的退出码还是 0，不看输出会以为没事，到编译时才报 `could not find included file 'Generated.xcconfig'`。

改法看是哪个依赖卡住：

- 只在生成代码时用的开发依赖（`build_runner`、`hive_generator`、`freezed` 这些），如果生成好的代码已经在仓库里，直接从 `pubspec.yaml` 去掉。flutter_pokedex 去掉了 7 个。
- 写死了版本的，放开或者升上去。AppFlowy 的 `flutter pub get` 跑了 8 次才解出来：升 `leak_tracker`、`intl`，删掉三处写死的 `analyzer: 6.11.0`，删掉只在测试时用的 `bloc_test`。
- 项目要求的 Flutter 比手上的新，就换新的。flutter/samples 要 Dart 3.14，报 `The current Dart SDK version is 3.13.2`，换成 Flutter 3.50。

遇到的项目：[samples-simple_shader](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-simple_shader)、[flutter_pokedex](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_pokedex)、[samples-material_3_demo](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-material_3_demo)、[Rain](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Rain)、[samples-compass_app](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/samples-compass_app)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[Cashew](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Cashew)。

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

遇到的项目：[Best-Flutter-UI-Templates](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Best-Flutter-UI-Templates)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[NipaPlay-Reload](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/NipaPlay-Reload)、[Cashew](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Cashew)。

### Flutter 里改了名的类

```
lib/presenter/themes/themes.dart:57:22: Error: The argument type 'TabBarTheme' can't be assigned to the parameter type 'TabBarThemeData?'.
```

新 Flutter 把一批主题类拆成了组件和数据两个，名字后面多了 `Data`：`TabBarTheme` → `TabBarThemeData`，`DialogTheme`、`CardTheme`、`InputDecorationTheme`、`BottomAppBarTheme` 同理。照报错的位置改名。

遇到的项目：[flutter_pokedex](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_pokedex)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)。

### 换了 Flutter 版本，编译还在用旧的

```
Release builds of Flutter apps on Windows and Linux need Flutter 3.32 or later, and this project uses Flutter 3.19.6.
```

上面是 kxbuild 的报错，当时 PATH 上已经换成了 3.47.2。编译时用哪个 Flutter，不看 PATH，看工程里记的：`ios/Flutter/Release.xcconfig` 第一行 `#include "Generated.xcconfig"`，`Generated.xcconfig` 里写着 `FLUTTER_ROOT`，Runner 编译阶段的脚本 `"$FLUTTER_ROOT/packages/flutter_tools/bin/xcode_backend.sh" build` 用的就是它。Mac 上的 Xcode 也是这样。

`Generated.xcconfig` 由 `flutter pub get` 写，但它不一定会重写：Flutter 只比时间，不看里面的路径对不对。这个时间是 Flutter 工具自己的编译时间，记在 SDK 里的 `bin/cache/flutter_tools.stamp`，装好、升级、工具源码被改过之后第一次运行 `flutter` 时会更新。`Generated.xcconfig` 比它旧（或者不存在）才重写。本机装了几个版本、各自的工具编译时间不同时，从一个时间新的版本换到时间旧的版本，`Generated.xcconfig` 就留在原来那个版本上。

换版本后，先删掉它再生成，另外两个记着路径的文件（`flutter_export_environment.sh`、`ephemeral/flutter_native_integration.env`）会一起重写：

```bash
rm ios/Flutter/Generated.xcconfig
flutter pub get        # 或 kxbuild doctor .
```

`flutter clean` 也会删掉它，再 `flutter pub get` 即可。`kxbuildfix flutter sdk-path <工程>` 会先比较工程里记的和当前 `flutter` 的路径，不一样才这样做。

遇到的项目：[flutter-tetris](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-tetris)。

### 生成的代码不在仓库里

```
lib/models/sync_state_model.dart:4:6: Error: Error when reading 'lib/models/sync_state_model.freezed.dart': No such file or directory
```

README 里一般写了要自己生成：

```bash
dart run build_runner build --delete-conflicting-outputs
```

AppFlowy 在这里多绕了一圈。用 Flutter 3.47 生成时报 `Exception: Missing implementation of visitDotShorthandPropertyAccess`：项目用的代码生成器读不了新版的 Dart。办法是另装一个 Flutter 3.27.4，只用它在一份没改过的源码里生成代码，再把生成的 153 个文件拷回来。3.27.4 不参与编译，所以不需要 kxbuild 支持它。

遇到的项目：[anx-reader](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/anx-reader)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[rustdesk](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)。

<!-- /projects:issues-also-on-mac -->

## 和 Flutter 无关的

下面这些在 Flutter 项目里遇到，但原因和 Flutter 无关，写在[另一篇](/blog/ios-build-without-mac-errors/)里：

- [Ubuntu 上的 sh 不是 bash](/blog/ios-build-without-mac-errors/#ubuntu-上的-sh-不是-bash)：LocalSend、kelivo、NipaPlay、AppFlowy 遇到，用 `kxbuildfix flutter sh-to-bash` 或把 `sh` 链到 bash。
- [目录名的大小写](/blog/ios-build-without-mac-errors/#目录名的大小写)：anx-reader 的分享扩展目录、RustDesk 的 `FMDB` 头文件。
- [构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)：RustDesk、AppFlowy、NipaPlay、kelivo。
- [能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)：每个声明了能力的项目都要做。
- [CocoaPods](/blog/ios-build-without-mac-errors/#cocoapods)：Flutter 现在要求 iOS 15.0，`ios/Podfile` 开头那行改成 `platform :ios, '15.0'`。
- [源码不全](/blog/ios-build-without-mac-errors/#源码不全)：gsy_github_app_flutter 的 `lib/common/config/ignoreConfig.dart` 要照它的 README 自己建。
- [日志里找真正的报错](/blog/ios-build-without-mac-errors/#日志里找真正的报错)：Flutter 的编译错误搜 `Error:`。

## 两个大的：AppFlowy 和 RustDesk

这两个都是 Rust 写核心、Flutter 写界面。编译本身各只有 3 次，前面的准备长得多。

AppFlowy 走了四步：单独编 Rust 核心（12 分 46 秒）；把依赖解出来（8 次）；另装一个旧版 Flutter 生成代码；编译（3 次，中间升了 4 个依赖，给 2 个依赖各补一个成员）。整个过程里不用 Mac 才有的只有第一步，其余都是老项目跟不上新 Flutter。

RustDesk 反过来，不用 Mac 才有的问题最集中：6 个 C/C++ 库、Rust 库的 4 处、头文件的大小写。Dart 和 Rust 之间的桥接代码没有自己生成，用的是官方 CI 的产物。官方的 iOS 版用的是 Flutter 3.24.5，好在仓库里有一份给 3.44 准备的补丁脚本，在 3.47 上够用。

两个装上后都能打开、界面能点。AppFlowy 没有试登录。RustDesk 通过自己搭的服务器连上了电脑上的 RustDesk，手机上能看到电脑的桌面，放大、拖动、点击都能用。

## 没编成的

| 项目 | 卡在哪 | 和没有 Mac 有关吗 |
|---|---|---|
| [harmonoid/harmonoid](https://github.com/harmonoid/harmonoid) | 10 个 git 子模块里 9 个要登录才能拉，其中有编译必需的，公开的源码不全 | 无关 |
| [fluttercandies/wechat_flutter](https://github.com/fluttercandies/wechat_flutter) | 8 个月没更新，升了 5 个依赖还有报错，第 4 次后放弃 | 无关 |
| [Chevey339/kelivo](https://github.com/Chevey339/kelivo) | Flutter 部分编完了，卡在工程里用 meson 把一个 Linux 模拟器编成 iPhone 的库的一步 | 有关 |

前两个和有没有 Mac 无关。kelivo 是[构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)那一类：工程里自带一段 C/C++ 的编译。RustDesk、NipaPlay 也有这类编译，让它们用 kxbuild 的 clang 并指定编给 iPhone 之后都编过了；kelivo 没有回头再试，所以只能说这次没编成。

## 小结

- 只有「插件没接进工程」是几乎每个项目都有的，一条命令解决。2026-12-04 起 `kxbuild doctor` 自己会做，不用这条命令了。
- 带 Rust 的项目在 Ubuntu 上多一个 `sh` 不是 bash 的问题，改系统的一个链接，或者一条命令改项目。
- 普通的 Flutter 项目到这里基本就够了，一次编过的大多属于这种。
- 剩下的报错大多和 Mac 无关，是项目旧了。
- 真正难的是工程里自带 C/C++ 编译的项目，要自己配交叉编译的工具链，目前是一个个项目单独处理。

想自己试的话，从 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 挑一个：

```bash
./build.sh flutter-tetris --install
```
