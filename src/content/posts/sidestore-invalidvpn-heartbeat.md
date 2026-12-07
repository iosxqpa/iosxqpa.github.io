---
title: 让 AI 用 kxbuild 改编 SideStore：InvalidVPN、心跳和工程默认在 Mac 上编译的问题
description: 一些 iOS 16 iPhone 上，SideStore 续签报 InvalidVPN，因为没回心跳。没有 Mac，我让 AI 用 kxbuild 加上心跳、编出主程序：怎么查、怎么改、编译卡在哪。
tags: [SideStore, InvalidVPN, iOS 16, 心跳, 侧载, kxbuild, 没有Mac, AI编程, iOS开发, 交叉编译]
publishedAt: 2026-11-30
series: SideStore 与 iOS 侧载
seriesOrder: 4
updatedAt: 2026-12-07
---

SideStore 是一个装在 iPhone 上的侧载工具：免费 Apple 账号签的 App 七天就过期，它借一个本地 VPN，让手机以为有台电脑连着它，在手机上自己给 App 重新签名、装回去。只有第一次安装需要电脑。

我手上这台 iPhone X（iOS 16.7.11），用 iloader 装好官方版 SideStore，登录、连 VPN 都正常，一点续签，转一下就报 `InvalidVPN`。这篇记录的是：怎么从这个报错查到原因是少了心跳；心跳怎么加；在一台不是 Mac 的电脑上，让 AI 用 kxbuild（一个跨平台编译 iOS 的工具）把它编出来时，卡住的都是什么；为什么最后只编了一个主程序；以及顺带一提的另一种改法：让 SideStore 续签时认自己的 Bundle ID 和证书。

同样是 iOS 16、同样用 iloader 装，有的设备能正常用。下面说的是一些 iOS 16 设备可能遇到的问题，不是说 iOS 16 都用不了 SideStore。

## 一、现场：InvalidVPN 不是 VPN 的问题

报错写的是 `InvalidVPN`，看名字像是 VPN 没连上。但同一份日志里，前面的步骤都走过去了：探测 `10.7.0.1` 能连通，拿到了设备的 UDID，登录 Apple、查到 App ID、向 Apple 要描述文件，全都成功。`InvalidVPN` 只是 SideStore 自己给这类错误归的类，不代表 VPN 真有问题。

真正断掉的是最后一步：把描述文件装进手机。这一步要在手机上开一个系统服务 `misagent`，日志里是：

```
installProvisioningProfile() misagent_install failed: Socket(Custom { kind: UnexpectedEof,
error: "peer closed connection without sending TLS close_notify" })
```

看时间戳，`misagent` 开始后 91 毫秒就被手机断开；前一次是 106 毫秒。连续续签 5 次，报错有三种写法：3 次 `UnexpectedEof`（手机关闭了连接），1 次 `BrokenPipe`（往已经关掉的连接里写），1 次 `ConnectionReset`（手机重置了连接）。写法不同，应该只是断开的时机不同，本质都是一开服务就被掐断。读开发者镜像状态的 image mounter 也是一样的断法。

我又试了用官方版安装 ipa，这次断在把 ipa 传进手机的 AFC 服务，连上 0.07 秒就断，日志里正是 `InvalidVPN: Failed to open remote AFC file`。LiveContainer 内置的 SideStore 续签时，也断在 `misagent`。

规律很清楚：VPN 是通的，连手机的主通道是通的，凡是要「再开一个服务」的那一步，开了就断。

## 二、排除：一件一件试

先把容易怀疑的原因排除掉：

- **电脑插着 USB 装描述文件**：成功。
- **电脑走 Wi-Fi 装描述文件**，手机的 `EnableWifiDebugging` 为 false：成功。说明不是锁屏密码、无线调试那个开关的限制。
- **把 SideStore 拿到的那份描述文件导出来**，让电脑走 Wi-Fi 装：成功。描述文件本身没问题。
- **官方版在条件齐全时**：`EnableWifiDebugging` 为 true、有 App Group、有增大内存上限的权限，续签仍然失败。

需要说明的是，电脑走 Wi-Fi 那次没有发心跳也成功了，当时手机同时插着 USB，可能有关系，这一点没有往下查。

线索在手机的系统日志里：出错的那一刻，心跳服务 `heartbeatd` 打出了一行 `Invalidating service watcher`。再去看官方版的日志，从头到尾没有任何心跳相关的记录。

上游也有人碰到过。[SideStore#1406](https://github.com/SideStore/SideStore/pull/1406) 是一个 PR，说 iOS 16 及以前，走网络的 lockdown 服务要先保持心跳会话；维护者回复认为不需要心跳，PR 关掉了，没有合入。iOS 16 上同样报错的 issue 有好几个，[#1466](https://github.com/SideStore/SideStore/issues/1466) 到现在还开着；[#1542](https://github.com/SideStore/SideStore/issues/1542) 是 iOS 16.7.16 上一模一样的 AFC 报错，试过三种工具生成配对文件、重启、重新信任都没用，最后被标为重复关掉了。

维护者的看法是手机端配对出了问题，给的办法是清除受信任的电脑、关开开发者模式、重新生成配对文件，并说明这个问题时有时无。社区里还有人说「用生成配对文件的那台电脑开机、连同一个 Wi-Fi，就能刷新」。如果是心跳的原因，这也说得通：那台电脑的系统服务替手机保持了会话。不过这是推测，没有验证，这些办法我在测试机上也都没有试。

## 三、心跳是什么

iPhone 有一个系统服务 `com.apple.mobile.heartbeat`，用来确认走网络连过来的电脑还在：

```
手机 → 对方：Marco（还在吗，多少秒内回）
对方 → 手机：Polo（在）
……一直重复，不回就断开
```

插 USB 的电脑不需要这个：线一拔，手机马上知道。走网络连进来的，手机不知道对方还在不在，就隔十秒左右问一句。

SideStore 通过本地 VPN 连手机自己，在手机看来，它就是一台走网络连进来的电脑，同样要回心跳。可官方版从来不回。在我这台 iOS 16 上，结果就是一开新的服务，就被断开。

## 四、心跳怎么加

改动只在一个文件里：`Dependencies/minimuxer/DeviceGateway/idevice/IdeviceGateway.swift`，也就是 SideStore 默认的 `idevice` 后端连接手机服务的地方。我没有照搬上游 PR 的写法，思路是：

- 走 lockdown 调用任何服务（misagent、AFC、installation_proxy 等）之前，先调用 `holdLockdownHeartbeat()`。
- 如果还没有心跳会话，就开一个线程，连上心跳服务，收到 Marco 就回 Polo，一直循环。
- 等第一次 Polo 回完再继续往下走，最多等 8 秒；等不到也继续，不在这里报错。
- 最后一次调用服务之后，心跳再保持 60 秒，然后断开。

关键的几行：

```swift
// 调用服务之前
if serviceName != "heartbeat" { holdLockdownHeartbeat() }
return try performWithTcpService(connect: connectLockdown, ...)

// 心跳线程里的循环
heartbeat_get_marco(client, timeout, &requested)
heartbeat_send_polo(client)
timeout = min(requested + 5, 60)
```

`requested` 是手机要求的间隔，下一轮按它加 5 秒等，最多 60 秒。用 iOS 17.4 以上才有的 Remote Pairing 配对文件连接时，走的是另一条路，不经过这段代码。

官方代码里其实已经有一个 `HeartbeatService`，但没有地方启动它，也没有开关；而且它每次心跳都重新连接，发完就断，不会一直保持会话。

### 结果

加上心跳后，日志里多了一行，然后后面那一步就过去了：

```
lockdown heartbeat established, interval: 10
installProvisioningProfile() misagent_install succeeded
```

对照实验是这样做的：同一天、同一台 iPhone X、iOS 16.7.11，都用 iloader 装，都没有锁屏密码，`EnableWifiDebugging` 都是 true。

| 版本 | 心跳 | 续签 SideStore 自己 |
|---|---|---|
| 官方 nightly `0.7.0-20261027.1507+cd260851` | 无 | 5 次都断开 |
| 同一版本只加心跳 | 有 | 1 次，成功 |

两个版本的主程序里，和连接有关的改动只有心跳。所以在这台手机上，续签断开就是缺心跳会话引起的。续签成功后，手机上会同时留着新旧几份描述文件，以最晚到期的为准。

## 五、没有 Mac，怎么编出来

改代码不难，难的是编出来。SideStore 是一个标准的 Xcode 工程，带着一堆 Swift 包、Rust 写的静态库和几个子模块。我没有 Mac，把源码交给 AI，让它用 kxbuild 编：跑一遍，看报错，改，再跑，直到编过为止。

卡住它的，大多不是代码写错了，而是这个工程、它的依赖，默认「编译用的电脑就是 Mac」。在 Mac 上，「用什么电脑编」和「给什么平台编」都是苹果系统，问错了对象，答案也是对的，所以看不出问题；换一台不是 Mac 的电脑给 iPhone 编，按电脑判断就会选错。这类问题不是哪个工具的问题，换别的工具在非 Mac 上编也会遇到。

### 1. 清单按编译用的电脑选库

第一个报错是头文件找不到：

```
AnisetteKit/Native/Loader/elf_loader_emulator.h:28:10: fatal error: 'unicorn/unicorn.h' file not found
```

AnisetteKit 是 SideSign 的依赖，编译时下载。它的 `Package.swift` 是这样写的：

```swift
#if canImport(Darwin)        // 苹果系统：下载编好的 iOS 版 Unicorn.xcframework
    .binaryTarget(name: "Unicorn", url: "...Unicorn.xcframework.zip")
#else                        // 其他：链接系统里的 libunicorn
    .linkedLibrary("unicorn")
#endif
```

`Package.swift` 是在编译用的电脑上运行的一段 Swift 程序，`canImport(Darwin)` 判断的是**这台电脑**能不能导入 Darwin 模块，而不是编译目标。在 Mac 上，电脑和 iPhone 都是苹果系统，走第一个分支，没问题。在非 Mac 的电脑上给 iPhone 编，就走了 `#else`，去找电脑上的 `libunicorn`，自然找不到 iOS 版的头文件。

`canImport` 是编译期的判断，设环境变量改不了。作者这样分，是因为 SideSign 有个命令行工具也要发 Linux 版，那边的 CI 先装好 Linux 版的 Unicorn 再编，正好走 `#else`。在非 Mac 上给 iPhone 编，不在他的考虑里。更好的写法是按**目标平台**加条件，比如 `.linkedLibrary("unicorn", .when(platforms: [.linux]))`，交给编译系统按目标判断。作者早先的一个提交就是这么写的，后来改成了 `#if`，没有写原因。

处理办法是把 AnisetteKit 改成本地包，把 `#if canImport(Darwin)` 改成 `#if true`，让它总是下载 iOS 版的 Unicorn；SideSign 的依赖指向这份本地包，版本和官方锁定的一样。另一种不改源码的办法，是自己下载同一个 iOS 版 Unicorn（核对清单里的 checksum），用 `HEADER_SEARCH_PATHS`、`LIBRARY_SEARCH_PATHS` 指给编译器。注意不能装系统包管理器里的 `libunicorn`，那是电脑上用的版本，不是 iOS 的。

同类的判断在别的依赖里也有：swift-crypto、ZIPFoundation 的隐私清单只在苹果系统的分支里，在非 Mac 上编会少几个资源 bundle。好在不影响运行，而且后面换进官方 ipa 时，这些 bundle 都还在。

### 2. 文件名大小写

> [!NOTE]
> 2026-12-07：kxbuild 1.0.2026120609 会自己建一个小写的 `openssl.framework` 软链接指向 `OpenSSL.framework`，这个问题不会再遇到（1.0.2026120413 还会报）。下面是当时的情况。

```
RemotePairingKit/src/rppairing_tls_psk.h:15:10: fatal error: 'openssl/ssl.h' file not found
```

代码里写的是小写 `openssl/`，而依赖的库叫 `OpenSSL.framework`。Mac 的文件系统默认不区分大小写，能找到；区分大小写的文件系统上就找不到。可以建一个小写的软链接指过去再加进头文件搜索路径，但其实不用：用到 RemotePairingKit 的只有备用的那个后端，按下一条把它去掉，这个问题也就没了。

### 3. 一百三十多个同名函数

> [!NOTE]
> 2026-12-07：kxbuild 的 `ld64.lld` 组件从 `24.0.2026120511` 起，链接时不再把下面两组重复符号当成错误，用 `kxbuild doctor` 更新组件就行。仓库的 `heartbeat-latest` 分支改回两个后端都编进主程序，和官方一样，也不再改弱符号。libplist 枚举不一致改用一个补丁解决：Minimuxer 引入两个后端的 `import` 改成 `@_implementationOnly import`，SideStore 编译时就不再同时加载两份 libplist 的声明。下面是当时的做法。

SideStore 连接手机系统服务的协议有两套实现，叫后端，可以在设置的 User Customizations 里切换：默认的 `idevice` 是 Rust 写的（`libidevice_ffi.a`），备用的 `libimobiledevice` 是 C 写的（`libimobiledevice.a`）。两个库做同样的事，函数也同名，像 `idevice_new`、`afc_file_open`、`misagent_install`，一共 132 个同名符号。

```
ld64.lld: error: duplicate symbol: _idevice_new
>>> defined in libidevice_ffi.a(...)
>>> defined in libimobiledevice.a(idevice.o)
```

官方 ipa 里两套都在，说明 Xcode 的链接器能链过去；换成别的链接器就报重复定义。试过让链接器丢掉会被裁掉的重复符号，还剩 23 个是两边都真的在用的，不能忽略。最后的处理是：备用后端去掉，Minimuxer 只留 `idevice`。设置里就算选了 `libimobiledevice`，实际用的也是 `idevice`。

去掉之后还有一对重复：Rust 标准库的 `_rust_eh_personality` 等两个符号，同时出现在 `libem_proxy.a` 和 `libidevice_ffi.a` 里。处理是用 `llvm-objcopy --weaken-symbol` 把 `libem_proxy.a` 里那两个改成弱符号。这个库是编译时下载的，重新下载会还原，所以这一步写进了编译脚本。

两个后端各带一份 libplist 的声明，版本不同，还会报枚举不一致；去掉备用后端后这个问题也一起没了。

### 4. 链接器和编译设置的差异

> [!NOTE]
> 2026-12-04 用当时的 kxbuild 完整编译时，这三个设置都不加也能编过，ThinLTO 也实际跑了；仓库 `heartbeat-latest` 分支的 `build.sh` 已经不加。下面是当时的情况。

工程打开了 ThinLTO，链接时要一个 `LTOCache` 目录；工程还给链接器传了 `-warn_unused_dylibs`、`-warn_duplicate_libraries` 两个参数，`ld64.lld` 不认。这些都只是编译设置，命令行里关掉就行：

```bash
-D LLVM_LTO=NO -D LD_WARN_DUPLICATE_LIBRARIES=NO -D LD_WARN_UNUSED_DYLIBS=NO
```

### 5. 几样专门的编译工具

> [!NOTE]
> 2026-12-04：kxbuild（1.0.2026120413）已经带上了 `momc`、`mapc`、`intentbuilderc`，仓库的 `heartbeat-latest` 分支改成了自己编模型、映射模型、Intent 和小组件，不再手写 Intent 类。下面是当时的做法。

工程里有 Core Data 模型（`.xcdatamodeld`）、映射模型（`.xcmappingmodel`）、Intent 定义（`.intentdefinition`），分别要 `momc`、`mapc`、`intentbuilderc` 来编：

```
ERROR Core Data models (.xcdatamodeld) (AltStore.xcdatamodeld) needs momc, which is not available on this host; remove it from the target or contact us target=SideStore
```

这三样我编的时候 kxbuild 还没带上，官方很快会上线。我的处理是不编它们：把模型、12 个映射模型、两个 `.intentdefinition` 和用到它们的小组件从 SideStore 的 target 里拿掉，编好的结果直接用官方 ipa 里的；代码里用到的 Intent 类，手写在 `AltStore/Intents/GeneratedIntents.swift` 里，本来该由 `intentbuilderc` 生成。

还有一样是素材：kxbuild 的 `actool` 把 `.xcassets` 传到服务器上编，编好再下载。SideStore 的图标素材有 6.5 MB，那次下载很慢，等了十几分钟没下完。只要主程序的话不用等它：素材编译失败不影响链接，主程序生成后就可以停掉构建，素材用官方的。

## 六、只换一个文件

上面几条一路改下来，自然就得出了最省事的做法：**只用源码编译主程序 `SideStore.app/SideStore`，把它换进同一个提交的官方 ipa**。界面、图标、数据模型、小组件、Frameworks 全是官方原件。这样有几个好处：

- 编不了、或者编得慢的东西（模型、Intent、素材）都不用编，直接用官方的。现在模型和 Intent 已经能编了，素材还是用官方的。
- 界面文件也是 Xcode 编好的官方版。我另外试过整个 App 自己编，storyboard 编出来的结果和官方不完全一样，有两处点进去会闪退，要改 storyboard 才好；只换主程序就绕开了这类问题。
- Bundle ID 不变，iloader 会把它当成官方 SideStore 处理：App ID、App Group、证书、配对文件都和官方流程一样。

换完以后和官方 ipa 逐个文件比对：184 个文件，只有主程序不同，Bundle ID 也一样。装的时候在 iloader 里不选内置的 SideStore，点 Import IPA，选这个 ipa，由 iloader 签名、安装。之后登录、连 LocalDevVPN、续签，都和官方版一样。

前提是主程序必须和同一个提交的官方 ipa 配对，不能换进别的版本。另外有几个已知的限制：

- 只验证过续签 SideStore 自己。用这个版本装别的 App、续签别的 App，还没有试过。
- 主程序里少了 `intentbuilderc` 本该生成的两个类，小组件和 Siri、快捷指令的配置可能不正常，没有试过。2026-12-04 起 Intent 类由 `intentbuilderc` 生成，这一条不再有。
- 设置里不要把后端切到 `libimobiledevice`，它已经编译时去掉了。`heartbeat-latest` 分支两个后端都编进去了，但心跳只加在默认的 `idevice` 里，`libimobiledevice` 后端和官方一样没有心跳，所以还是不要切。
- 不要在 SideStore 里更新 SideStore 自己，更新后会换回官方版。

## 七、放到 GitHub：一条命令编出 ipa

心跳版的代码和编译脚本放在 [iosxqpa/SideStore](https://github.com/iosxqpa/SideStore)，基于官方 nightly `0.7.0-20261027.1507+cd260851`。子模块停在上游的提交上，改动放在 `patches/` 里，由脚本应用到子模块的工作区。README 里写了改了哪些文件、各是为什么。

装好 kxbuild、激活授权后：

```bash
git clone --recursive -b heartbeat https://github.com/iosxqpa/SideStore SideStore-heartbeat
cd SideStore-heartbeat
./build.sh
```

产物是 `build/SideStore-heartbeat.ipa`。脚本依次做：检查工具和授权；下载官方 nightly ipa，核对 sha256、版本号和 Bundle ID；初始化子模块、应用补丁；解析 Swift 包，把下载的 `libem_proxy.a` 改弱符号；用 kxbuild 编主程序，不签名，主程序链接好就停（要等素材编完加 `--wait-actool`）；最后把主程序换进官方 ipa，再逐个文件比对，不是只有主程序不同、Bundle ID 不一致就报错。可以重复运行，第二次起是增量编译。

上面是这篇文章写的版本，在 `heartbeat` 分支。跟着 kxbuild 更新改过的版本在 `heartbeat-latest` 分支，clone 时把 `-b heartbeat` 换成 `-b heartbeat-latest`，不同之处见上面几条的说明和它的 README。

官方 nightly 的下载地址每出一个新版本就会被覆盖，覆盖后 sha256 对不上，脚本会停下。这时要自己找到 `0.7.0-20261027.1507+cd260851` 的官方 ipa，用 `OFFICIAL_IPA=<文件>` 指定。kxbuild 本身 Windows、Linux 都能用；这个脚本是 bash 写的，我只在 Linux 上跑过。

依赖会更新，以后哪天编不过了，也不用自己从头查：把报错交给 AI，让它用 kxbuild 接着修。上面这些问题，就是这么一条一条走过来的。

SideStore 是 AGPL-3.0 许可，这个仓库沿用。分发编出来的 ipa 时，要同时提供源码。

## 八、还能改得更多：续签认自己的 Bundle ID

心跳版只修了一个连接问题，其他行为和官方一模一样。既然能编，也就能改成自己要的样子。这一节讲另一种改法，这个版本不放出来，只讲怎么改。

**先说清楚：没有必要就不用改。** 用 iloader 装官方版（或上面的心跳版），续签本来就能用。下面的改法只适合想用自己已有的 Bundle ID、自己的证书，不想让 iloader 新注册 App ID、申请证书的情况。

### 为什么官方版做不到

SideStore 给自己续签时，找的 App ID 固定是 `com.SideStore.SideStore.<TeamID>`，不看手机上实际装的是哪个 ID。用 iloader 装的，ID 正好就是这个，能续。换成自己的 ID 装上，就对不上：它会去注册 `com.SideStore.SideStore.<TeamID>`，免费账号的 App ID 名额用完就失败；有名额也是给另一个 ID 下载描述文件，手机上那个照样过期。

用 SideStore 装的其他 App 也一样：「追加 TeamID」的勾选只在安装时有效，续签时回到默认值，装的时候没勾，续签就找不到。而 iOS 本身没有这个限制，只要求描述文件的 Bundle ID 和已装的 App 一致。

### 改哪里

续签逻辑只改一个文件 `SideStore/Core/Operations/PipelineOperations/FetchProvisioningProfilesOperation.swift`，三处：

- 找安装记录：续签、重签时，直接用这次操作的那条记录，不再按自定义 ID、重签 ID 去匹配（SideStore 自己匹配不上）。
- 能不能沿用已装的 ID：原来要求团队一致**并且** ID 里包含 TeamID，改成只要求团队一致。
- 扩展的 ID：原来直接用主 App 的 ID，改成主 App 的 ID 加上扩展自己的后缀。

改完后，App 装的是哪个 ID 就续哪个。第一次装别的 App 仍按原来的规则，要用自己的 ID，就打开自定义 App ID、不勾追加 TeamID。

工程里的 Bundle ID、团队，用 kxbuild 的工程设置改，编译时就按这些设置签名，不去改编好的包：

```bash
P=AltStore.xcodeproj
kxbuild project add-setting --project $P --target SideStore --key PRODUCT_BUNDLE_IDENTIFIER --value <你的 Bundle ID>
kxbuild project add-setting --project $P --target SideStore --key DEVELOPMENT_TEAM --value <你的 Team ID>
kxbuild project add-setting --project $P --target SideStore --key CODE_SIGN_ENTITLEMENTS --value kxbuild.entitlements
kxbuild project add-setting --project $P --target SideBackup --key CODE_SIGNING_ALLOWED --value NO
```

SideBackup 是打包在 SideStore 里、用到时由 SideStore 重签的另一个 App，所以不签。`kxbuild.entitlements` 是一个内容为空字典的文件：自己的描述文件里没有 App Groups，带着原来的 entitlements 会编译报错，而 `add-setting` 又不能设空值。

### 代价：没有 App Group

用自己的描述文件，就没有 iloader 自动配好的 App Groups 和增大内存上限。SideStore 取不到共享目录时，会改用自己的目录存数据库和登录数据，基本功能能用，但有一串连锁问题要一起改：

- 「已做过的清理」记在 App Group 里，记不下来就每次启动都重做，清空登录信息和证书。改成取不到共享目录时记在 Application Support 里。
- 长按用 SideStore 装的 App 会闪退，因为备份目录在 App Group 里，代码是强制解包。改成没有 App Group 时，菜单里不显示「备份」「停用」，对应的操作直接报错不执行。
- 小组件也没了。

还有几点要知道：第一份描述文件要自己准备，以后由 SideStore 续；自己编的包里没有 iloader 放进去的证书文件，要先在 SideStore 里导入 p12 并激活，再登录；第一次续签时，SideStore 会在 Apple 后台给这个 App ID 打开 App Groups 能力，不只是下载描述文件。上游较新的版本取不到 App Group 就直接报错，不再退回自己的目录，所以这种改法只能基于那之前的版本。

在我的测试里，这样改出来的版本用自己的 ID 续签自己、用自己的 ID 装别的 App 再续签，都成功了，没有新增 App ID，App 里的数据也还在。当然，这个版本同样要加上前面的心跳，否则在这台 iOS 16 上续签照样断。

## 最后

回头看，这次真正修 bug 的只有一个文件里七八十行的心跳；花时间的是编译，而编译卡住的地方，大多是一个只在 Mac 上编过的工程，在别的电脑上才暴露出来的默认假设。这些问题一条一条都有原因、有改法，交给 AI 用 kxbuild 跑、看、改、再跑，就能走通。

没有 Mac，也能编开源的 iOS 项目，也能把它改成自己要的样子。
