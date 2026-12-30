---
title: 没有 Mac，把 Cocos Creator 开源游戏编成 iOS App：Windows 上用命令行导出，Linux 上编
description: Cocos Creator 的 Windows 版构建面板里没有 iOS，命令行照样能导出 Xcode 工程，拷到 Linux 上用 kxapp 编成 iOS App：编过哪些游戏，导出怎么写，遇到的报错。
tags:
  - iOS开发
  - 没有Mac
  - Cocos Creator
  - cocos2d-x
  - 游戏开发
  - kxapp
  - 开源项目
  - Windows
  - Linux
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 11
---

从 GitHub 上挑 Cocos Creator 写的开源游戏，在 Windows 上用 Creator 的命令行导出 iOS 的 Xcode 工程，拷到一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加做法：编过了哪些，导出怎么写，遇到的报错怎么改。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、玩得了几下。更深的内容没有逐个测。

每个项目编的是哪个提交、要打的补丁、导出和编译的每一步，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/cocos-creator) 的 `cocos-creator/` 目录里。和 Cocos Creator 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里。

- 导出：Windows 11，Cocos Creator 2.0.2。编译：Ubuntu 24.04。手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件。编过的游戏没有声明能力，不用去掉什么。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-cocos-creator -->

| 项目 | 是什么 | 提交 | Cocos Creator |
|---|---|---|---|
| [potato47/so-many-games](https://github.com/potato47/so-many-games) | [一个场景一个的小游戏合集](https://github.com/iosxqpa/kxbuild-samples/tree/master/cocos-creator/so-many-games) | `caa8e60` | 2.0.2 |

<!-- /projects:built-cocos-creator -->

<!-- projects:built-summary-cocos-creator -->

目前 1 个。

<!-- /projects:built-summary-cocos-creator -->

## 构建面板里没有 iOS，命令行有

Creator 的编辑器只有 Windows、macOS 版，官方文档说发布到 iOS 的选项只在 macOS 上出现。Windows 版 2.0.2 的构建面板里确实没有 iOS，发布平台只有 Web Mobile、Web Desktop、几种小游戏、Android、Windows。但命令行照样能导出 iOS 的工程：

```powershell
& "<Creator 安装目录>\CocosCreator.exe" --path <工程> --build "platform=ios;debug=false;template=default" | Out-Host
```

导出来的在工程的 `build/jsb-default` 里，Xcode 工程是 `frameworks/runtime-src/proj.ios_mac/<工程名>.xcodeproj`，target `<工程名>-mobile` 是 iPhone 的。命令行构建不用登录 Cocos 账号（编辑器界面要登录）。

- **一定写 `template=default`**：它把引擎源码（cocos2d-x 的精简版，`external/ios` 里带着 iOS 的预编译库）整个拷进 `build/jsb-default/frameworks/cocos2d-x`，这个目录拷到别的电脑上能直接编。不写时用的是 link 模板，导出到 `build/jsb-link`，引用编辑器安装目录里的引擎，拷走就断了。
- **引擎只拷一次**：以后再导出只更新 `res/`、`src/`、`main.js`、Info.plist 这些，`frameworks/cocos2d-x` 里改过的不会被覆盖。下面那个报错删一次就行。
- **方向**：原生平台的方向在工程的 `settings/builder.json` 的 `orientation`。只发过网页、小游戏的工程这里常常还是横屏，要按场景的设计分辨率改。
- **`debug=false`** 时 JS 加密成 `.jsc`；`debug=true` 编出来的游戏左下角有帧率统计。
- **在 PowerShell 里要接 `| Out-Host`**：Creator 是窗口程序，不接管道时 PowerShell 不等它跑完，输出乱在提示符后面。
- **第一次启动要选语言**：会弹一个对话框（`%USERPROFILE%\.CocosCreator\settings.json` 的 `"language": "unknown"`），在 SSH 里跑看不见这个框，一直卡在 `checking language setting...`。先把 `language` 改成 `zh` 或 `en`。
- **装老版本的编辑器**：官方下载站还有 2.0.x 的 `CocosCreator_v2.0.x_<日期>_win.7z`（地址在 Cocos 论坛的[这一帖](https://forum.cocos.org/t/topic/126246)）。7z 里是 Advanced Installer 的安装程序，`<安装程序> /extract` 解出 MSI 和 CAB，`msiexec /a <msi> /qn TARGETDIR=<目录>` 只解文件、不注册，也能用。

## 在 Linux 上编

把整个 `build/jsb-default` 拷到 Linux：

```bash
cd build/jsb-default/frameworks/runtime-src/proj.ios_mac
kxapp doctor <工程名>.xcodeproj
kxapp build <工程名>.xcodeproj -t <工程名>-mobile -c Release --install
```

第一次编会把引擎（`libcocos2d iOS`）一起编。2.0.2 带的引擎里有一处新的 clang 编不过，见下面。

## 用 Mac 也一样会遇到的

<!-- projects:issues-also-on-mac -->

### 老版 rapidjson 的 GenericStringRef::operator= 给 const 成员赋值，新的 clang 报 cannot assign to non-static data member 'length'

Cocos Creator 2.0.2 导出的 iOS 工程里带着引擎的源码（cocos2d-x），编到引擎 `libcocos2d iOS` 时二十几个文件报同一个错：

```
frameworks/cocos2d-x/external/sources/json/document.h:319:82: error: cannot assign to non-static data member 'length' with const-qualified type 'const SizeType' (aka 'const unsigned int')
```

引擎里带的 rapidjson 是 2016 年以前的。`GenericStringRef` 的两个成员是 `const`（`const Ch* const s;`、`const SizeType length;`），第 319 行的赋值运算符却给它们赋值：

```cpp
GenericStringRef& operator=(const GenericStringRef& rhs) { s = rhs.s; length = rhs.length; }
```

它在模板里，没被用到时以前的编译器不报，新的 clang（试的是 kxapp 带的 clang 21）报。rapidjson 上游 2016 年的提交 `3b2441b`（Removed non-compiling assignment operator）删的就是这一行，照着删掉就行。和用不用 Mac 无关，Mac 上换了新的 Xcode 一样会遇到（没在 Mac 上试）。

Creator 导出时引擎只拷一次，以后再导出不会覆盖 `frameworks/cocos2d-x`，删一次就行；换一个新的 `build/` 目录要再删。

遇到的项目：[so-many-games](https://github.com/iosxqpa/kxbuild-samples/tree/master/cocos-creator/so-many-games)。

<!-- /projects:issues-also-on-mac -->
