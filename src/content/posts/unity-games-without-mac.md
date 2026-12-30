---
title: 没有 Mac，把 Unity 开源游戏编成 iOS App：Windows 上导出 Xcode 工程，Linux 上编
description: Unity 在 Windows 上导出 iOS 的 Xcode 工程，拷到 Linux 上用 kxapp 编成 iOS App：编过哪些游戏，导出时要补什么，导出的工程长什么样。
tags:
  - iOS开发
  - 没有Mac
  - Unity
  - 游戏开发
  - kxapp
  - 开源项目
  - Windows
  - Linux
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 10
---

从 GitHub 上挑 Unity 写的开源游戏，在 Windows 上用 Unity 导出 iOS 的 Xcode 工程，拷到一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加做法：编过了哪些，导出时要补什么，在 Linux 上怎么编。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、玩得了几下。更深的内容没有逐个测。

每个项目编的是哪个提交、要打的补丁、导出和编译的每一步，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/unity) 的 `unity/` 目录里。和 Unity 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里。

- 导出：Windows 11，Unity 2021.3.45f2c1。编译：Ubuntu 24.04。手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件。编过的游戏没有声明能力，不用去掉什么。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-unity -->

| 项目 | 是什么 | 提交 | Unity |
|---|---|---|---|
| [Unity-Technologies/EndlessRunnerSampleGame](https://github.com/Unity-Technologies/EndlessRunnerSampleGame) | [跑酷游戏 Trash Dash（Unity 官方示例）](https://github.com/iosxqpa/kxbuild-samples/tree/master/unity/EndlessRunnerSampleGame) | `8a11421` | 2021.3.45f2c1 |

<!-- /projects:built-unity -->

<!-- projects:built-summary-unity -->

目前 1 个。

<!-- /projects:built-summary-unity -->

## Unity 打 iOS 包的两步

Unity 打 iOS 包分两步：Unity 编辑器把游戏导出成一个 Xcode 工程，再用 Xcode 编译、签名。第一步 Windows 版的 Unity 就能做，官方说只能在 Mac 上做的是第二步，这一步换成 kxapp。

在 Windows 版的 Unity 里，File ▸ Build Settings 切到 iOS 以后，Build And Run 是灰的，Build 能点：选一个空文件夹，导出来的就是 Xcode 工程。整个文件夹拷到 Linux：

```bash
kxapp doctor <导出目录>/Unity-iPhone.xcodeproj
kxapp build <导出目录>/Unity-iPhone.xcodeproj -t Unity-iPhone -c Release --install
```

导出来的工程里，target `Unity-iPhone` 是 App，`UnityFramework` 里是游戏：C# 被 IL2CPP 转成了 `Classes/Native/` 下的 C++（C# 原文留在注释里），引擎是编好的静态库 `Libraries/libiPhone-lib.a`。编的主要是这些 C++，Trash Dash 在这台电脑上 Debug 编 30 秒左右。导出时 Build Settings 里的 Run in Xcode as（Debug、Release）不影响，kxapp 按 `-c` 编。

## 在 Windows 上导出

- **装 Unity**：用工程写的那个大版本（`ProjectSettings/ProjectVersion.txt`），同一个 LTS 里新一点的也行（工程写的 2021.3.6f1，用的 2021.3.45f2）：打开时 Unity 自动把几个包升到这个版本配的，`ProjectSettings` 重新存一遍。国内的下载站给的是中国版的构建，版本号多一个 `c1`。编辑器和 iOS 模块的安装包都能加 `/S` 静默装，不经 Unity Hub；Hub 只用来登录账号、激活个人版许可证，激活一次以后命令行、编辑器都认。
- **iOS 的 Bundle ID 一定要填**：没填时导出到最后报 `Exception: iOS Bundle ID has not been set up.`。Trash Dash 就只给 Android 填过。编辑器里在 Player Settings 的 iOS 那一栏，2021.3 要先勾 Override Default Bundle Identifier 才能填，不勾时灰着显示公司名加产品名拼出来的那个。
- **先编 Addressables 的资源包**：用 Addressables 管资源的工程，Addressables 1.19 默认不随 Build 一起编，要先在 Window ▸ Asset Management ▸ Addressables ▸ Groups 里 Build ▸ New Build ▸ Default Build Script，再 Build。
- **命令行导出**：Unity 的命令行没有直接导出 iOS 的参数，要在工程里放一个编辑器脚本，调 `BuildPipeline.BuildPlayer(… BuildTarget.iOS …)`（用 Addressables 的先 `AddressableAssetSettings.BuildPlayerContent()`），再：

  ```powershell
  & "<Unity 安装目录>\Editor\Unity.exe" -batchmode -nographics -projectPath <工程> -buildTarget iOS -executeMethod <类>.<方法> -logFile export.log
  ```

  kxbuild-samples 里 Trash Dash 的补丁带着这样一个脚本。
- **Burst**：Windows 上的 Unity 不给 iOS 编 Burst，导出日志里有一句 `Burst Cross Compilation to iOS/tvOS for standalone player, is only supported on OSX Editor at this time, burst is disabled for this build.`。Trash Dash 带着 Burst 的包，照样导出、能玩；真用了 Burst 作业的工程会怎样还没试。
- **Git LFS**：Unity 的开源工程常用 Git LFS 存图片、模型，克隆以后要 `git lfs pull`，不然那些文件只是 LFS 的指针。

## 还没试过的

- 导出的工程里有 `.metal` 文件（工程自己写的 Metal 着色器）的：Linux 上的 kxapp 编不编得了还没试。
- 带 Firebase 这类插件、导出以后要 `pod install` 的。
- 广告、内购、统计这些服务开着的工程：Trash Dash 里这几个服务都关着（包还在），导出、编译、运行都没出问题。
