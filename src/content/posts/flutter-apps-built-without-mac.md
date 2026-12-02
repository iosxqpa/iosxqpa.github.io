---
title: 没有 Mac 编过的 Flutter 开源项目清单
description: 在 Linux 上用 kxbuild 编译成 iOS App、装到 iPhone 上能打开的 Flutter 开源项目：编的是哪个提交、用的 Flutter 版本、编了几次才过，以及没编成的几个卡在哪。
tags:
  - iOS开发
  - 没有Mac
  - Flutter
  - kxbuild
  - 开源项目
  - Linux
publishedAt: 2026-12-02
draft: true
series: 没有 Mac 编译 Flutter 开源项目
seriesOrder: 1
---

这是一张清单：没有 Mac，在 Linux 上用 [kxbuild](https://www.kxbuild.net) 编过的 Flutter 开源项目。「编过」的意思是编译成了 iOS App、装到了 iPhone 上、能打开、点几下不闪退。更深的功能（登录、传文件、远程连接）没有逐个测。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 [flutter-ios-without-mac](https://github.com/iosxqpa/flutter-ios-without-mac)；表里最后一列指向它在那个仓库里的目录。遇到的问题按种类整理在[另一篇](/blog/flutter-ios-24-apps-without-mac/)里。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件，所以工程里声明的能力（推送、App Group 等）都去掉了，对应的功能会受影响。
- 「编了几次」是 `kxbuild build` 一共跑了几次才成功，1 就是一次过。一次过的项目多数在编之前也做过准备，见另一篇。

## 编过的

| 项目 | 是什么 | 提交 | Flutter | 编了几次 | | 做法 |
|---|---|---|---|---|---|---|
| [boyan01/flutter-tetris](https://github.com/boyan01/flutter-tetris) | 俄罗斯方块 | `25354c4` | 3.47.2 | 4 |  | [`flutter-tetris`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter-tetris) |
| [saber-notes/saber](https://github.com/saber-notes/saber) | 手写笔记 | `0c22757` | 3.50.0 | 3 | 带 Rust | [`saber`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/saber) |
| [mitesh77/Best-Flutter-UI-Templates/best_flutter_ui_templates](https://github.com/mitesh77/Best-Flutter-UI-Templates) | 一组界面模板 | `c85450c` | 3.47.2 | 3 |  | [`Best-Flutter-UI-Templates`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/Best-Flutter-UI-Templates) |
| [kxbuild/flutter-gallery](https://github.com/kxbuild/flutter-gallery) | Flutter 官方示例 | `00cad16` | 3.47.2 | 1 |  | [`flutter-gallery`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter-gallery) |
| [imaNNeo/fl_chart/example](https://github.com/imaNNeo/fl_chart) | 图表 | `77cbd37` | 3.47.2 | 1 |  | [`fl_chart`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/fl_chart) |
| [fleaflet/flutter_map/example](https://github.com/fleaflet/flutter_map) | 地图 | `2461d1e` | 3.47.2 | 1 |  | [`flutter_map`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter_map) |
| [localsend/localsend/app](https://github.com/localsend/localsend) | 局域网互传文件 | `44f48f1` | 3.47.2 | 2 | 带 Rust、带扩展 | [`localsend`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/localsend) |
| [flutter/games/samples/crossword](https://github.com/flutter/games) | 填字游戏 | `e3ba3c5` | 3.47.2 | 1 |  | [`games-crossword`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/games-crossword) |
| [flutter/games/templates/card](https://github.com/flutter/games) | 纸牌小游戏 | `e3ba3c5` | 3.47.2 | 1 |  | [`games-card`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/games-card) |
| [flutter/samples/simple_shader](https://github.com/flutter/samples) | 着色器演示 | `a5bccd2` | 3.50.0 | 2 |  | [`samples-simple_shader`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/samples-simple_shader) |
| [hungps/flutter_pokedex](https://github.com/hungps/flutter_pokedex) | 宝可梦图鉴 | `7e2b6d4` | 3.47.2 | 4 |  | [`flutter_pokedex`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter_pokedex) |
| [gskinnerTeam/flutter-wonderous-app](https://github.com/gskinnerTeam/flutter-wonderous-app) | 世界奇观图鉴 | `30ccc36` | 3.47.2 | 1 | 带扩展 | [`flutter-wonderous-app`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter-wonderous-app) |
| [LinwoodDev/Butterfly/app](https://github.com/LinwoodDev/Butterfly) | 白板画板 | `5eec2b5` | 3.50.1 | 2 | 带 Rust | [`Butterfly`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/Butterfly) |
| [flutter/samples/material_3_demo](https://github.com/flutter/samples) | Material 3 演示 | `a5bccd2` | 3.50.0 | 1 |  | [`samples-material_3_demo`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/samples-material_3_demo) |
| [Anxcye/anx-reader](https://github.com/Anxcye/anx-reader) | 电子书阅读器 | `0c7fc1a` | 3.47.2 | 5 | 带扩展 | [`anx-reader`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/anx-reader) |
| [darkmoonight/Rain](https://github.com/darkmoonight/Rain) | 天气 | `9afa1fd` | 3.50.0 | 1 |  | [`Rain`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/Rain) |
| [CarGuo/gsy_flutter_demo](https://github.com/CarGuo/gsy_flutter_demo) | 动画和着色器例子 | `ac1ae70` | 3.47.2 | 1 |  | [`gsy_flutter_demo`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/gsy_flutter_demo) |
| [simplezhli/flutter_deer](https://github.com/simplezhli/flutter_deer) | 商家端界面 | `7b86fd0` | 3.47.2 | 1 |  | [`flutter_deer`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/flutter_deer) |
| [flutter/samples/compass_app/app](https://github.com/flutter/samples) | 旅行规划示例 | `a5bccd2` | 3.50.0 | 1 |  | [`samples-compass_app`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/samples-compass_app) |
| [toly1994328/FlutterUnit](https://github.com/toly1994328/FlutterUnit) | Flutter 组件图鉴 | `ec1effa` | 3.47.2 | 1 |  | [`FlutterUnit`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/FlutterUnit) |
| [CarGuo/gsy_github_app_flutter](https://github.com/CarGuo/gsy_github_app_flutter) | GitHub 客户端 | `f5e6565` | 3.47.2 | 2 |  | [`gsy_github_app_flutter`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/gsy_github_app_flutter) |
| [abuanwar072/E-commerce-Complete-Flutter-UI](https://github.com/abuanwar072/E-commerce-Complete-Flutter-UI) | 电商界面 | `6d35616` | 3.47.2 | 1 |  | [`E-commerce-Complete-Flutter-UI`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/E-commerce-Complete-Flutter-UI) |
| [AppFlowy-IO/AppFlowy/frontend/appflowy_flutter](https://github.com/AppFlowy-IO/AppFlowy) | 笔记和知识库 | `8fcee27` | 3.47.2 | 3 | 带 Rust | [`AppFlowy`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/AppFlowy) |
| [rustdesk/rustdesk/flutter](https://github.com/rustdesk/rustdesk) | 远程桌面 | `e78e6ab` | 3.47.2 | 3 | 带 Rust | [`rustdesk`](https://github.com/iosxqpa/flutter-ios-without-mac/tree/master/apps/rustdesk) |

24 个里 13 个一次就过，11 个改了才过。

另外两点：

- 同一个仓库里的跑酷小游戏 `templates/endless_runner` 也编过了、能玩，但它只能横屏，没放进这张表。
- flutter/samples 的旅行规划示例，原来的图片地址（`storage.googleapis.com/tripedia-images/`）已经失效，返回 403；补丁里换成了 picsum.photos 的免费风景照，所以图片和地名不对应。

## 没编成的

| 项目 | 卡在哪 | 和没有 Mac 有关吗 |
|---|---|---|
| [harmonoid/harmonoid](https://github.com/harmonoid/harmonoid) | 10 个 git 子模块里 9 个要登录才能拉，其中有编译必需的，公开的源码不全 | 无关 |
| [fluttercandies/wechat_flutter](https://github.com/fluttercandies/wechat_flutter) | 8 个月没更新，升了 5 个依赖还有报错，第 4 次后放弃 | 无关 |
| [AimesSoft/NipaPlay-Reload](https://github.com/AimesSoft/NipaPlay-Reload) | 编到第 8 次，Rust 和 26 个原生插件都过了，卡在工程里用 CMake 编 C++ 的一步：它直接用系统的 `c++`，Linux 上是 gcc | 有关 |
| [Chevey339/kelivo](https://github.com/Chevey339/kelivo) | Flutter 部分编完了，卡在工程里用 meson 把一个 Linux 模拟器编成 iPhone 的库的一步 | 有关 |

后两个是同一类问题：工程里自带一段 C/C++ 的编译，脚本是按 Mac 写的。RustDesk 也有这类依赖，给编译器包一层、写一份交叉编译的工具链文件之后编过了；这两个没有回头用同样的办法再试，所以只能说这次没编成。
