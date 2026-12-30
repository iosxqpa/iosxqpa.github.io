---
title: 没有 Mac，在 Linux 上把 Godot 开源游戏编成 iOS App：编过的项目和导出要补的配置
description: 在 Linux 上用 Godot 的命令行导出 Xcode 工程，再用 kxapp 编成 iOS App：编过哪些游戏、用的哪个版本，导出前工程里要补什么。
tags:
  - iOS开发
  - 没有Mac
  - Godot
  - 游戏开发
  - kxapp
  - 开源项目
  - Linux
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 9
---

从 GitHub 上挑 Godot 写的开源游戏，在一台 Ubuntu 上用 Godot 自己的命令行导出 Xcode 工程，再用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加做法：编过了哪些，导出前工程里要补什么，装上以后要注意什么。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、玩得了几下。更深的内容（打完一整关、所有菜单）没有逐个测。

每个项目编的是哪个提交、要打的补丁、一条命令编译的脚本，都在 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples/tree/master/godot) 的 `godot/` 目录里。和 Godot 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里。

- 电脑 Ubuntu 24.04，手机 iPhone X（iOS 16.7.11）。
- 签名用的是不带任何能力的通配符描述文件。这几个游戏本来就没有声明能力，不用去掉什么。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。

<!-- projects:built-godot -->

| 项目 | 是什么 | 提交 | Godot |
|---|---|---|---|
| [godotengine/godot-demo-projects/3d/platformer](https://github.com/godotengine/godot-demo-projects) | [3D 平台跳跃示例（Godot 官方）](https://github.com/iosxqpa/kxbuild-samples/tree/master/godot/platformer) | `64e8cd6` | 4.8 |
| [gdquest-demos/godot-open-rpg](https://github.com/gdquest-demos/godot-open-rpg) | [回合制 RPG 示例](https://github.com/iosxqpa/kxbuild-samples/tree/master/godot/godot-open-rpg) | `d59f2f7` | 4.8 |
| [JHDev2006/Super-Mario-Bros.-Remastered-Public](https://github.com/JHDev2006/Super-Mario-Bros.-Remastered-Public) | [超级马里奥兄弟的重制](https://github.com/iosxqpa/kxbuild-samples/tree/master/godot/Super-Mario-Bros.-Remastered-Public) | `7fe1ff7` | 4.6.1 |

<!-- /projects:built-godot -->

<!-- projects:built-summary-godot -->

目前 3 个。

<!-- /projects:built-summary-godot -->

超级马里奥兄弟的重制要一份原版游戏的 ROM 才能玩，放进去的办法、给它加的触屏按键，见它在 kxbuild-samples 里的 README。

## Godot 打 iOS 包的两步

Godot 打 iOS 包本来就分两步：Godot 把游戏导出成一个 Xcode 工程，再用 Xcode 编译、签名。导出的工程里，引擎是编好的静态库（`.xcframework`），游戏的场景、脚本、资源打成一个 `.pck`，所以第二步只是把它们链接起来、签名，不用编引擎。

第一步 Linux 版的 Godot 就能做，而且不用开编辑器：

```bash
godot --headless --path <工程> --import
godot --headless --path <工程> --export-release "iOS" build/ios/<名字>.ipa
```

- 第一条导入资源（第一次打开工程时编辑器做的那一步，生成 `.godot/`），第二条按名字叫 `iOS` 的导出预设导出。
- 不在 Mac 上时只写出 Xcode 工程（`build/ios/<名字>.xcodeproj`、`<名字>.pck`、几个 `.xcframework`），不出 ipa，最后一句警告是 `.ipa can only be built on macOS. Leaving Xcode project without building the package.`，退出码还是 0。一个空工程导出来约 400 MB。
- 要有这个 Godot 版本的 iOS 导出模板：`ios.zip`，放在 `~/.local/share/godot/export_templates/<版本>.stable/`。官方的模板包是全平台的（1 GB 多），只编 iOS 时只解出里面的 `templates/ios.zip` 和 `templates/version.txt` 就够了。
- 导出目录放在工程里面时（`build/ios/`），先在 `build/` 里放一个空的 `.gdignore`，不然下一次导入会把上次导出的东西当成资源扫一遍。导出前目录要已经在。

第二步交给 kxapp：

```bash
kxapp doctor build/ios/<名字>.xcodeproj
kxapp build build/ios/<名字>.xcodeproj -c Release --install
```

导出来的工程不用改。几个项目导出加编译都在一分钟以内。

## 导出前工程里要补的

上游的工程大多只给电脑版导出过，导出 iOS 时还缺下面几样。前三样缺了导出直接失败，最后一样不报错、但 App 装上会出问题（Godot 4.8、4.6.1 上遇到的）：

| 缺什么 | 报错 | 补上 |
|---|---|---|
| iOS 导出预设 | 仓库里没有 `export_presets.cfg`（Godot 默认的 `.gitignore` 忽略它），或者里面没有 iOS 的；Team ID 没填时是 `Cannot export project with preset "iOS" due to configuration errors: 未指定 App Store 团队 ID。` | 加一个 `platform="iOS"` 的预设，填 Bundle ID（工程里没有，自己起一个）和 App Store Team ID（签名证书的那个 team） |
| ETC2/ASTC 纹理压缩 | `导出 iOS 时需要使用 ETC2/ASTC 纹理压缩` | `project.godot` 的 `[rendering]` 加 `textures/vram_compression/import_etc2_astc=true` |
| 图标 | `Invalid icon (icons/settings_58x58): ''` | `project.godot` 的 `[application]` 加 `config/icon="res://icon.svg"`（或 png） |
| 不是 Godot 资源的文件（`.txt`、工程自己格式的音乐） | 导出不报错，这些文件没打包进去 | iOS 预设的 `include_filter` 照工程给电脑版写的预设抄 |

手写 `export_presets.cfg` 时，预设里要有 `include_filter=""`、`exclude_filter=""` 这两行，没有会报 `Couldn't find the given section "preset.0" and key "include_filter"`。其余选项不写就是默认值，最少的 iOS 预设是这样：

```ini
[preset.0]

name="iOS"
platform="iOS"
runnable=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter=""
exclude_filter=""
export_path="build/ios/OpenRPG.ipa"

[preset.0.options]

application/app_store_team_id="<Team ID>"
application/bundle_identifier="com.gdquest.openrpg"
```

最后那一样是在超级马里奥兄弟的重制上遇到的：它读 `res://version.txt` 显示版本号，iOS 预设的 `include_filter` 空着时这个文件没打包，`FileAccess.open(…)` 拿到的是 null。Debug 包只是报错、标题上的版本号变成红字 `OUTDATED!`，Release 包一启动就崩在 `FileAccess::get_as_text()`。工程给 Windows 写的预设里列着 `*.bgm, *.mp3, *.txt, *.fnt`，照抄到 iOS 预设就好了（里面的 `*.bgm`、`*.mp3` 是游戏的音乐）。

## 用工程写的那个 Godot 版本

新版本的 Godot 打开老工程大多照样能导，Godot 会把 `project.godot`、`.import` 存成新版本的写法。但查得更严的地方会出事：超级马里奥兄弟的重制写的是 4.6.1，用 4.8 导出时字体 `Font.fnt` 导不进去（`Invalid BMFont page index`，文件里写着 `pages=1`，下面却有 3 个 page）；把它改成 `pages=3` 能导、能编，装上一启动就崩，栈溢出在 `FontVariation::find_variation` 里。换回它写的 4.6.1，两样都没有。

工程写的版本在 README 或 `project.godot` 的 `config/features` 里。几个版本可以并存，Godot 的 Linux 版就是一个可执行文件；kxbuild-samples 的脚本用 `GODOT_CMD_PREFIX` 切版本。

## 装上以后

- 不设方向时是横屏。先是 Godot 的启动画面，15 秒时已经进了游戏。
- 渲染器：工程选 Forward+ 的，手机上用 Mobile 渲染器跑在 Metal 上（3D 平台跳跃，日志里是 `Metal 3.0 - Forward Mobile`）；选 Compatibility 的跑 OpenGL ES 3.0（OpenRPG）。
- 操作：点屏幕 Godot 默认当成鼠标左键，靠鼠标点的游戏（OpenRPG 的对话、点地面走路）直接能玩；脚本里自己处理了触屏的（3D 平台跳跃的虚拟摇杆）也能玩。只绑了键盘、手柄的（超级马里奥兄弟的重制，OpenRPG 战斗里选目标那一步）手机上就操作不了，要么接键盘、手柄，要么给它加一层触屏按键。
- 游戏的 `user://` 在手机上是 App 沙盒的 `Documents`。要给游戏放文件（存档、游戏要读的数据文件），用 kxapp 带的 `kxdevice`：`kxdevice file put --app <Bundle ID> <本地文件> /Documents/<文件名>`。
- GDScript 的 `print` 和运行时报错，在 `kxapp run --wait-logs 15s --log-file log.jsonl` 收的日志里都有，和在电脑上跑时看到的一样。工程用了没有 iOS 版的原生扩展（GDExtension）时，日志里会有 `No GDExtension library found for current OS and architecture (ios.arm64)`，用到它的那部分功能就没有。
