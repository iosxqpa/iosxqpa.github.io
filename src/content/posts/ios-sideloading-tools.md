---
title: iOS 侧载工具的分类、原理和限制，以及装 SideStore 最容易卡住的地方
description: 不经过 App Store 把 App 装进 iPhone，有 AltStore、SideStore、Sideloadly、LiveContainer、TrollStore 等工具。这篇讲它们各自怎么解决「安装」这一步、免费 Apple 账号的墙在哪、过期怎么续，以及装 SideStore 时最常卡住的两处：LocalDevVPN 的 IP 和 Anisette 登录。没有 Mac 也能走，Windows、Linux 都能用。
tags: [iOS侧载, SideStore, AltStore, LiveContainer, iloader, LocalDevVPN, Anisette, 免费Apple账号, iOS签名, 没有Mac]
pubDatetime: 2026-11-30
series: SideStore 与 iOS 侧载
seriesOrder: 1
---

配套视频讲的是 SideStore 在一些 iOS 16 的手机上为什么会报 InvalidVPN、怎么修好。这篇往前退一步：不经过 App Store 往 iPhone 上装 App，现在有哪些工具，它们各自靠什么原理，免费账号能用到什么程度，以及装 SideStore 时视频里只点到的那几个卡点。

## 签名手机能做，安装不能

理解所有侧载工具，先要分清两件事：签名和安装。签名是用私钥给 App 签上名、配一份描述文件，是纯计算，手机的 CPU 完全够用。安装是把签好的包真正写进系统、注册成一个 App，这一步正常情况下手机自己做不了。

iOS 上装一个不是来自 App Store 的 App，必须经过 `lockdownd` 里的 `installation_proxy` 服务。这个服务只接受受信任电脑的请求，通道是 USB 上的 usbmuxd 协议或 Wi-Fi 同步。手机上的普通 App 都在沙盒里，没有权限调用它去装别的 App。这是 iOS 的核心安全边界：如果 App 能随便装 App，App Store 的审核就没有意义了。

所以电脑在侧载里的作用从来不是签名，而是安装。下面这些工具的区别，基本就是各自怎么解决「安装」这一步。

## 免费 Apple 账号的那堵墙

大部分侧载工具用的是你自己的 Apple 账号做开发签名，免费账号就行，因此都受同一套限制。描述文件 7 天过期，到期后图标还在，点开就闪退。App ID 最多 10 个，每个从创建起算 7 天后自动腾位，是滚动的，不是每周一清零。设备最多 3 台，同样滚动过期。每台设备同时最多装 3 个 App，卸载一个就能装新的，但卸载不会退还 App ID 的名额。开发证书最多 2 张，满了工具会让你吊销旧的，被吊销那张签过的 App 全部失效。推送、iCloud、Universal Links 这类能力，免费账号拿不到。

这些限制里，登记设备、创建 App ID、申请证书、生成描述文件、重签、安装，工具都会替你自动做掉，不需要你去开发者网站上一项项点。你自己要做的是：电脑第一次连手机时在手机上点「信任」；装好后到「设置 → 通用 → VPN 与设备管理」里信任开发者，这时手机必须联网；再准备一个账号。建议专门注册一个只用来签名的账号，配额和证书都是按账号算的，会和主账号互相挤占。

证书和描述文件如果想自己管，或者以后要上架，可以用 AppUploader（开心上架）：申请证书、生成描述文件、上传 ipa 都在它里面，Windows、macOS、Linux 都有，不用 Mac。

## 第一类：用你的账号签名，再想办法装进去

**AltStore Classic** 是最早的一批。手机上的 AltStore 没有权限装 App，就把活派给电脑上的 AltServer，所以电脑是长期依赖：电脑醒着、和手机在同一个 Wi-Fi、AltServer 在跑，才能续签。

**SideStore** 是 AltStore 的分支，目标是只有第一次需要电脑。它让手机假装成那台电脑：`minimuxer` 在沙盒里复刻 usbmuxd 协议，LocalDevVPN 在手机上建一条本地回环隧道，手机就像是被一台电脑连着，自己跟自己的 `lockdownd` 说话。第一次之所以还要电脑，是因为 `lockdownd` 要求先和一台真正受信任的电脑配对，生成一份配对文件，之后 SideStore 拿着这份文件冒充那台电脑。配对文件会失效：系统更新、重置设备，甚至无缘无故，失效后要回电脑重新生成。

**iloader** 是装 SideStore 时常用的电脑端工具。选好设备、登录账号，它会登记设备、申请证书、注册 App ID、建好 App Group、打开增大内存上限，把 SideStore 装上，再把配对文件放进去。它只认自己申请的证书，同一台电脑、同一个账号会复用那一张，不能导入已有的 p12。

**Sideloadly** 是闭源免费的桌面工具，有 Windows 和 macOS 版，每次都插 USB 装，没有自动续签。它的高级选项最多：改 Bundle ID、改 App 名称、调低最低系统版本、移除 App 扩展、注入 dylib 和 framework、用 p12 签名，对改过的 ipa 支持最好。

**Feather、ESign、Scarlet** 这一类在手机上签名，不用电脑，但一般要你自己提供 `.p12` 证书，等于先得有开发者账号。宣传「无限 App」的多半用的是企业证书，企业证书会被 Apple 吊销，吊销时装过的 App 一起失效，不要依赖。

## 第二类：绕开安装，或者走官方通道

**LiveContainer** 不是安装器，是一个容器。它不真正安装目标 App，而是把 App 的二进制当成自己的一部分加载起来，系统眼里只有一个 App、一个 App ID，于是绕过了 3 个 App 和 10 个 App ID 的限制，续签对象也从 N 个变成 1 个。但它自己是个 ipa，得先用别的工具装进去；官方有单独的版本，也有内置 SideStore 的版本。它要求 iOS 15 以上，多任务要 16 以上。代价也很硬：App 扩展完全不支持，所以 Widget 不存在；远程推送不可用；权限是全局的，一个容器里的 App 申请了相机，其他的也共享；容器之间没有沙盒隔离，一个 App 能读到其他 App 的数据。官方还特别提醒过，闭源的第三方构建能拿到容器里所有 App 的数据，包括登录凭据。

**TrollStore** 走的是系统签名校验的漏洞，装上永久有效，不过期、不需要 Apple 账号。可它只支持 iOS 14.0 beta2 到 16.6.1、16.7 RC 和 17.0，新机没法降级回去，这条路对大多数人已经关上了。

**AltStore PAL** 是 Apple 在欧盟按 DMA 开放的替代应用市场，App 经过 Apple 公证，不过期，但仅限欧盟。

## 过期之后怎么续

所谓续签，是向 Apple 要一份新的描述文件，再装进手机。我在 SideStore 上看到的是：续签只换描述文件，不重装 App，数据都在；手机上会留下新旧几份描述文件，以最晚到期的那份为准。

各工具在这件事上差别很大。Sideloadly 不管，7 天一次接线重装。AltStore Classic 半自动，电脑是硬依赖。SideStore 设计上会在后台周期性续签，但实际受 iOS 后台调度限制，常常要打开 App 手动点；加上配对文件会失效，说「理论上自动」更准确。LiveContainer 只续容器本身，里面的 App 跟着一起活。TrollStore 不过期。付费开发者账号的描述文件有效期是一年。

三个问题各有解法，可以叠起来用：多设备、多工具互相吊销证书，就共享同一张证书；只能装 3 个 App，就用 LiveContainer；续签不想开电脑，就用 SideStore。共享证书有个顺序不能反：在新工具里先导入证书，再登录账号。反过来先登录，工具发现一张自己没有私钥的证书，会弹窗让你吊销，一点下去，用那张证书签的设备就全废了。

## 手里有源码怎么走

这些工具吃的是 `.ipa`，签名由它们自己做，你不用准备证书。ipa 本质是一个 zip，里面一个 `Payload` 目录，放着编译出来的 `.app`。流程是：源码编译出 `.app`，打包成 ipa，不签名也行，交给工具用你的账号重签、装机。编译这一步没有 Mac 可以用 kxbuild，Windows、Linux 都能用。

有几个细节值得提前知道。Flutter App 要编 Release，Debug 版不连电脑打不开。App 名称用英文，SideStore 的文档说名称里有非 ASCII 字符时注册 App ID 会失败。App 扩展每个都要占一个 App ID，免费账号下 10 个很快就用完，一般要移除扩展。

另外，AltStore 和 SideStore 默认会改写 Bundle ID。SideStore 是在原来的后面加上 Team ID，注册成一个新的 App ID，这样不会和 App Store 上的同名 App 冲突，但要占一个名额。以 Bundle ID 为锚点的东西也会对不上：App 写死的共享 keychain 访问组读写失败，表现是登录态存不住；Universal Links 失效，点链接只会在浏览器里打开。SideStore 可以在 Settings → User Customizations 里打开 Customize AppID，安装时取消勾选 Append Team ID，沿用已有的 ID。但要注意，官方版续签时只认追加了 Team ID 的那种，装的时候不追加，续签就找不到。

## 装 SideStore：先看一遍教程

怎么装，推荐 B 站上 UP 主张大帆分享的「[LiveContainer+SideStore 安装新方法！让 iPhone 无限安装 iPA](https://www.bilibili.com/video/BV1UNyRzYEdx)」，跟着做一遍就能装上。下面只补两个最容易卡住的地方，以及几个零碎的坑。

## 卡点一：LocalDevVPN 的两个 IP

SideStore 装 App、续签之前，要先打开 LocalDevVPN，点 Connect。LocalDevVPN 在 App Store 上，大陆区没有，要用其他地区的账号下载。

LocalDevVPN 的设置里有两个 IP，最容易混。**Tunnel IP** 是手机自己在隧道网卡上的地址，也就是 SideStore 发请求时的来源，默认 `10.7.1.1/32`。**Device IP** 是哪些地址走这条隧道，是一段范围，默认 `10.7.0.1/32`。LocalDevVPN 会把进隧道的每个包的来源和目的地址对调再放回去，于是手机以为是另一台机器在连自己。

SideStore 里还有一个 Device IP，在 Settings → Connection Config，填的是要去连的那个具体地址，空着就从隧道的路由里自己找。这里要填 LocalDevVPN 那段 Device IP 范围里的地址，不是 Tunnel IP。Tunnel IP 是手机自己，填了它，关掉 Use Local VPN 时点 Confirm 也会显示能连上，但真正连接时会被 iOS 拒绝，报 `Operation not permitted`。

先用默认值试。默认连不上的话，这样改：LocalDevVPN 里 Settings → Device IP 改成 `10.7.0.0/24`，保存，重新连接；然后到 SideStore 的 Connection Config，关掉 Use Local VPN，Device IP 填 `10.7.0.1`，点 Confirm，显示 Reachable 就对了。VPN 重连之后，回来再点一次 Confirm，确认还是 Reachable。

为什么默认值会不通？我抓包看到，LocalDevVPN 1.3.0 把 Device IP 同时当成了「VPN 服务器地址」，发往这个地址的包走了 Wi-Fi，没有进隧道。改成 `/24` 以后，走 Wi-Fi 的变成了段首的 `10.7.0.0`，`10.7.0.1` 就进隧道了。可 SideStore 自动找地址时，只取网段开头的 `10.7.0.0`，正好是走 Wi-Fi 的那个，所以要手动填 `10.7.0.1`。这套设置只在我一台手机上测过，别的手机未必需要改。

## 卡点二：登录前先换 Anisette 服务器

SideStore 登录 Apple 账号时要带一份 anisette 数据。它可以在手机上自己生成（On-Device Anisette），也可以向 anisette 服务器要。手机上生成的那种模拟的是 Android 版，可能用不了；社区从 2026 年 10 月起改用 Mac、Windows 的 anisette 服务器。

顺序是先换服务器，再登录。到 Settings → Anisette Servers 里换一个服务器；如果 On-Device Anisette 开着，先在 Settings → User Customizations 里把它关掉。然后到 Settings → Sign in with Apple ID 登录：输入账号密码，验证方式选 Apple Devices，输入验证码。官方版在我这台手机上用 `new.ani.sidestore.io` 登录成功。

换成第三方 anisette 服务器意味着要连别人的服务器，但账号密码只发给 Apple。

## 其他几个零碎的坑

用 iloader 选设备时，手机要设锁屏密码，否则会报 `MissingValue`，设备选不上；配对文件放好之后可以再关掉。iloader 提示证书达到上限时，弹窗默认勾的是全部证书，直接点 Continue 会把它们全吊销，应该点 Cancel，或者展开列表只留要吊销的那张。报 `Not enough available app IDs` 时，证书可能已经先多申请了一张，名额不够就先别走这一步。

LiveContainer 内置的 SideStore 只在第一次启动时自动读配对文件，以后再放新的不会自动读，要在 SideStore 里手动导入。在 SideStore 里从文件安装 ipa，弹出确认框后尽快点确认，停得太久会报找不到文件，重新选一次就好。

## 报 InvalidVPN 怎么办

一些 iOS 16 的设备可能会遇到 InvalidVPN：登录正常，连接也正常，一装 App 或续签就被手机断开。名字里虽然有 VPN，但这只是 SideStore 对这类错误的归类，不代表 VPN 不通；同一份日志里，连上手机、向 Apple 要描述文件都是成功的。

原因是缺心跳：手机对走网络连进来的「电脑」会定期确认它还在，SideStore 没有回应，一开新的服务就被断开。同样是 iOS 16，有的手机不会遇到。查的过程、改法和怎么编出来，见另一篇「让 AI 用 kxbuild 改编 SideStore」。

## 风险

这些工具都要用你的 Apple 账号调开发者接口，再说一次，最好用一个专门签名的账号。它们共用同一类登录通道，2026 年 10 月起出现过 `-80045`：Apple 在校验密码之前就批量拒绝这类登录，改密码也没用，所有依赖 Apple 账号登录的工具会同时失效。企业证书方案随时可能被吊销。闭源的第三方构建，尤其是容器类，能看到里面所有 App 的数据。

## 小结

签名手机能做，安装不能，侧载工具的复杂度全从这里来。免费账号的墙不在「能不能装上」，而在 7 天、3 个 App、10 个 App ID，以及装上之后推送、Universal Links 这些能力用不了。SideStore 让手机自己当自己的电脑，只有第一次需要电脑；装它的时候，记住两件事：SideStore 里填的是 Device IP 那一段里的地址，不是 Tunnel IP；登录前先换 Anisette 服务器。这些都不需要 Mac。
