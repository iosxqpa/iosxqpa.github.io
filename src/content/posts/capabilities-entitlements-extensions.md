---
title: 能力、Entitlement 与扩展：侧载的 App 为什么装上了，有的功能却不能用
description: 自己签名、侧载 App 时，常见的情况不是装不上，而是装上之后小组件空白、推送收不到、VPN 起不来。这篇讲 Capability、Entitlement、App Extension 分别是什么，从后台勾选到手机上放行要经过哪几步，扩展为什么要单独算 App ID，免费账号会被挡在哪里，怎么查出一个项目到底需要哪些能力，以及少了能力和扩展 App 会怎样。
tags: [iOS开发, 没有Mac, iOS签名, Entitlement, Capability, App Extension, 描述文件, 侧载, 免费开发者账号, kxbuild]
publishedAt: 2026-11-30
series: SideStore 与 iOS 侧载
seriesOrder: 3
updatedAt: 2026-12-16
---

自己签名、侧载 App，最让人摸不着头脑的往往不是装不上，而是装上了：图标在，能打开，主界面也正常，可桌面小组件一片空白，推送一条都收不到，VPN 类的 App 点了连接没反应。这篇讲的就是这类困惑：签名这一套里的「能力」到底是什么，为什么同一个 App，换个人、换个账号签出来，功能就少了一块。

## 三个词各指什么

先把三个经常混着说的词分开。

**Entitlement** 是底层真实存在的东西，就是一组 key-value。它出现在三个地方：工程里的 `.entitlements` 文件、描述文件里的 `Entitlements` 字典，以及签名时嵌进二进制的那一份。

**Capability** 是 Apple 开发者后台和 Xcode 对 entitlement 的界面包装，也就是 App ID 页面上的勾选框、Xcode 里 Signing & Capabilities 那一栏。一个 capability 可能对应一个或多个 entitlement key，有时还对应 key 里的特定值。比如勾上 App Groups，写进 `.entitlements` 的是 `com.apple.security.application-groups`，值是一组 `group.xxx`；勾上 Network Extensions，写进去的是 `com.apple.developer.networking.networkextension`，值里写明要哪一种，例如 `packet-tunnel-provider`。

所以签名报错经常用两种说法报同一件事，一种说描述文件里没有 Network Extensions 这个 capability，另一种说没有 `com.apple.developer.networking.networkextension` 这个 entitlement，说的是同一个缺口。还要注意，值和 key 一样重要：同一个 `networkextension` key，值是 `packet-tunnel-provider` 时可以自助开启，值是 `content-filter-provider` 时就要向 Apple 申请。

**Extension**（App Extension）是另一回事。它是独立的可执行单元，在工程里是单独的一个 target，产物是 `.appex`，有自己的 Bundle ID，也有自己的 entitlements。小组件、通知扩展、VPN 隧道都属于这一类。

## 一条链：从后台勾选到手机上放行

一个能力从「申请」到「能用」，要经过六个时刻。开发前，在开发者后台给 App ID 勾选 capability，这一步才是真正的申请。生成描述文件时，Apple 把这个 App ID 当时已经启用的 capability 拍一张快照，写进描述文件的 `Entitlements` 字典。写代码时，在 `.entitlements` 里声明要用哪些。编译签名时，把 entitlements 嵌入二进制，并检查是否在授权范围内。安装时，手机再校验一次二进制和随包的 `embedded.mobileprovision` 是否对得上。运行时，内核和系统框架依据 entitlement 决定放不放行。

大部分签名故障都可以归到两条规则上。第一条，**描述文件是快照，不是实时查询**：后台改了 capability，必须重新生成、重新下载描述文件，否则手里用的还是旧快照。第二条，**签名校验的是子集关系**：二进制申请的 entitlements 必须全部落在描述文件授权的范围内，多一项都签不过。

## 扩展：每个 extension 是独立的一套

Extension 是独立进程、独立沙盒，Bundle ID 也独立，而且必须是主 App 的子级，例如主 App 是 `com.example.app`，小组件是 `com.example.app.widget`。直接的后果是：一个 App 带 N 个扩展，就是 N+1 个 Bundle ID；只要用到 capability，就要 N+1 个显式 App ID、N+1 份描述文件。

每个扩展还要自己声明 entitlements。最常见的情形是主 App 和小组件共享一个 App Group：两边的 `.entitlements` 都要写，两个 App ID 都要勾。原因很简单，小组件进程读不到主 App 的沙盒，App Group 是两者之间唯一的共享通道。

想知道一个工程里有哪些扩展，可以直接在工程文件里找 target 类型和打包进去的 `.appex`：

```bash
grep -E 'productType = "com.apple.product-type' <工程>.xcodeproj/project.pbxproj | sort -u
grep -oE '[A-Za-z0-9_]+\.appex' <工程>.xcodeproj/project.pbxproj | sort -u
```

扩展有两种写法。传统的 app extension，productType 是 `com.apple.product-type.app-extension`，扩展点写在 `Info.plist` 的 `NSExtensionPointIdentifier`；较新的 ExtensionKit，productType 是 `com.apple.product-type.extensionkit-extension`，扩展点写在 `Info.plist` 的 `EXAppExtensionAttributes.EXExtensionPointIdentifier`。查的时候两种都要看。

## 三类容易混为一谈的「能力」

平时说「这个 App 需要定位能力」「需要后台能力」，其实说的是三种完全不同的东西，批准的人、声明的位置、出错的样子都不一样：

| | 谁批准 | 声明在哪 | 出问题时 |
|---|---|---|---|
| Entitlement | Apple，签名时就锁定 | `.entitlements` | 签不出来，或装不上 |
| 隐私权限 | 用户，运行时弹窗 | `Info.plist` 的 `NSxxxUsageDescription` | 能装能跑，调用时被拒 |
| Background Modes | 不需要批准 | `Info.plist` 的 `UIBackgroundModes` | 后台行为不生效 |

只有第一类需要描述文件授权，所以只有第一类会出现在签名报错里。相机、定位、麦克风这些属于第二类，和签名无关，免费账号签的 App 一样能用。后两类虽然不会在签名时报错，但写漏了功能照样会坏，查一个项目需要什么时不要漏掉。

## 免费账号会被挡在哪里

用普通 Apple 账号、不加入付费的 Apple Developer Program，也能编译、签名、装到自己手机上，这正是 iloader、SideStore 这类侧载工具的基础。但一个功能要能用，要过三道门。

第一道门：这个功能需不需要 capability。大多数功能不需要。网络请求、本地通知、相机相册定位（写好用途说明即可）、本地存储和 App 自己的 keychain、微信或 GitHub 这类第三方登录、音视频播放、WebView、后台音频播放，都不用在后台勾任何开关。一个纯本地工具、一个联网客户端、一个游戏，免费账号完全能跑起来。

第二道门：账号类型拿不拿得到。Apple 的能力对照表里，免费账号能在 App ID 上开的只有 9 项：App Groups、Keychain Sharing、Background Modes、Data Protection、HealthKit、HomeKit、Maps（不含路线规划）、已经废弃的 Inter-App Audio，以及给智能硬件配网的 Wireless Accessory Configuration。表外还有个别能力免费账号也能开，比如 iloader 装 SideStore 时会打开的增大内存上限。其余的 Xcode 会直接报个人开发团队不支持。常用的里面拿不到的有：服务器推送（极光、FCM 这类第三方推送在 iOS 上最终也走 APNs，一样不行）、iCloud 和 CloudKit、Associated Domains（也就是 Universal Links 和网站密码自动填充）、通过 Apple 登录、内购、Apple Pay、Game Center，以及 Personal VPN 和 Network Extensions，后两项是 VPN、代理类 App 的主功能。

第三道门：App ID 类型允不允许。推送、iCloud、App Groups、通过 Apple 登录、内购、HealthKit、Apple Pay、Personal VPN 这些能力强制要求显式 App ID，通配符 App ID（形如 `com.example.*`）用不了。对免费账号来说这道门无所谓，因为免费账号本来就创建不了通配符 App ID，每装一个 App 都是拿它确切的 Bundle ID 注册一个显式 App ID。

再叠加上免费账号的配额：同时最多持有 10 个 App ID，每个从创建起 7 天后过期，没有删除入口，只能等。扩展要单独算 App ID，于是带小组件的 App 一装就吃掉两个。小组件的情况最绕：App Groups 免费账号能开，但 group 名全苹果唯一，作者的 `group.xxx` 已经被作者注册了，签名时只能在自己的团队下另注册一个。SideStore 这类工具就是这么做的：注册一个「原 group 名 + 你的 Team ID」的新 group，签进主 App 和扩展，再把新名字写进 `Info.plist` 的 `ALTAppGroups`。可大多数 App 在代码里写死了原来的 group 名，拿这个名字去取共享目录，取到的是空，小组件读不到主 App 的数据，装上了也显示不出内容。少数作者为重签做了准备，先读 `ALTAppGroups`，读不到才用自己的 group，这样的小组件就能正常显示；完全不依赖主 App 数据的小组件也不受影响。再加上配额紧，侧载工具普遍提供「移除 App 扩展」选项，免费账号下一般建议打开：省配额，而且留着多半也是坏的。侧载工具给 Bundle ID 加后缀同样会吃配额，每个新后缀就是一个新的显式 App ID。

还有一个表里看不出来的后果：重签别人的 App 时，App ID 前面的 Team ID 会换成自己的。原来绑定原开发者 Team ID 的东西，比如 Universal Links 的关联文件、共享 keychain 访问组，就对不上了。

所以免费账号的墙不在能不能装上，而在装上之后哪些功能是坏的：推送、Universal Links、iCloud、通过 Apple 登录这几样一定坏，小组件多半因为 group 名对不上而空白。

### 拿到一份 entitlements，怎么判断免费账号签不签得了

`.entitlements` 里写的是 key，能力对照表里写的是 capability 的名字，要先把两者对上。比如 StosVPN 的主程序：

```xml
<key>com.apple.developer.networking.vpn.api</key>
<array>
    <string>allow-vpn</string>
</array>
<key>com.apple.developer.networking.networkextension</key>
<array>
    <string>packet-tunnel-provider</string>
</array>
```

第一步，查每个 key 对应哪个 capability。Apple 的 [Entitlements 文档](https://developer.apple.com/cn/documentation/bundleresources/entitlements)给每个 key 单独一页，地址是 `https://developer.apple.com/cn/documentation/bundleresources/entitlements/<key>`，也可以在总页里搜 key 再点进去。页面的 Discussion 一节一般有一句「To add this entitlement to your app, enable the Personal VPN capability in Xcode」，这里写的就是 capability 的名字。少数页面没有这句，比如 App Groups，就看页面标题。上面两个 key 分别对应 Personal VPN 和 Network Extensions。

第二步，拿 capability 的名字去查[能力对照表](https://developer.apple.com/cn/help/account/reference/supported-capabilities-ios/)的最后一列「Apple Developer」，这一列就是免费账号。打了勾的能开，空着的开不了。Personal VPN 和 Network Extensions 在这一列都是空的，所以这份 entitlements 免费账号签不了。只要有一个 key 落在空格里，整份就签不了。

免费账号能开的那几项，对应的 key 是：

| capability | key |
|---|---|
| App Groups | `com.apple.security.application-groups` |
| Keychain Sharing | `keychain-access-groups` |
| Data Protection | `com.apple.developer.default-data-protection` |
| HealthKit | `com.apple.developer.healthkit` |
| HomeKit | `com.apple.developer.homekit` |
| Inter-App Audio | `inter-app-audio` |
| Wireless Accessory Configuration | `com.apple.external-accessory.wireless-configuration` |
| Background Modes | 没有 key，写在 `Info.plist` 的 `UIBackgroundModes` |
| Maps | iOS 上没有 key，`com.apple.developer.maps` 只用于 macOS |
| Increased Memory Limit（表外） | `com.apple.developer.kernel.increased-memory-limit` |

免费账号开不了的，常见的排在前面：

| key | capability | 用来做什么 |
|---|---|---|
| `aps-environment` | Push Notifications | 服务器推送，极光、FCM 这类第三方推送也走它 |
| `com.apple.developer.icloud-services`、`com.apple.developer.icloud-container-identifiers`、`com.apple.developer.icloud-container-environment`、`com.apple.developer.ubiquity-kvstore-identifier` | iCloud | iCloud 文档、CloudKit、键值存储 |
| `com.apple.developer.associated-domains` | Associated Domains | Universal Links、网站密码自动填充 |
| `com.apple.developer.applesignin` | Sign in with Apple | 通过 Apple 登录 |
| `com.apple.developer.authentication-services.autofill-credential-provider` | AutoFill Credential Provider | 密码管理器给系统提供自动填充 |
| `com.apple.developer.devicecheck.appattest-environment` | App Attest | 向服务器证明请求来自正版 App |
| `com.apple.developer.in-app-payments` | Apple Pay | Apple Pay 付款 |
| `com.apple.developer.pass-type-identifiers` | Wallet | 读写钱包里的卡券 |
| `com.apple.developer.game-center` | Game Center | 排行榜、成就 |
| `com.apple.developer.networking.vpn.api` | Personal VPN | 创建系统 VPN 配置 |
| `com.apple.developer.networking.networkextension` | Network Extensions | VPN 隧道、代理、内容过滤 |
| `com.apple.developer.networking.wifi-info` | Access WiFi Information | 读取当前 Wi-Fi 的信息 |
| `com.apple.developer.networking.hotspotconfiguration` | Hotspot Configuration | 在 App 里配置、加入 Wi-Fi |
| `com.apple.developer.networking.multipath` | Multipath | Multipath TCP，在 Wi-Fi 和蜂窝之间平滑切换 |
| `com.apple.developer.networking.slicing.appcategory`、`com.apple.developer.networking.slicing.trafficcategory` | 5G Network Slicing | 5G 网络切片 |
| `com.apple.developer.nfc.readersession.formats` | NFC Tag Reading | 读 NFC 标签 |
| `com.apple.developer.siri` | Siri | 处理 Siri 请求 |
| `com.apple.developer.push-to-talk` | Push to Talk | 对讲机式通话 |
| `com.apple.developer.group-session` | Group Activities | SharePlay |
| `com.apple.developer.weatherkit` | WeatherKit | 天气数据 |
| `com.apple.developer.kernel.extended-virtual-addressing` | Extended Virtual Addressing | 更大的虚拟地址空间 |
| `com.apple.developer.family-controls` | Family Controls | 屏幕使用时间、家长控制 |
| `com.apple.developer.classkit-environment` | ClassKit | 和「课业」App 共享数据 |
| `com.apple.developer.coremotion.head-pose` | Head Pose | 空间音频跟着 AirPods 转头 |
| `com.apple.developer.spatial-audio.profile-access` | Spatial Audio Profile | 用个性化空间音频 |
| `com.apple.developer.sensitivecontentanalysis.client` | Sensitive Content Analysis | 识别图片、视频里的裸露内容 |
| `com.apple.developer.journal.allow` | Journaling Suggestions | 日记建议 |
| `com.apple.developer.matter.allow-setup-payload` | Matter Allow Setup Payload | 添加 Matter 设备 |
| `com.apple.developer.media-device-discovery-extension` | Media Device Discovery | 让系统发现第三方投放设备的扩展 |
| `com.apple.developer.on-demand-install-capable` | On Demand Install Capable | App Clip（轻 App） |

内购（In-App Purchase）在对照表里免费账号那一列也是空的，但 Entitlements 文档里没有它的 key。

签不了不等于装不上。侧载工具、用通配描述文件签名时，签不进去的 entitlement 会被去掉，App 照样装得上，只是对应的功能没了。StosVPN 的主功能就在 Network Extension 里，去掉之后只剩一个界面，等于用不了。去掉之后会坏到什么程度，见后面「少了能力和扩展，App 会怎样」。

## 付费账号：大多数能力自助开启

付费账号下，绝大多数 capability 在后台勾一下立即生效，不用等人审：App Groups、推送、iCloud、通过 Apple 登录、HealthKit、Personal VPN，以及值为 `packet-tunnel-provider` 的 Network Extensions。要提交表单、等 Apple 人工批准的只是少数，例如 CarPlay、非调试用途的 Family Controls、Local Push Connectivity（`app-push-provider`）、内容过滤（`content-filter-provider`）、Hotspot Helper。

VPN 类 App 常被误以为要申请。Apple 技术支持在开发者论坛明确说过，Packet Tunnel Provider 没有审批流程，任何付费开发者都能在 App ID 上勾 Network Extensions 再选 Packet Tunnel。它属于「受限但不受管」的一类：必须由描述文件授权，但自助就能拿到。macOS 上走 Developer ID 分发时，要用带 `-systemextension` 后缀的变体值。

另外，一些命令行工具和自动化接口列出的 capability 清单只是它支持的子集，不是 Apple 的全集，推送、iCloud、Associated Domains、Network Extensions 这类常常不在里面。App Store Connect API 的 `CapabilityType` 枚举本身就长得多。需要额外参数的能力（App Groups 要选 group，iCloud 要选 container，Apple Pay 要选 merchant id）和要审批的能力，在自动化接口里本来就不好表达。清单里没有，不代表那个能力不存在或开不了，以开发者后台网页为准。证书、App ID、描述文件都可以直接在网页上创建，不需要 Xcode，也不需要 Mac。

## 怎么查一个项目需要哪些能力

最省事的办法是让构建工具报。kxbuild（一个跨平台编译 iOS 的工具）在 planning 阶段就会把每个 target 的 entitlements 和描述文件做对比，按 target 分开列出缺什么，不用等编译完。它在 Windows、Linux 上都能用，排查时这就是最直接的清单。

第二个办法是找出工程里所有的 `.entitlements` 文件：

```bash
find . -name "*.entitlements" -not -path "*/Pods/*" -exec sh -c 'echo "=== $1"; cat "$1"' _ {} \;
```

这里有两个坑。一是要找所有 target 的，不只是主 App，同一个工程里不同 target 的内容可能不一样。二是文件路径可能是变量，例如 `CODE_SIGN_ENTITLEMENTS = "$(TARGET_NAME)/$(TARGET_NAME).entitlements"`，直接在工程文件里搜看不到实际路径。

第三个办法是看手上的描述文件授权了什么。描述文件是 CMS 签名包着的一个 plist，任何平台都能拆开：

```bash
openssl smime -inform der -verify -noverify -in profile.mobileprovision
```

把里面的 `Entitlements` 和上一步找到的需求对照，就知道缺哪些。顺便还能确认描述文件的类型：`get-task-allow` 为真是 development；有 `ProvisionedDevices` 说明带设备白名单；`ProvisionsAllDevices` 为真是企业 In-House。

最后别忘了 `Info.plist`。`UIBackgroundModes` 和各个 `NSxxxUsageDescription` 不会出现在任何签名报错里，只能自己翻。

## 三个开源项目的实际情况

拿三个开源项目看一下。pixez-flutter 有主程序 Runner 和一个 WidgetKit 小组件 TinkerExtension，两个 target 共享同一个 App Group，要 2 个 App ID。Mornye 有 Runner、一个 WidgetKit 小组件 PlayerWidget，还有一个用 ExtensionKit 写的 LinkNowPlaying（扩展点是 `com.apple.nowplaying.remote-media`），三个 target 用同一个 App Group，要 3 个 App ID。StosVPN 有主程序和一个 Packet Tunnel Provider 扩展 TunnelProv，两个 target 都要 Network Extensions，Personal VPN 只有主程序要，App ID 是 2 个。三个项目都必须用显式 App ID，App ID 的数量正好等于 target 的数量。

想把这类项目换成自己的标识签名，工程写法差别很大。Mornye 把 group 名做成变量 `$(PLAYER_WIDGET_APP_GROUP)`，三份 entitlements 都引用它，换成自己的 group 只改一处。StosVPN 更进一步，提供了 `CodeSigning.xcconfig.sample`，复制成 `CodeSigning.xcconfig`，填上自己的 Team 和 Bundle ID 前缀即可，完全不碰工程文件。反过来，如果 group 名在代码里硬编码了好几处，换的时候就只能逐个去找。

## 少了能力和扩展，App 会怎样

能力签不进去、扩展被移除之后，系统的行为是固定的：取 App Group 目录返回空，读写共享 keychain 组返回 -34018，注册推送报缺少 `aps-environment`，初始化 CloudKit 直接抛异常；被移除的扩展，入口就不出现。但 App 最后是照常用、少一个功能、用到某处崩，还是一打开就崩，是作者的代码决定的。同一项能力，在这个 App 里可有可无，在那个 App 里是启动的前提。

pixez-flutter 属于处理得当的一类。它的 App Group 只用来给小组件共享插画数据，代码里取不到共享目录就跳过。不签名编译、再用通配描述文件签名，两个 bundle 都没有 App Group，主 App 一切正常；小组件能加到桌面，但是黑的，点一下只会打开 App 首页。把小组件扩展整个删掉，App 照常用，只是没有小组件。

反过来的写法也很常见：把数据库放在 App Group 目录里、启动时就打开；用强制解包处理取不到共享目录的情况；登录令牌存在共享 keychain 组里，读不到就一直退回登录页。这类 App 少了能力，轻则某个功能一用就崩，重则打开就闪退。还有一类 App 的主功能本身就在扩展里，比如 VPN、输入法、广告拦截，去掉扩展后只剩一个设置界面。

所以拿到一个项目，先查清它要哪些能力，再到源码里搜对应的调用，比如 `containerURL(forSecurityApplicationGroupIdentifier`、`kSecAttrAccessGroup`、`CKContainer`、`registerForRemoteNotifications`，看取不到时怎么处理、是不是一启动就调用。读代码只能估计，最准的还是装上把每个功能点一遍，同时看设备日志里有没有缺少 entitlement 的报错。

## 暂时签不了的时候

如果只想先确认 App 本体能编、能跑，不必一开始就把所有 App ID 配齐。用 kxbuild 编译时传 `-D CODE_SIGNING_ALLOWED=NO`，编译阶段不签名，也就不拿工程里的 `.entitlements` 去和描述文件比对；编出来再用 kxsign（kxbuild 工具链里的签名工具）签名，它按 Bundle ID 给每个 bundle 挑描述文件，entitlements 只写描述文件里有的。用一份通配描述文件签，主 App 和所有扩展都能签上、装上，但工程要的能力会被悄悄丢掉，不报错。

不想要某个扩展，就在签名前把它从包里删掉，侧载工具里的「移除 App 扩展」做的就是这件事。kxsign 的 `--strip-unsignable` 只移除找不到匹配描述文件的扩展，有通配描述文件时一个都不会移除。代价是相应的功能没了，小组件空白、VPN 隧道起不来，会坏到什么程度看上一节。适合先把主体跑通，再回头补能力。

说到底，签名这一套里真正起作用的是 entitlement：后台的勾选框是它的开关，描述文件是它的授权快照，扩展是另一个要单独授权的身份。功能坏了，先看它属于哪一类能力，再看是哪一道门挡住的，比反复重签有用得多。

## 参考

- [Apple Developer Forums: Do I need to request Packet Tunnel Provider entitlement from Apple?](https://developer.apple.com/forums/thread/816045)
- [Apple Developer Forums: Network Extension Framework Entitlements](https://developer.apple.com/forums/thread/67613)
- [Apple Developer Forums: How to get approval for content-filter entitlement](https://developer.apple.com/forums/thread/835776)
- [Supported capabilities (iOS)](https://developer.apple.com/help/account/reference/supported-capabilities-ios/)
- [Entitlements](https://developer.apple.com/cn/documentation/bundleresources/entitlements)
- [App Store Connect API: BundleIdCapability](https://developer.apple.com/documentation/appstoreconnectapi/bundleidcapability)
- [会员资格对比](https://developer.apple.com/cn/support/compare-memberships/)
