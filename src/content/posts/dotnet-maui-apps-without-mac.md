---
title: 没有 Mac，在 Linux 上编译 .NET MAUI 开源 App：编过的项目和遇到的报错
description: 在 Linux 上用 kxapp 把 .NET MAUI 开源 App 编成 iOS App：编过哪些、用的哪个提交和版本，老工程怎么升到 .NET 11，遇到的报错怎么改。
tags:
  - iOS开发
  - 没有Mac
  - .NET MAUI
  - kxapp
  - 开源项目
  - Linux
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 5
---

从 GitHub 上挑 .NET MAUI 写的开源 App，在一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加问题：编过了哪些，遇到了哪些报错、怎么改。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。更深的功能没有逐个测。有两个项目要连的服务已经不在了，编得过、打得开，但有的功能用不了，写在[后面](#编过以后上游的服务没了)。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 kxbuild-samples 的 [`dotnet-maui/`](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui) 目录里。和 .NET MAUI 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11），.NET SDK 11.0.101。
- 签名用的是不带任何能力的通配符描述文件，工程里声明的能力要去掉，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。这三个项目都没有声明能力，不用去。
- 手机是 iOS 16，HackerNews 原来最低要 iOS 17，降到了 16.0（代码里没有用 iOS 17 才有的 API）。
- kxbuild-samples 的脚本只编真机（arm64）的 Release 版。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。三个原来都不是 .NET 11（dotnet-podcasts 是 .NET 7，另外两个是 .NET 10），都升到 .NET 11 才编，见[下面](#老工程先升到-net-11)。MarvelousMAUI、HackerNews 升的时候 MAUI 的包没跟着升，还是工程里写的版本。

<!-- projects:built-dotnet-maui -->

| 项目 | 是什么 | 提交 | .NET | MAUI |
|---|---|---|---|---|
| [microsoft/dotnet-podcasts/src/Mobile](https://github.com/microsoft/dotnet-podcasts) | [微软 .NET Conf 的示例播客 App，数据来自同一仓库里的服务端（仓库已归档）](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts) | `5ee8be2` | 11.0 | 11.0.0 |
| [RadekVyM/MarvelousMAUI/src/Marvelous.Maui](https://github.com/RadekVyM/MarvelousMAUI) | [世界八大奇迹的图文展示 App，动画多（照 Flutter 的 Wonderous 做的 MAUI 版）](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/MarvelousMAUI) | `596038d` | 11.0 | 10.0.30 |
| [TheCodeTraveler/HackerNews/src/HackerNews](https://github.com/TheCodeTraveler/HackerNews) | [Hacker News 热门帖子，用 Azure AI 给标题做情感分析](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/HackerNews) | `a8ffe68` | 11.0 | 10.0.101 |

<!-- /projects:built-dotnet-maui -->

<!-- projects:built-summary-dotnet-maui -->

目前 3 个。

<!-- /projects:built-summary-dotnet-maui -->

## 每个项目都做的几步

1. 装 .NET 11 的 SDK（这三个用的都是 11.0.101）。
2. `kxapp doctor <App>.csproj`：认出 .NET MAUI 工程，在这台电脑上让 iOS 的 workload 装得上。
3. `dotnet workload install maui-ios`（.NET for iOS 的工程装 `ios`），装完再跑一次 `kxapp doctor <App>.csproj`，把 kxapp 的编译、签名接进 workload，日志里有 `✓ .NET MAUI iOS workload installed`。
4. `kxapp build <App>.csproj -c Release`，ipa 在 App 工程的 `bin/Release/<TargetFramework>/ios-arm64/publish/` 里。kxapp 在下面跑的就是 `dotnet build -f net11.0-ios -r ios-arm64`（`-f` 是工程里 iOS 的那个 TargetFramework）。

工程只写 `net11.0-ios` 的，iOS 的 TargetFramework 还要和 kxapp 的 iOS SDK 对上版本，见[kxapp 的 iOS SDK（27.2）比 .NET 11 默认的 iOS workload（27.3）旧](#kxapp-的-ios-sdk272比-net-11-默认的-ios-workload273旧debug-报-mt180release-报-mt4162)。

不用 Mac 时多出来的是第 2 步。刚装好的 .NET 11 SDK 在 Linux 上直接装 iOS 的 workload，会报：

```
$ dotnet workload install maui-ios
工作负载安装失败: 此平台不受支持工作负载 ID maui-ios。
```

`dotnet workload search` 在 Linux 上也列不出 `ios`、`maui-ios`。原因在 SDK 自带的 Mono 工具链清单：iOS 依赖的 `microsoft-net-runtime-ios` 只写了 Windows 和 macOS（`win-x64`、`win-arm64`、`osx-arm64`、`osx-x64`）。第一次 doctor 给这几个清单加上 `linux-x64`、`linux-arm64`，workload 就装得上了。doctor 改的是 SDK 目录里的清单，换一个 .NET SDK（或者 SDK 更新了清单）要再跑一次。

这个依赖带的 iOS 用的 Mono AOT 编译器也只有 macOS 版。.NET 11 的 iOS App 默认用不到它，.NET 10 的就要用，见[.NET 10 的工程要升到 .NET 11](#net-10-的工程要升到-net-11)。

## 老工程先升到 .NET 11

kxapp 编 .NET 的 iOS 工程，支持的是 .NET 11 及以后（`net11.0-ios`）。.NET 10 的工程要升，是因为不用 Mac：[.NET 10 的工程要升到 .NET 11](#net-10-的工程要升到-net-11)。更早的，.NET 11 的 SDK 本身就不认：[.NET 11 不认 net7.0 的工程](#net-11-不认-net70-的工程)。

升上来以后，一般还要一起改这几样，都是用 Mac 也一样要改的：

1. `TargetFrameworks` 换成 `net11.0-*`，引用的库工程也换。
2. 给 iOS 的 `SupportedOSPlatformVersion` 不低于 15.0：[.NET 11 的 iOS 最低版本是 15.0](#net-11-的-ios-最低版本是-150)。
3. 加 UIScene 清单和 `SceneDelegate`：[iOS 27 SDK 要 UIScene 清单](#ios-27-sdk-要-uiscene-清单)，三个项目都要加。
4. XAML 里 `OnPlatform` 各个分支里的 `x:Name`，后台代码用的时候按平台分开：[MAUI 11 只给当前平台生成 x:Name](#maui-11-只给当前平台生成-xname)。

NuGet 包不一定要跟着升：这三个项目一个包都没升，照样编得过、打得开。

## 不用 Mac 才会遇到的

除了上面装 workload 要先跑 doctor，就是这两条。

<!-- projects:issues-mac-only -->

### .NET 10 的工程要升到 .NET 11

```
Microsoft.iOS.Sdk.net10.0_27.2/27.2.10029/targets/Xamarin.Shared.Sdk.targets:1711:3: error: The AOT compiler '' does not exist.
```

kxapp 编 .NET 的 iOS 工程，支持的是 .NET 11 及以后（`net11.0-ios`）。`net10.0-ios` 的工程不用 Mac 编，Debug、Release 都停在这一行：.NET 10 的 iOS App 跑在 Mono 上，编真机包要先用 Mono 的 AOT 编译器把程序集编成机器码，这个编译器（NuGet 上的 `Microsoft.NETCore.App.Runtime.AOT.<电脑>.Cross.ios-arm64`）只有 `osx-arm64`、`osx-x64` 两种，没有 Linux、Windows 版。所以 .NET 10 的 iOS 真机包只能在 Mac 上编。.NET 11 的 iOS App 默认换成 CoreCLR，Release 用 ReadyToRun 预编译，预编译的 `crossgen2` 有 Linux、Windows 版，用不到 Mac。

改法：升到 .NET 11。工程和它引用的库工程，`TargetFrameworks` 里的 `net10.0` 都换成 `net11.0`（按 TargetFramework 名字写的条件也跟着换），用 .NET 11 SDK 编。升上来以后，「用 Mac 也一样会遇到的」里 .NET 的几条照样要看，比如 [UIScene 清单](#ios-27-sdk-要-uiscene-清单)。NuGet 包不一定要跟着升：MarvelousMAUI 的 Microsoft.Maui.Controls 还是 10.0.30，CommunityToolkit.Maui、SimpleToolkit 也没动，只多几条 XAML 绑定的警告（XC0022、XC0025）。

遇到的项目：[MarvelousMAUI](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/MarvelousMAUI)、[HackerNews](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/HackerNews)。

### kxapp 的 iOS SDK（27.2）比 .NET 11 默认的 iOS workload（27.3）旧，Debug 报 MT180、Release 报 MT4162

.NET 11 的 iOS workload 里有 27.2、27.3 两个版本的 iOS 包，工程的 TargetFramework 只写 `net11.0-ios` 时用最新的 27.3。kxapp 现在的 iOS SDK 是 27.2，比它旧，Debug 报：

```
MT180: This version of Microsoft.iOS requires the iOS 27.3 SDK (shipped with Xcode 27.3). Either upgrade Xcode to get the required header files or set the managed linker behaviour to Link Framework SDKs Only in your project's iOS Build Options > Linker Behavior (to try to avoid the new APIs).
```

Release 的托管注册器碰到 SDK 里没有的类型，报：

```
error: MT4162: The type 'PhotosUI.PHPickerThumbnailSize' (used as a parameter in PhotosUI.PHPickerResult.RequestThumbnailImageUrl) is not available in iOS 27.2 (it was introduced in iOS 27.3).
```

在 Mac 上是换新的 Xcode；这里是让 iOS 的 TargetFramework 和 SDK 用同一个版本：`TargetFrameworks` 里的 `net11.0-ios` 写成 `net11.0-ios27.2`，引用的库工程有 iOS 的也一样改，Debug、Release 都编得过、打得开。27.2 的 SDK 包装 `maui-ios` 时已经一起装上了，运行时包编译时从 NuGet 下。

不想改工程的话，编译时带一个 props 文件（`-p:CustomAfterMicrosoftCommonProps=<文件>`），只给 iOS、没写版本的 TargetFramework 设 `TargetPlatformVersion=27.2`，效果一样；kxbuild-samples 的脚本带的就是这个（[`dotnet-maui/lib/ios-platform-version.props`](https://github.com/iosxqpa/kxbuild-samples/blob/master/dotnet-maui/lib/ios-platform-version.props)）。直接在命令行加 `-p:TargetPlatformVersion=27.2` 不行：它也会传给只写 `net11.0` 的库工程，报 `MSB4184`。

kxapp 带上 27.3 的 iOS SDK 以后，工程照旧写 `net11.0-ios` 就行。

遇到的项目：[dotnet-podcasts](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/dotnet-podcasts)、[MarvelousMAUI](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/MarvelousMAUI)、[HackerNews](https://github.com/iosxqpa/kxbuild-samples/tree/master/dotnet-maui/HackerNews)。

<!-- /projects:issues-mac-only -->

## 用 Mac 也一样会遇到的

这几条是老工程升到 .NET 11、用 iOS 27 的 SDK 编时遇到的，和有没有 Mac 无关。

<!-- projects:issues-also-on-mac -->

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

## 编过以后：上游的服务没了

两个示例 App 要连的服务已经不在了，编得过、打得开，相关的功能用不了：

- **dotnet-podcasts**：节目来自同一个仓库里的服务端（SQL Server、Azurite、API、抓 RSS 的 worker），README 里写的官方部署已经解析不到了。App 里写的服务端地址是 `http://localhost:5003/`，在手机上连的是手机自己，首页是空的。kxbuild-samples 里放了一个 Node 写的小服务端 `server.mjs` 代替它：只做 App 调的三个接口，节目从仓库里列的那些播客的 RSS 抓。编之前设 `PODCASTS_API=http://<电脑的局域网 IP>:5003/`，App 就连它。「一起听」（Listen Together）用的 SignalR 服务没有做，那一页连不上。手机第一次连局域网里的服务端时会弹「本地网络」权限，点允许之前发出去的请求会失败，App 显示「Oops / Something went wrong」，再打开一次就好了。
- **HackerNews**：帖子列表正常。标题前面的情感表情要调 Azure 的 Text Analytics，仓库里写的那个 Azure 资源已经没了（地址解析不到），编出来一个表情都没有，调用失败时 App 也不提示。kxbuild-samples 里有一个额外补丁 `qwen-sentiment`，换成阿里云百炼的通义千问。

## 小结

- .NET MAUI 项目的步骤是固定的：doctor、装 workload、再 doctor、编译。在 Linux 上，不先跑 doctor 装不上 iOS 的 workload。
- kxapp 编的是 .NET 11 及以后的工程，老工程先升：.NET 10 是因为 iOS 真机包要的 AOT 编译器只有 Mac 版，更早的是 .NET 11 的 SDK 本身不认。
- 升上来以后要改的几样（TargetFramework、iOS 最低 15.0、UIScene 清单、按平台分开的 `x:Name`）用 Mac 也一样要改；NuGet 包可以不升。
- 挑项目时先看 `TargetFrameworks` 里有没有 iOS：筛的时候有 3 个只写了 Android（和 Windows），没有编。新版 `dotnet new maui` 模板生成的工程，给 iOS 的 TargetFramework 加了条件 `!$([MSBuild]::IsOSPlatform('linux'))`，在 Linux 上默认不编 iOS；这样的项目还没编过。
- 示例 App 依赖的服务端、云资源可能已经没了，编得过、打得开，相关的功能用不了。

想自己试的话，从 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 挑一个，先装好 .NET 11 SDK：

```bash
node build.mjs MarvelousMAUI --install
```
