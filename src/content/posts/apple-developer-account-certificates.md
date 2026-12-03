---
title: 没有 Mac，也能弄懂 iOS 的开发者账号、证书和描述文件
description: 免费账号为什么 7 天就过期、证书为什么会被吊销、描述文件里到底装了什么，以及没有 Mac 时怎么申请证书、怎么把 App 传上 App Store。
tags:
  - iOS开发
  - 没有Mac
  - 开发者账号
  - iOS证书
  - 描述文件
  - iOS签名
  - 侧载
  - App上架
  - AppUploader
  - kxbuild
publishedAt: 2026-11-30
series: SideStore 与 iOS 侧载
seriesOrder: 2
updatedAt: 2026-12-03
---

SideStore、iloader 这些侧载工具登录 Apple 账号之后，会自己去申请证书、注册 App ID、生成描述文件，用的人几乎不用管。可一旦出问题，比如 App 用了一周突然打不开、换了个工具登录以后旧 App 全闪退、提示配额满了，就得知道这些东西各是什么。想自己签名、自己上架的话，更绕不开它们。

这篇把这一套从头讲一遍：账号、免费和付费的区别、签名到底在回答什么问题、证书和描述文件怎么申请，最后是没有 Mac 时怎么上传、上架。

## 先有一个 Apple 账户

Apple ID 现在改名叫「Apple 账户」，用邮箱或手机号加密码登录。注册不需要 Apple 设备，网页 [account.apple.com](https://account.apple.com) 最省事，Windows 上的 Apple Music、Android 设备也能注册。

要填的有姓名、生日、邮箱、密码、国家或地区。国家或地区决定 App Store 区域和付款方式，注册后再改比较麻烦，一开始就选对。付款方式可以选「无」，不买东西就不会产生费用。

手机号是躲不掉的。原因不在注册流程，在双重认证：Apple 要求开双重认证的账户至少登记一个受信任电话号码，而双重认证是大多数账户的默认安全方式，新注册的账户开了以后基本关不掉。在中国大陆，Apple 说明里写的是可能需要 +86 开头的号码，其他地区不限归属地，注册后号码可以改。受信任设备只能是 iPhone、iPad、Mac 这类 Apple 设备，没有的话，验证码只能靠短信或语音发到手机上。

两个实用建议：

- 如果 iPhone 是你唯一的受信任设备，号码也只在这台手机上，手机一丢就收不到验证码，只能走账户恢复，可能要等好几天。最好再登记一个和这台 iPhone 无关的号码。
- 第三方工具不走 Apple 的官方登录界面，没法直接用账户密码配合双重认证，这时要用「App 专用密码」：在 account.apple.com 的「登录与安全」里生成一串密码，填进工具里。它也比主密码安全，不用了可以随时吊销。

注册时如果提示「此时无法创建你的账户」，一般是风控，换设备、换网络、隔一段时间再试；提示「已激活了最大数目的免费账户」，是这台设备能激活的免费账户数到了上限，换台设备注册。

## 免费账户和 Apple Developer Program

普通的 Apple 账户本身就是开发者账户，到 [developer.apple.com](https://developer.apple.com/) 同意一次开发者协议就行，不用另外注册。区别只在于有没有加入 Apple Developer Program，也就是付费会员，约 ¥688 一年。免费账户在 Xcode 里显示为「个人团队」（Personal Team），它也有自己的 Team ID。

| | 免费账户 | Apple Developer Program |
|---|---|---|
| 编译、装到自己手机 | 可以 | 可以 |
| 描述文件有效期 | 7 天 | 最长 1 年 |
| App ID | 最多 10 个，各自 7 天后过期 | 按需创建 |
| 设备 | 最多 3 台，7 天后过期 | 每类设备每年 100 台 |
| 每台设备上装几个 | 最多 3 个 | 不限 |
| 同时有效的开发证书 | 最多 2 张 | 可以多张 |
| 通配符 App ID | 不能用 | 可以 |
| 推送、iCloud 等能力 | 大多拿不到，只有 App Groups 等少数几项 | 可以 |
| 开发者网站的证书后台 | 进不去 | 可以 |
| TestFlight、上架 App Store | 不能 | 可以 |

表里有一条后果不太显眼：免费账户进不去开发者网站的 Certificates, Identifiers & Profiles 后台，所以没法自己在网页上建证书和描述文件，也没法删 App ID。这些只能交给 Xcode，或者 SideStore、iloader 这类调用 Apple 接口的工具代办。

如果要上架，还要选个人还是组织。个人账户在商店里显示真实姓名；组织账户显示公司名、能和同事共用团队，但要先申请免费的邓白氏编码（D-U-N-S），再等 Apple 核验组织。企业计划只给机构内部分发用，不能上架 App Store。

### 免费账户的三个配额

Apple 对个人团队的规定是：最多 10 个 App ID、最多 3 台设备，都在 7 天后过期；每台设备最多装 3 个 App。三条的算法不一样：

- **10 个 App ID 是滚动过期**。同时最多持有 10 个，每个从自己创建那天算起 7 天后过期，位置自动空出来，不是「每周 10 次」。免费账户没有删除入口，只能等。
- **3 台设备**也一样，7 天后滚动过期。
- **每台 3 个 App 是当前安装数**，卸载一个就能装新的。但卸载不退 App ID 配额，新 App 要么复用已有的 App ID，要么还有余量，才装得上。

免费账户也拿不到通配符 App ID（形如 `com.example.*` 的那种），每个 Bundle ID 都要单独注册一个显式 App ID。侧载工具给 Bundle ID 加后缀会吃配额，就是这个原因。要省配额，Apple 开发者技术支持给过一个建议：练手、测试用的工程都用同一个 Bundle ID，它们就共用一个 App ID。代价是同一个 Bundle ID 的 App 在手机上会互相覆盖，同时只能装一个。

### 7 天到期以后

免费账户签的 App 7 天后过期，表现是图标还在，点开就闪退或者提示无法验证。

过期的是描述文件，不是代码。App 的二进制一个字节都没变，所以只要重新签名、重新安装，不用重新编译。Apple 的说明写的是「重建 App 并重新安装」，那是站在 Xcode 用户的角度：在 Xcode 里点一次运行，编译、签名、安装是连在一起的。侧载工具手里只有一个 ipa，照样能续。

续一次期，完整的步骤是：如果 App ID 过期了就重新注册一个（吃掉一个配额），如果设备登记过期了就重新登记，然后用现有证书加新描述文件重新签名，再装回去。前两步要联网问 Apple，所以依赖 Apple 登录的工具集体失效时，卡住的是这两步，不是签名本身。

这样也就能理解配额为什么是 10 个：手机上装 3 个 App、每 7 天续一次，一周用掉 3 个 App ID，10 个刚好够。

另外两点：证书不在这 7 天里，7 天过期的是描述文件、App ID 和设备登记。开发证书的有效期长得多，通常是一年，具体以证书上写的到期时间为准，所以续期一般不用重新申请证书。同一个 Bundle ID、同一个签名身份重新安装属于升级安装，App 里的数据会保留。

### 证书满了、被吊销了

很多地方说免费账户同时只能有一张证书，SideStore 的界面也这么提示，实际能同时有两张。两张都在的时候再申请，Apple 会返回错误 7460，提示已经有一张有效的开发证书。侧载工具遇到这个错误，会让你吊销旧证书再申请。iloader 的弹窗默认勾选全部证书，直接点 Continue 会全部吊销，这一步要看清楚。

所以换设备、换工具不一定让旧 App 失效，只有被吊销的那张证书签的 App 才会：图标还在，点开闪退，或者安装时报 `0xe8008024`、`0xe8008018`。没被吊销的那张签的 App 不受影响。想确认一张证书是不是被吊销了，可以用 OpenSSL 向 Apple 的 OCSP 服务查，返回 `good` 是有效，`revoked` 是已吊销。

在多台设备、多个工具之间，正确做法不是换账户，而是一个地方申请证书，导出带私钥的 `.p12`，再导入到别的地方共用。这本来就是 Apple 的设计思路：团队的发布证书每种只允许一张，由一个人申请、导出后分给同事和构建机。各自申请，满两张后就会互相吊销。导入时顺序不能反：先导入证书，再登录账户。反过来先登录，工具会发现一张自己没有私钥的证书，然后提示你吊销它。

## 签名在回答三个问题

iPhone 装任何 App 之前，都要先确认三件事：这个 App 是谁签的，它是哪一个 App，允许装到哪些手机上。第一个问题由证书回答，后两个由描述文件回答。

编译和签名是两件事。没有证书照样能编译，只是产物没有签名，而没签名的 App，iPhone 一律不让装。这也是为什么编译可以交给 kxbuild（一个跨平台编译 iOS 的工具）这样的工具在 Windows、Linux 上完成，签名另外处理。

### 描述文件：把一切绑在一起

整套体系的核心其实是描述文件（`.mobileprovision`），不是证书。它是一个签过名的 plist，在任何系统上都能拆开看：

```bash
openssl smime -inform der -verify -noverify -in profile.mobileprovision
```

里面最重要的几个字段：`application-identifier` 是 App ID；`DeveloperCertificates` 是一个数组，列出允许用哪些证书签；`ProvisionedDevices` 也是一个数组，列出允许装到哪些设备的 UDID；`Entitlements` 是这个 App 被允许使用的能力；`ExpirationDate` 是到期时间。所以一份描述文件就是一个 App ID、若干张证书、若干台设备和一组权限绑在一起。

证书为什么是一个数组？因为开发证书属于个人，发布证书属于团队。一个五人团队就有五张开发证书，一份开发用的描述文件要让五个人都能签，就得把五张都勾进去。证书快到期、新证书刚签发时，也可以把新旧两张同时放进去，平滑过渡。

要不要设备列表，取决于描述文件的类型，不取决于免费还是付费：

| 我要干什么 | 证书 | 描述文件 | 怎么到手机上 |
|---|---|---|---|
| 自己调试 | Apple Development | Development | 直接装，只限登记过 UDID 的手机 |
| 发给少量测试的人 | Apple Distribution | Ad Hoc | 直接发 ipa，只限登记过 UDID 的手机 |
| 内测、上架 | Apple Distribution | App Store Connect | 不能直装，经 TestFlight 或 App Store |
| 公司内部分发 | Apple Distribution（企业账号） | In-House | 不限台数，只限企业内部 |

免费账户只能拿到 Development 这一种，而它恰好是要登记设备的，所以很多人以为「只有免费账户才要登记设备」。其实付费账户的 Development 和 Ad Hoc 一样要登记。不含设备列表的只有 App Store 和 In-House 两种，它们都不能随手直装到手机上。

### 证书：`.cer` 不等于证书

证书回答「谁签的」，真正用来签名的是它里面的私钥。常用的是 Apple Development 和 Apple Distribution 两种，旧名字 iOS App Development、iOS Distribution 的作用一样，仍然能用。还有一种 Apple Push Notification service SSL 证书，是给服务器发推送用的，不是给 App 签名的，别把它和签名证书混在一起。

从 Apple 网站下载的 `.cer` 不能直接签名，它只有公钥证书，没有私钥。要变成能用的 `.p12`，只有两条路：用当初生成证书请求（CSR）时的那把私钥和 `.cer` 合成，或者在 Mac 的「钥匙串访问」里把证书连同私钥一起导出。私钥丢了，就只能重新申请证书。

### 几个名词

Bundle ID 是写在 App 里的 `com.example.myapp` 这种标识，要在工程设置、描述文件、App Store Connect 的 App 记录三处完全一致。App ID 是「Team ID + Bundle ID」，是开发者体系里的完整身份，和 Bundle ID 不是一回事。Team ID 是团队的 10 位标识，免费账户进不去后台看不到，可以从描述文件的 `TeamIdentifier` 读出来。重签别人的 App 时 Team ID 会换成你自己的，原来绑在原开发者 Team ID 上的东西，比如 Universal Links、共享的钥匙串，就对不上了。UDID 是每台 iPhone 的唯一编号，换了新手机装不上，多半是新的 UDID 没登记。

### 免费账户的墙在哪

免费账户的限制不在「能不能装上」，在「装上之后哪些功能是坏的」。网络请求、本地通知、相机相册定位、本地存储、微信或 GitHub 这类第三方登录、音视频、WebView，都不需要在后台勾开关，免费账户做的 App 照样能用。拿不到的是要在 App ID 上打开的大部分能力：服务器推送（极光、FCM 在 iOS 上最终也走 Apple 的推送服务）、Universal Links、iCloud、通过 Apple 登录、内购等。Apple 的对照表里免费账户能开的只有少数几项，常用的是 App Groups 和 Keychain Sharing，另外还有 HealthKit、HomeKit 等。桌面小组件是个典型：App Groups 能开，但 group 名全苹果唯一，侧载工具只能在你的团队下另注册一个新名字，而 App 代码里多半写死了作者原来的名字，读不到主 App 的数据，所以装上了也多半是空的。再加上每个扩展都要占一个 App ID，这也是侧载工具普遍提供「移除 App 扩展」选项的原因。

## 自己申请证书和描述文件

付费会员可以在开发者网站的 [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources) 里把证书、App ID、设备、描述文件全部建好。Xcode 只是一个图形入口，底层是同一套资源，整个过程不需要 Xcode，也不需要 Mac。

第一步是生成证书请求。CSR 的作用是把公钥交给 Apple 换一张证书，私钥一直留在自己手里。任何系统上都能用 OpenSSL：

```bash
openssl req -new -newkey rsa:2048 -nodes \
  -keyout ios.key -out ios.csr \
  -subj "/emailAddress=you@example.com/CN=Your Name/C=CN"
```

`ios.key` 一定要存好。然后在网站的 Certificates 里点加号，选 Apple Development 或 Apple Distribution，上传 `ios.csr`，下载签发出来的 `.cer`。接着在 Identifiers 里注册一个显式 App ID，填 Bundle ID，需要推送、App Groups 这类能力的，就在这一步勾上。调试或 Ad Hoc 要用的话，在 Devices 里登记手机的 UDID。最后在 Profiles 里选类型、选 App ID、选证书、选设备，生成并下载 `.mobileprovision`。

把 `.cer` 和私钥合成 `.p12`：

```bash
openssl x509 -in development.cer -inform DER -out development.pem
openssl pkcs12 -export -inkey ios.key -in development.pem -out development.p12
```

较新的 OpenSSL 导出的 p12，有些旧工具读不了，这时在 `pkcs12 -export` 后面加 `-legacy`。导出后可以用 `openssl pkcs12 -in development.p12 -info -noout` 检查一下。

不管用什么构建方式，最后要的就是 `.p12` 和 `.mobileprovision` 两个文件，再加 p12 的密码、Bundle ID、Team ID 几个值，都可以提前准备好交给 CI。要注意，Xcode 自动管理签名生成的部分描述文件，不会出现在网站的 Profiles 列表里，在非 Xcode 环境构建的话，用网页上手动建的。

团队里的权限也有区别：Account Holder 和 Admin 能建、能吊销开发证书和发布证书；普通 Developer 不能建发布证书，建开发证书要单独给权限。

## 交给工具

上面每一步都能手动完成，只是一项项点、一条条敲很麻烦，于是有了把这些事收进一个界面里的工具。它们图的是省事，不是必需。

**AppUploader（开心上架）** 是没有 Mac 时申请证书、生成描述文件、上传 ipa 的桌面工具，Windows、macOS、Linux 都有桌面版，还带一个命令行 `appuploader-cli`。它能做的事和上面的步骤一一对得上：

- **证书**：开发、发布、推送证书都能申请，填名称和 p12 密码就直接下载 `.p12`，私钥在本地生成，不用自己跑 OpenSSL。可以选择把 p12 备份到 appuploader.net，换电脑再下回来。
- **Bundle ID、设备、描述文件**：在同一个界面里建 Bundle ID、改能力；手机插线读 UDID（Windows 要装苹果驱动），也可以扫码取；描述文件能建开发、Ad Hoc、App Store、企业分发几种。
- **上传**：选中 ipa 点上传，或者用命令行 `appuploader-cli build upload`。界面里有几个上传通道，失败时可以换「老通道」或者换网络。
- **TestFlight、商店资料、提审**：这些本来在 App Store Connect 网页上就能做，它也能做，截图、预览视频可以批量传。命令行的 `release` 把证书、描述文件、上传、截图、提审串成一条流水线，审核通过后的发布要自己再执行一次。
- **编译**：不管。ipa 要先编出来，比如用 kxbuild。

免费 Apple 账号也能登录（登录时勾选「未支付 688」），但只能建开发证书，不能建发布证书、不能上传上架、不能用推送，测试设备最多 3 台，描述文件最长 7 天。这些是 Apple 对免费账号的限制，和工具付不付费无关。工具本身按时长收费，下载后可以免费用全部功能 7 天；激活码绑定 Apple 账号，不限电脑台数。这笔钱和 Apple 开发者计划的年费是两回事。

登录方式有三种：Apple ID 加密码、Apple ID 加 App 专用密码、App Store Connect API 密钥；上传 ipa 之前，必须在工具里设置 App 专用密码。官网和隐私政策都没有写账号密码、ipa 会不会经过他们的服务器，能确定的只有：证书私钥在本地生成，勾了备份的 p12 会传到 appuploader.net。在意账号安全的，用 App 专用密码或 API 密钥登录，不要用主密码，不用了在 Apple 那边吊销。

只是想把 App 侧载到自己手机上的，用侧载工具更直接。**iloader** 在电脑上登录 Apple 账号后，会自动登记设备、申请证书、注册 App ID，再把 SideStore 装进手机；**SideStore** 之后在手机上自己续签，不用每 7 天找一次电脑。它们申请的证书同样受上面说的两张上限约束。

## 上传和上架

装到设备上有三条路：直接装（用 Development 或 Ad Hoc 描述文件，只限登记过的手机）、TestFlight、App Store。后两条用的都是 App Store Connect 描述文件，要先把 ipa 上传到 App Store Connect。上传完等 Apple 处理一段时间，测试的人就能从 TestFlight 装，或者提交审核，通过后上架。

这里有个很隐蔽的坑：用 Development 或 Ad Hoc 描述文件打的包也能上传成功，但 TestFlight 装不上，审核会被拒，上传那一步却不报错。所以要走哪条路，决定了前面该拿哪一套证书和描述文件。

没有 Mac 时，真正麻烦的只有上传这一步。TestFlight 设置、填商店信息、提交审核都在 App Store Connect 网页上做，本来就不需要 Mac。上传的选择有这么几种：

- Xcode 和 `altool` 只有 Mac 版。
- Apple 官方的 Transporter 有 Windows 和 Red Hat Enterprise Linux 版，能用 API 密钥登录；不过开发者论坛上有不少 Windows、Linux 命令行版上传失败的报告。
- App Store Connect API 里有 Build Uploads 接口，官方文档把它和 Xcode、Transporter 并列为上传方式，但要自己写调用。
- 开源的 [ios-uploader](https://github.com/simonnilsson/ios-uploader)，三个系统都能用，用 Apple ID 加 App 专用密码登录。
- AppUploader 里选中 ipa 点上传，或者用命令行 `appuploader-cli build upload`。

编译这一步可以交给 kxbuild，Windows、Linux 上都能编出 ipa，再接上面任意一种上传方式，整条路线就不需要 Mac。上传时如果提示构建号已存在，是 `CFBundleVersion` 和之前某次上传重复了，改大一点重新构建即可。

## 出了问题怎么查

几个常见现象：编译成功但装不进手机，多半是产物没签名，或描述文件里没有这台手机的 UDID；提示「未受信任的开发者」，到「设置 → 通用 → VPN 与设备管理」里点开发者名称信任，信任时手机要联网；用了一周突然打不开，是免费账户的描述文件到期，重新签名安装即可；手上只有 `.cer` 签不了名，是缺私钥；报 `The executable was signed with invalid entitlements`，常见于扩展用了别的团队的描述文件，这时主 App 和每个扩展都用同一个团队、各自 Bundle ID 的描述文件，整个工程重新构建；Xcode 报「个人开发团队不支持某某能力」，就是免费账户拿不到这个能力，要么去掉，要么加入付费计划。

排查时沿着签名链一节一节往回查：证书在不在、是不是带私钥的 p12、有没有被别处吊销；描述文件是哪一类、和证书配不配、过期没有；Bundle ID 在工程、描述文件、App Store Connect 三处是否一致；这台手机的 UDID 登记了没有；用到的功能需不需要能力，免费账户拿不到的话，这个功能本身就是坏的。

把这几样弄清楚，不管用的是 SideStore、iloader，还是自己在网页上申请、用 AppUploader 上传，遇到报错都能知道卡在了哪一环。
