---
title: 没有 Mac 编译 iOS 开源项目：和技术栈无关的报错
description: 在 Linux 上用 kxbuild 编译 iOS 开源项目，和技术栈无关的报错：sh 不是 bash、目录名大小写、构建脚本默认在 Mac 上编、描述文件不带能力、CocoaPods、老的 .NET MAUI 工程升到 .NET 11，原因和改法。
tags:
  - iOS开发
  - 没有Mac
  - kxbuild
  - 开源项目
  - Linux
  - CocoaPods
  - Rust
  - .NET MAUI
publishedAt: 2026-12-03
series: 没有 Mac 编译开源项目
seriesOrder: 2
updatedAt: 2026-12-24
---

在 Linux 上用 kxbuild（一个跨平台编译 iOS 的工具）把 GitHub 上的开源项目编译成 iOS App 时，有一些报错和项目用什么写的无关：换成别的技术栈，只要工程里有同样的东西，就会遇到同样的问题。这篇把它们收在一起，以后遇到新的接着往里加。用某个技术栈才有的问题写在各自的文章里，比如 [Flutter 那篇](/blog/flutter-apps-without-mac/)。

报错都照抄原文，方便搜到。例子里的项目和补丁在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples)。

问题分成两类。一类是不用 Mac 才会遇到的：项目的作者都在 Mac 上开发，没有踩过。另一类和 Mac 无关，在 Mac 上编也一样。

## 不用 Mac 才会遇到的

<!-- projects:issues-mac-only -->

### Ubuntu 上的 sh 不是 bash

```
cargokit/build_pod.sh: 40: Syntax error: "(" unexpected
```

这不是项目写错了。脚本本来就是写给 bash 的（这里第 40 行是一个数组），调用的地方写的是 `sh`：

```
sh "$PODS_TARGET_SRCROOT/../cargokit/build_pod.sh" ...
```

在 Mac 上，`/bin/sh` 运行的就是 bash，这样写没问题。Ubuntu 上 `/usr/bin/sh` 是指向 dash 的链接，dash 不认 bash 的写法，所以报语法错。差别在编译用的电脑上，不在项目里。

两种办法，选一种：

- **让这台电脑的 `sh` 也指向 bash**，项目一个字不用改：

  ```bash
  sudo ln -sf bash /usr/bin/sh
  ```

  Ubuntu 上 `/bin` 就是 `/usr/bin`，改这一处就够了。它对这台电脑上所有用 `sh` 运行的脚本都生效，想换回来就 `sudo ln -sf dash /usr/bin/sh`。

- **把调用的 `sh` 改成 `bash`**：脚本本来就是 bash 的，这样改也对，只是改的是别人的代码（插件在 pub 缓存里的，改的是缓存里那一份）。[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 的 `flutter sh-to-bash` 做的就是这件事。

`make` 默认也用 `sh` 跑命令，报的是 `/bin/sh: 1: Syntax error: redirection unexpected`。第一种办法同样能解决；不想动系统的话，给 `make` 指定 shell：

```bash
MAKEFLAGS=SHELL=/bin/bash pod install
```

遇到的项目：[localsend](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/localsend)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[NipaPlay-Reload](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/NipaPlay-Reload)、[JKVideo](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo)。

### 目录名的大小写

```
The file ".../ios/shareExtension/shareExtension.entitlements" could not be opened: ... no such file or directory
```

工程里写的目录是小写的 `shareExtension`，仓库里的目录是大写的 `ShareExtension`。Mac 的文件系统（APFS）默认不区分大小写，`shareExtension` 和 `ShareExtension` 是同一个目录；格式化时也可以选区分大小写的，但很少有人这么选。Linux 的文件系统区分大小写。建一个链接：

```bash
ln -s ShareExtension ios/shareExtension
```

头文件也一样：`'fmdb/FMDB.h' file not found`，框架叫 `FMDB`，代码里写的是小写的 `fmdb`。

Swift 包的目录也一样：

```
ERROR target 'app_settings' has invalid header directory 'include'
```

Flutter 插件 `app_settings` 5.2.0 的 Swift 包把源码放在小写的 `ios/app_settings/sources/` 里，Swift Package 约定的是 `Sources/`。Mac 上找 `Sources/` 能找到 `sources/`，Linux 上找不到，报出来的却是头文件目录不对。6.1.1 里已经是 `Sources/`，Cashew 把它升到 `^6.1.1` 就过了。

遇到的项目：[anx-reader](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/anx-reader)、[rustdesk](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)、[Cashew](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Cashew)。

### 构建脚本默认在 Mac 上给 iPhone 编

工程里自带一段 Rust、C/C++ 编译的项目最容易遇到。它们的构建脚本没有考虑过在别的系统上给 iPhone 编，于是从各个方向出错。

| 报错 | 哪个项目 | 原因 | 怎么改 |
|---|---|---|---|
| `c++: error: unrecognized command-line option '-arch'` | NipaPlay | 脚本调 CMake 时没指定编译器，CMake 就用系统默认的。Mac 上是苹果的 clang，认 `-arch arm64`；Linux 上是 gcc | 给 CMake 指定 kxbuild 的 clang，再用 `-target arm64-apple-ios15.0` 指定 iPhone |
| `<instantiation>:9:25: error: unexpected token in '.section' directive` | RustDesk（ffmpeg） | ffmpeg 的配置脚本没被告知目标系统，按编译用的电脑当成了 Linux | 配置加 `--target-os=darwin` |
| `Could not find openssl via pkg-config` | RustDesk | 有一部分代码要先给编译用的电脑编一份。Mac 上用系统自带的加密库，Linux 上要 OpenSSL 的开发文件 | 装上 `libssl-dev`；不想装进系统，就把它的包下载解开，用环境变量指过去 |
| `build.rs:156:83: ... Os { code: 2, kind: NotFound }` | [RustDesk（libsodium）](https://github.com/jedisct1/libsodium-sys-stable/blob/master/build.rs) | 它调 `xcode-select -p` 找 SDK | 放一个同名的小脚本，输出 kxbuild 的目录 |
| `linux.cpp:10:10: fatal error: 'sys/prctl.h' file not found` | RustDesk（hwcodec） | 构建脚本判断「是不是 Linux」时，判断的是编译用的电脑，于是给 iPhone 编时带上了 Linux 的源文件 | 改成判断目标系统 |
| `cargo lipo` 用不了 | AppFlowy | 官方用它一次编出几个架构，要 Mac | 直接 `cargo build --target aarch64-apple-ios`，只编真机这一个架构 |
| `build_xcframework.sh: 行 75: libtool: 未找到命令` | lx-music-mobile 的 iOS 移植（libFLAC） | `pod install` 时先把自带的 libFLAC 编成 XCFramework：用 Xcode 的 `libtool` 打静态库，还要编模拟器版、用 `xcodebuild -create-xcframework` 拼起来。Linux 上没有苹果的 `libtool`，kxbuild 暂时只支持真机、不带模拟器 SDK，也没有 `-create-xcframework` | `libtool` 改成 `xcrun libtool`；只编真机，XCFramework 的 `Info.plist` 自己写 |

最麻烦的是工程里用 CMake、meson、vcpkg 自己编 C/C++ 库的项目。这些脚本按 Mac 写，只用 `-arch arm64` 说明要编给 iPhone；kxbuild 的 clang 遇到 `-arch` 只给一个警告，照样编出 Linux 的文件，要用 `-target arm64-apple-ios` 才会编给 iPhone。NipaPlay 只有一处 CMake，在调用 CMake 时指定编译器和 `-target` 就过了。RustDesk 依赖的 6 个 C/C++ 库（aom、libjpeg-turbo、opus、libvpx、libyuv、ffmpeg）要照官方用 vcpkg 编，写了一份面向 iPhone 的交叉编译工具链文件，再给 clang 包一层，自动补上 `-target`。kelivo（meson）卡在同一类地方，没有回头再试。

遇到的项目：[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[rustdesk](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)、[NipaPlay-Reload](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/NipaPlay-Reload)、[tasks](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/tasks)、[ReadAny](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/ReadAny)、[JKVideo](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/JKVideo)、[lx-music-mobile-ios](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/lx-music-mobile-ios)。

### .NET 10 的工程要升到 .NET 11

```
Microsoft.iOS.Sdk.net10.0_27.2/27.2.10029/targets/Xamarin.Shared.Sdk.targets:1711:3: error: The AOT compiler '' does not exist.
```

kxapp 编 .NET 的 iOS 工程，支持的是 .NET 11 及以后（`net11.0-ios`）。`net10.0-ios` 的工程不用 Mac 编，Debug、Release 都停在这一行：.NET 10 的 iOS App 跑在 Mono 上，编真机包要先用 Mono 的 AOT 编译器把程序集编成机器码，这个编译器（NuGet 上的 `Microsoft.NETCore.App.Runtime.AOT.<电脑>.Cross.ios-arm64`）只有 `osx-arm64`、`osx-x64` 两种，没有 Linux、Windows 版。所以 .NET 10 的 iOS 真机包只能在 Mac 上编。.NET 11 的 iOS App 默认换成 CoreCLR，Release 用 ReadyToRun 预编译，预编译的 `crossgen2` 有 Linux、Windows 版，用不到 Mac。

改法：升到 .NET 11。工程和它引用的库工程，`TargetFrameworks` 里的 `net10.0` 都换成 `net11.0`（按 TargetFramework 名字写的条件也跟着换），用 .NET 11 SDK 编。升上来以后，「用 Mac 也一样会遇到的」里 .NET 的几条照样要看，比如 [UIScene 清单](#ios-27-sdk-要-uiscene-清单)。NuGet 包不一定要跟着升：MarvelousMAUI 的 Microsoft.Maui.Controls 还是 10.0.30，CommunityToolkit.Maui、SimpleToolkit 也没动，只多几条 XAML 绑定的警告（XC0022、XC0025）。

遇到的项目：[MarvelousMAUI](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/MarvelousMAUI)、[HackerNews](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/HackerNews)。

<!-- /projects:issues-mac-only -->

## 用 Mac 也一样会遇到的

<!-- projects:issues-also-on-mac -->

### 能力要去掉

```
Provisioning profile "dev" doesn't include the App Groups capability.
```

这是签名用的描述文件的问题：通配符描述文件不带任何能力，工程里声明了推送、App Group 之类就签不上。用别人的工程、自己的账号签，在 Mac 上也一样。

```bash
kxbuildfix appcaps rm-cap <工程> --all
```

[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是一个改 iOS 工程的小工具。去掉之后 App 还能不能用，看作者怎么写。LocalSend 声明了三项，全去掉之后实测：

| 去掉的能力 | 它管什么 | 结果 |
|---|---|---|
| 组播 | 自动发现附近设备 | 照样能发现电脑上的 LocalSend、能发文字。源码里另有一条不靠组播的路：1 秒内没发现设备，就按 IP 逐个探测 |
| 推送 | 声明了，代码里没找到在用 | 没影响 |
| App Group | 分享扩展把文件交给主 App | 从相册「分享到 LocalSend」不能用了 |

遇到的项目：[localsend](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/localsend)、[flutter-wonderous-app](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-wonderous-app)、[anx-reader](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/anx-reader)、[FlutterUnit](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/FlutterUnit)、[AppFlowy](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/AppFlowy)、[rustdesk](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/rustdesk)、[Cashew](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/Cashew)、[twine](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/twine)、[Bangumi](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/Bangumi)。

### CocoaPods

- `The sandbox is not in sync with the Podfile.lock`：工程里留着 CocoaPods 的检查步骤，`cd ios && pod install`。
- `pod install` 报 `required a higher minimum deployment target`：依赖要求的系统版本比工程写的高。`ios/Podfile` 开头的 `# platform :ios, '12.0'` 去掉 `#`，版本改成依赖要求的。

遇到的项目：[flutter-gallery](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter-gallery)、[flutter_pokedex](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/flutter_pokedex)。

### 源码不全

- 依赖在 git 子模块里：`git submodule update --init`。
- 子模块要登录才能拉的，公开的源码就不全，编不了。
- 放密钥、登录参数的文件通常不进仓库，照 README 自己建一个。

遇到的项目：[gsy_github_app_flutter](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/gsy_github_app_flutter)、[NipaPlay-Reload](https://github.com/iosxqpa/kxbuild-samples/tree/master/flutter/NipaPlay-Reload)、[MusicFree](https://github.com/iosxqpa/kxbuild-samples/tree/master/react-native/MusicFree)。

### .NET 11 不认 net7.0 的工程

```
Microsoft.NET.EolTargetFrameworks.targets(38,5): error NETSDK1202: The workload 'net7.0-ios' is out of support and will not receive security updates in the future. Please refer to https://aka.ms/maui-support-policy for more information about the support policy.
```

.NET 11 SDK 的 iOS workload 只带 `net10.0-ios`、`net11.0-ios` 的包（`Microsoft.iOS.Sdk.net10.0_*`、`Microsoft.iOS.Sdk.net11.0_*`），更早的 TargetFramework 一律按停止支持报错。只留 iOS 一个 TargetFramework 也一样；不只留的话，先报 `NETSDK1147`（要装 android、wasm-tools-net7 这些 workload）。

改法：工程和它引用的库工程，`TargetFrameworks` 里的 `net7.0` 都换成 `net11.0`：`net7.0-ios` → `net11.0-ios`，纯 .NET 的库 `net7.0` → `net11.0`，按 TargetFramework 名字写条件的 `SupportedOSPlatformVersion` 也跟着换。NuGet 包不一定要跟着升：dotnet-podcasts 的 `Microsoft.AspNetCore.Components.Web` 7.0 在 net11.0 上照样能用，只多一条 NU1902（有已知漏洞）的警告。升上来以后接着会遇到 [iOS 最低版本是 15.0](#net-11-的-ios-最低版本是-150)、[UIScene 清单](#ios-27-sdk-要-uiscene-清单)。

遇到的项目：[dotnet-podcasts](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts)。

### .NET 11 的 iOS 最低版本是 15.0

```
Microsoft.iOS.Sdk.net11.0_27.3/27.3.11109/tools/msbuild/Xamarin.Shared.targets:712:3: error: The SupportedOSPlatformVersion value '14.2' in the project file is lower than the minimum value '15.0'.
```

改法：工程和引用的库工程里，给 iOS 的 `SupportedOSPlatformVersion` 改成 15.0 或更高。只是把最低版本往上提，iOS 15 以下的手机就装不了了。

遇到的项目：[dotnet-podcasts](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts)。

### iOS 27 SDK 要 UIScene 清单

```
Platforms/iOS/Info.plist:0:0: error: MT7199: The app's Info.plist does not contain a UIApplicationSceneManifest dictionary. Apps built with the iOS or Mac Catalyst 27.0 SDK or later must use the UIKit scene lifecycle or they will crash at launch on iOS or macOS 27.0 or later. Add a scene manifest and scene delegate, and migrate custom lifecycle handlers as described at https://aka.ms/uiscene. To skip this build-time validation, set the MSBuild property ValidateSceneManifest to false; this does not disable the operating system's requirement.
```

.NET 8 以前的 MAUI 模板只有 `AppDelegate`，没有 scene。改法照现在的 MAUI 模板（`dotnet new maui`）：

1. `Platforms/iOS/Info.plist` 加 `UIApplicationSceneManifest`：`UISceneConfigurationName` 是 `__MAUI_DEFAULT_SCENE_CONFIGURATION__`，`UISceneDelegateClassName` 是 `SceneDelegate`，`UIApplicationSupportsMultipleScenes` 是 false。
2. `Platforms/iOS/` 加一个 `SceneDelegate.cs`：`[Register("SceneDelegate")] public class SceneDelegate : MauiUISceneDelegate {}`，命名空间和 `AppDelegate` 一样。

`AppDelegate` 里自己处理了生命周期事件（打开 URL、进后台这类）的，要照 https://aka.ms/uiscene 挪到 scene 里；dotnet-podcasts 的 `AppDelegate` 只有 `CreateMauiApp`，不用挪。报错里说的 `ValidateSceneManifest=false` 只是跳过这项检查，照它的说法，App 在 iOS 27 上会一打开就退（没试）。

遇到的项目：[dotnet-podcasts](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts)、[MarvelousMAUI](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/MarvelousMAUI)、[HackerNews](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/HackerNews)。

### MAUI 11 只给当前平台生成 x:Name

```
src/Mobile/Controls/Player.xaml.cs:61:9: error: CS0103: The name 'podcastImage' does not exist in the current context
src/Mobile/Controls/Player.xaml.cs:62:9: error: CS0103: The name 'duration' does not exist in the current context
```

dotnet-podcasts 的 `Player.xaml` 里是一个 `<OnPlatform x:TypeArguments="View">`，`<On Platform="Android,iOS">` 和 `<On Platform="UWP, MacCatalyst">` 各一套界面；`podcastImage`、`duration` 只在桌面那一套里，后台代码却不分平台地用它们。编 iOS 时，iOS 那一套里的名字（`epiosdeTitle`、`playButton`）都有，桌面那一套里的没有。MAUI 11 默认用源码生成器处理 XAML（`MauiXamlInflator` 默认是 `SourceGen`），从这次看，它只给正在编的那个平台的分支生成字段。

改法：后台代码里用到这些名字的地方，按 XAML 里的分支加上同样的条件，比如 `#if MACCATALYST || WINDOWS` … `#endif`。另一个办法是工程里写 `<MauiXamlInflator>XamlC</MauiXamlInflator>` 退回以前的处理方式（MAUI 11 会警告它已经弃用），没试。

遇到的项目：[dotnet-podcasts](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts)。

<!-- /projects:issues-also-on-mac -->

### 日志里找真正的报错

日志最后一行常常只是 `PhaseScriptExecution failed`，真正的原因在前面，搜 `error:`、`Error:`。
