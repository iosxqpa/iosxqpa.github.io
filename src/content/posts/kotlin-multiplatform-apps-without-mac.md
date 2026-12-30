---
title: 没有 Mac，在 Linux 上编译 Kotlin Multiplatform 开源 App：编过的项目和遇到的报错
description: 在 Linux 上用 kxapp 把 Kotlin Multiplatform、Compose Multiplatform 开源 App 编成 iOS App：编过哪些、哪个提交和版本，报错怎么改。
tags:
  - iOS开发
  - 没有Mac
  - Kotlin Multiplatform
  - Compose Multiplatform
  - kxapp
  - 开源项目
  - Linux
  - Gradle
  - CocoaPods
publishedAt: 2026-12-30
series: 没有 Mac 编译开源项目
seriesOrder: 4
---

从 GitHub 上挑 Kotlin Multiplatform 写的开源 App（界面都用 Compose Multiplatform），在一台 Ubuntu 上用 kxapp（一个跨平台编译 iOS 的工具）编译成 iOS App，装到手机上。这篇是清单加问题：编过了哪些，遇到了哪些报错、怎么改。以后编了新的接着往里加。

「编过」的意思是编译成了 iOS App、装到了手机上、能打开、点几下不闪退。更深的功能没有逐个测。

每个项目是怎么编过的、要打的补丁、一条命令编译的脚本，都在 kxbuild-samples 的 [`kotlin-multiplatform/`](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform) 目录里。和 Kotlin Multiplatform 无关、换别的技术栈也会遇到的报错，写在[另一篇](/blog/ios-build-without-mac-errors/)里，这里用到时链过去。

- 电脑 Ubuntu 24.04。手机：twine 用的是 iPhone X（iOS 16.7.11），别的 6 个是 iPhone XR（iOS 18.7.12）。
- 签名用的是不带任何能力的通配符描述文件，所以工程里声明的能力都去掉了，见[能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)。7 个里声明了能力的只有 tasks（Sign in with Apple、推送）和 twine（App Group）。
- kxbuild-samples 的脚本只编真机（arm64）的 Release 版。

## 编过的

表里「是什么」一列链到这个项目在 kxbuild-samples 里的目录。vico、haze、miuix、liquid-glass 是界面库的仓库里带的示例 App，其中前三个不用改，一次编过。

<!-- projects:built-kotlin-multiplatform -->

| 项目 | 是什么 | 提交 | Kotlin | Compose Multiplatform |
|---|---|---|---|---|
| [open-ani/animeko](https://github.com/open-ani/animeko) | [追番 App：找番、看番、弹幕，同步 Bangumi 收藏](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/animeko) | `240f7ae` | 2.5.0 | 1.13.0 |
| [tasks/tasks](https://github.com/tasks/tasks) | [待办清单 Tasks.org：清单、标签、重复任务、提醒，Astrid 的接班](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/tasks) | `0956162` | 2.4.10 | 1.12.2 |
| [patrykandpatrick/vico](https://github.com/patrykandpatrick/vico) | [图表库 Vico 的示例 App：折线图、柱状图、组合图](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/vico) | `ac1937c` | 2.4.21 | 1.12.2 |
| [chrisbanes/haze](https://github.com/chrisbanes/haze) | [背景模糊（毛玻璃）库 Haze 的示例 App](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/haze) | `1459467` | 2.4.21 | 1.13.0 |
| [compose-miuix-ui/miuix](https://github.com/compose-miuix-ui/miuix) | [小米 HyperOS 风格的 Compose 组件库，示例 App 把各个组件摆出来](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/miuix) | `25f832f` | 2.5.0 | 1.13.0 |
| [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) | [液态玻璃效果库 Backdrop 的示例 App：液态玻璃的按钮、开关、滑块、底部标签栏](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/liquid-glass) | `28df770` | 2.5.0 | 1.13.0 |
| [msasikanth/twine](https://github.com/msasikanth/twine) | [RSS 阅读器 Twine：RSS、Atom、JSON 订阅，Material 3 动态配色，阅读视图、播客](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/twine)（带扩展） | `90a9bd6` | 2.4.21 | 1.13.0 |

<!-- /projects:built-kotlin-multiplatform -->

<!-- projects:built-summary-kotlin-multiplatform -->

目前 7 个。

<!-- /projects:built-summary-kotlin-multiplatform -->

## 每个项目都做的几步

Kotlin Multiplatform 的 App，界面和逻辑写在共用的 Kotlin 模块里，iOS 工程（`iosApp/`、`app/ios/` 这类目录里的 Xcode 工程）很薄，vico 的整个 iOS 工程只有两个 Swift 文件。编 iOS 版时，Xcode 工程的脚本阶段调 Gradle，用 Kotlin/Native 把共用模块编成 framework，再编进 App。所以除了 kxapp，这台电脑还要能跑 Gradle。

1. **装工程要的 JDK。** Kotlin Multiplatform 的工程常用 Gradle 工具链指定 JDK（`gradle.properties` 里的 `jvm.toolchain.*`、构建脚本里的 `jvmToolchain(21)`），本机没有就报 `Cannot find a Java installation on your machine`。animeko、tasks 要 25（脚本装的是 JetBrains Runtime 25），别的 5 个是 21。
2. **`kxapp doctor <iOS 工程>`**：认出 Kotlin Multiplatform 工程，下载 Kotlin/Native 的 iOS 运行时，在这台电脑上打开 iOS 真机目标。这一步是不用 Mac 才有的。
3. 有 `Podfile` 的跑 `pod install`。7 个里只有 animeko 有，见[下面](#共用模块怎么接进-xcode)。
4. `kxbuildfix appcaps rm-cap --all`：去掉工程里声明的能力。[kxbuildfix](https://github.com/iosxqpa/kxbuildfix) 是一个改 iOS 工程的小工具。
5. `kxapp build <工程>.xcworkspace -c Release`（没有 Podfile 的编 `.xcodeproj`）。

> [!TIP]
> doctor 要从工程里读出 Kotlin 的版本，才知道下哪个版本的 Kotlin/Native。JDK 没装好、Gradle 配置不起来时跑的那一次不算数，装好 JDK 以后再跑一次，看日志里有没有 `iOS device target enabled`（或者 `already enabled`）。

还有几件事要知道：

- Kotlin/Native 把整个 App 链接成一个 framework 时又慢又吃内存：animeko 的 Release 编了 27 分 43 秒，链接时内存用到 20 GB，另有 6 GB swap。
- 脚本阶段里 Gradle 的输出要等 Gradle 结束才一次写进编译日志，中间几十分钟日志不动是正常的。第一次编还要下载大量 iOS 的 Kotlin 依赖。
- 在 VS Code 里用 kxapp 的插件编时，插件起的 Gradle 拿到的是 VS Code 的环境，`JAVA_HOME` 可能是别的版本。在 `~/.gradle/gradle.properties` 写上 `org.gradle.java.installations.paths=<JDK 目录>`，Gradle 的工具链就能自己找到它。

## 共用模块怎么接进 Xcode

有两种接法：

- **脚本阶段直接调 Gradle**：Xcode 工程里有一个脚本阶段运行 `./gradlew :<模块>:embedAndSignAppleFrameworkForXcode`，向导生成的工程都是这样。tasks、vico、haze、miuix、liquid-glass、twine 都是这种，kxapp 直接支持，doctor 以后就能编。
- **Kotlin 的 CocoaPods 插件**：Gradle 里有 `kotlin("native.cocoapods")`、`cocoapods { … }`，把共用模块做成一个 Pod（Podfile 里写 `pod '<模块>', :path => …`），还能用 `pod("…")` 引别的 Pod 给 Kotlin 调。animeko 是这种。插件自己的任务 doctor 会放开，工程自己、别的 Gradle 插件里写着「只在 macOS 上」的地方要自己改。

animeko 按出错的顺序改了这几处：

| 报错 | 原因 | 怎么改 |
|---|---|---|
| `Task with name 'podspec' not found in project ':app:shared:application'` | 工程自己的构建脚本只在 macOS 上加 CocoaPods 插件（`getOs() == Os.MacOS`） | 去掉这个判断。上游默认不编 iOS，要在 `local.properties` 里打开开关，本来就只有要编 iOS 的人才会写 |
| `Unicode Normalization not appropriate for ASCII-8BIT (Encoding::CompatibilityError)` | 插件运行 `pod` 时设 `LC_ALL=en_US.UTF-8`。Mac 上有这个 locale；Linux 上没生成它的话，Ruby 退回 ASCII 编码，CocoaPods 处理路径时出错 | 设 `RUBYOPT=-EUTF-8`，让 Ruby 默认用 UTF-8；或者生成这个 locale（Ubuntu：`sudo locale-gen en_US.UTF-8`） |
| `ld: error: framework not found for -framework Sentry` | Sentry 的 Gradle 插件只在 macOS 上自动往 CocoaPods 插件里加 `pod("Sentry") { linkOnly = true }` | 照它的写法自己加上 |

`pod install` 之前还要先用 Gradle 跑 `podspec`、`generateDummyFramework`（`pod install` 时共用模块的 framework 要已经在，先放一个占位的），在 Mac 上 IDE 同步工程时会做这一步。改完以后，Kotlin 的 CocoaPods 插件就和在 Mac 上一样：生成一个临时的 Xcode 工程、`pod install`、用 kxapp 的 `xcodebuild` 编出 Pod、生成 Kotlin 绑定、链接出 framework，最后由 App 的 Xcode 工程编进 App。改好的样子在 [animeko](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/animeko) 的 `project.patch` 里。

## 不用 Mac 才会遇到的

除了上面 CocoaPods 插件那几处，还有一条：

- **Crashlytics 上传符号的脚本调 macOS 程序**：`…/firebase-ios-sdk/Crashlytics/upload-symbols: 无法执行二进制文件：可执行文件格式错误`。用 SwiftPM 接 Firebase 的工程常加一个脚本阶段，编完把 dSYM 传到作者的 Firebase，它最后调的 `upload-symbols` 是 macOS 的程序。编的人没有作者 Firebase 项目的权限，本来也传不上去。这个脚本阶段开头加一行 `[ "$(uname -s)" = Darwin ] || exit 0`，不在 Mac 上时跳过，在 Mac 上照常上传。和 React Native 那篇的 [Sentry 上传 source map 的脚本](/blog/react-native-apps-without-mac/#sentry-上传-source-map-的脚本)是同一类。遇到的项目：[tasks](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/tasks)。

## 用 Mac 也一样会遇到的

- **Gradle 找不到工程指定的 JDK**：`Cannot find a Java installation on your machine (...) matching: {languageVersion=25, vendor=vendor matching('jetbrains'), ...}`。animeko 在 `gradle.properties` 里用 Gradle 工具链指定了 JetBrains 的 JDK 25，主工程加了自动下载 JDK 的插件，`build-logic` 这个单独的构建没加。Android Studio、IntelliJ 会替你装好，命令行上要自己装：装 JetBrains Runtime 25，`JAVA_HOME` 指过去，或者加 `-Porg.gradle.java.installations.paths=<JDK 目录>`。Gradle 自己也要跑在 JDK 25 上，上游的 `gradle/gradle-daemon-jvm.properties` 里设置全注释掉了，末尾加一行 `toolchainVersion=25`。遇到的项目：[animeko](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/animeko)。
- **FFmpeg 的 xcframework 要先放进工程**：`app/ios/Frameworks/MediampFFmpegKit.xcframework: cannot read xcframework Info.plist`。编译前用 Gradle 跑 `:app:ios:syncMediampFfmpegAppleRuntimeForXcode`，把它放进 `app/ios/Frameworks/`，上游打包前也是这样做的。遇到的项目：[animeko](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/animeko)。
- **上游仓库自己的两处**：`fork/exec …/gradlew: permission denied`，仓库里的 `gradlew` 没有可执行权限（git 里是 100644），加上就好；`./gradlew: 没有那个文件或目录`，工程里有两个脚本阶段都调 `embedAndSignAppleFrameworkForXcode`，第二个（Compile Kotlin Framework）先 `cd "$SRCROOT/../.."` 到了仓库外面，去掉它，留下做同一件事的 Compile Kotlin。遇到的项目：[liquid-glass](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/liquid-glass)。
- **去掉 App Group 以后打开就崩**：崩溃报告里是 `Kotlin_ObjCExport_trapOnUndeclaredException`，在依赖注入的初始化里。Kotlin 的 iOS 代码把数据库放在 App Group 的共享容器里，`requireNotNull` 了取到的路径；能力去掉以后取到的是 null。改成拿不到时数据库放 App 自己的 Application Support 目录，代价是小组件读不到这个数据库了。`UserDefaults(suiteName:)` 拿不到共享的会退回普通的，不会崩，不用改。遇到的项目：[twine](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/twine)。
- **Release 包一打开就崩：Bugsnag 没有 API key**：`No Bugsnag API key has been provided`。Release 下会启动崩溃上报 Bugsnag，key 从 Info.plist 里的 `$(BUGSNAG_API_KEY)` 来，这个构建设置只在上游的 CI 里设，自己编时是空的。Debug 包不启动 Bugsnag，所以只有 Release 会崩。改成读不到 key 就不启动 Bugsnag。和上面的 Crashlytics 一样，都是只有作者自己能用的崩溃上报。遇到的项目：[twine](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/twine)。
- **App 要的系统比手机新，装不上**：`DeviceOSVersionTooLow`（`Have 16.7.11; need 17.0`）。twine 的 App target 最低要 iOS 17，试的手机是 iOS 16。Swift 代码里没有不加版本判断就用新 API 的，最低版本降到 16.0 直接编过；小组件扩展还是 18.5，不挡安装，只是在这台手机上不出现。遇到的项目：[twine](https://github.com/iosxqpa/kxbuild-samples/tree/master/kotlin-multiplatform/twine)。

## 和 Kotlin Multiplatform 无关的

下面这些在 Kotlin Multiplatform 项目里遇到，但原因和 Kotlin Multiplatform 无关，写在别的文章里：

- [构建脚本默认在 Mac 上给 iPhone 编](/blog/ios-build-without-mac-errors/#构建脚本默认在-mac-上给-iphone-编)：tasks 用 cinterop 调 C 写的 libical，编 Kotlin 之前先用 CMake 把 libical 编成静态库。脚本没给 CMake 指定编译器，Linux 上找到的是 gcc，报 `cc: error: unrecognized command-line option ‘-arch’`；它还要顺带编模拟器版。改成不在 Mac 上时用 kxapp 工具链里的 `clang`（目标 `arm64-apple-ios16.0`）、`llvm-ar`、`llvm-ranlib`，只编真机那一份。
- [能力要去掉](/blog/ios-build-without-mac-errors/#能力要去掉)：tasks、twine。twine 去掉 App Group 以后还要改代码，见上面。
- [下载地址失效](/blog/react-native-apps-without-mac/#下载地址失效)（在 React Native 那篇）：animeko 用的 onnxruntime 有两个 Pod（`onnxruntime-c`、`onnxruntime-objc`）只能从 `download.onnxruntime.ai` 下载，版本是 1.22.0。`onnxruntime-c` 照那一节用 NuGet 上 `Microsoft.ML.OnnxRuntime` 1.22.0 里的 iOS 库打包，`onnxruntime-objc` 用 GitHub 上 v1.22.0 的 `objectivec/` 打包。Kotlin 的 CocoaPods 插件生成的 Podfile 也会去 CocoaPods 主仓库取，要让它先查一个本机的 spec 仓库。

## 小结

- 共用模块用脚本阶段调 Gradle 接进 Xcode 的（向导生成的工程都是这样），装好工程要的 JDK、跑过 doctor 就能编；7 个里有 3 个不用改，一次编过。
- 用 Kotlin 的 CocoaPods 插件的，要把工程和别的 Gradle 插件里「只在 macOS 上」的判断一处一处放开，再处理 locale。
- 先看工程要哪个 JDK：Gradle 工具链指定了版本、厂商的，装同一份。
- Release 链接整个 App 很慢、很吃内存，日志几十分钟不动是正常的。
- 崩溃上报、上传符号这类只有作者自己能用的服务（Crashlytics、Bugsnag），自己编时要跳过，或者拿不到 key 就不启动。

想自己试的话，从 [kxbuild-samples](https://github.com/iosxqpa/kxbuild-samples) 挑一个。vico 不用改，装好 JDK 21 就能编：

```bash
node build.mjs vico --install
```
