---
title: "Capabilities, Entitlements and Extensions: Why a Sideloaded App Installs but Some Features Don't Work"
description: When you sign and sideload an app yourself, the usual situation isn't that it won't install, but that after installing the widget is blank, push never arrives, or the VPN won't start. This post explains what a Capability, an Entitlement and an App Extension each are, which steps lie between checking a box on the developer site and the phone allowing it, why extensions need their own App IDs, where a free account gets blocked, how to find out which capabilities a project really needs, and what happens to an app when capabilities and extensions are missing.
tags: [iOS development, no Mac, iOS code signing, Entitlement, Capability, App Extension, provisioning profile, sideloading, free developer account, kxbuild]
publishedAt: 2026-11-30
series: SideStore and iOS Sideloading
seriesOrder: 3
updatedAt: 2026-12-16
---

When you sign and sideload an app yourself, the most baffling thing is often not that it won't install but that it did: the icon is there, it opens, the main screen looks normal, yet the home-screen widget is blank, not a single push arrives, and a VPN-type app does nothing when you tap connect. This post is about that kind of confusion: what a "capability" in the signing system actually is, and why the same app, signed by a different person with a different account, comes out missing a piece.

## What the three words refer to

First, separate three words that are often used interchangeably.

An **Entitlement** is the thing that really exists underneath: a set of key-value pairs. It appears in three places: the `.entitlements` file in the project, the `Entitlements` dictionary in the provisioning profile, and the copy embedded in the binary at signing time.

A **Capability** is the UI wrapper that the Apple developer site and Xcode put around entitlements: the checkboxes on the App ID page and the Signing & Capabilities tab in Xcode. One capability may map to one or more entitlement keys, and sometimes to specific values of a key. For example, checking App Groups writes `com.apple.security.application-groups` into `.entitlements`, with a list of `group.xxx` as the value; checking Network Extensions writes `com.apple.developer.networking.networkextension`, with the value stating which kind you want, such as `packet-tunnel-provider`.

That is why signing errors often report the same thing in two ways: one says the profile doesn't have the Network Extensions capability, the other says it doesn't have the `com.apple.developer.networking.networkextension` entitlement. They are the same gap. Note also that the value matters as much as the key: for the same `networkextension` key, the value `packet-tunnel-provider` can be self-enabled, while `content-filter-provider` has to be requested from Apple.

An **Extension** (App Extension) is something else. It is a separate executable unit, a separate target in the project, producing an `.appex`, with its own Bundle ID and its own entitlements. Widgets, notification extensions and VPN tunnels all belong to this category.

## One chain: from the checkbox to the phone allowing it

A capability passes through six moments on the way from "requested" to "usable". Before development, you check the capability on the App ID in the developer site; this is the actual request. When a provisioning profile is generated, Apple takes a snapshot of the capabilities enabled on that App ID at that moment and writes it into the profile's `Entitlements` dictionary. When writing code, you declare in `.entitlements` which ones you use. At build and signing time, the entitlements are embedded in the binary and checked against what is authorized. At install time, the phone checks once more that the binary matches the bundled `embedded.mobileprovision`. At runtime, the kernel and system frameworks decide based on entitlements whether to allow an operation.

Most signing failures come down to two rules. First, **a provisioning profile is a snapshot, not a live query**: after changing capabilities on the developer site, you must regenerate and re-download the profile, otherwise you are still using the old snapshot. Second, **signing checks a subset relationship**: the entitlements the binary asks for must all fall within what the profile authorizes; one extra item and signing fails.

## Extensions: each one is a separate set

An extension is a separate process with a separate sandbox and a separate Bundle ID, which must be a child of the main app's: if the main app is `com.example.app`, the widget is `com.example.app.widget`. The direct consequence: an app with N extensions has N+1 Bundle IDs, and as soon as capabilities are involved, it needs N+1 explicit App IDs and N+1 provisioning profiles.

Each extension also declares its own entitlements. The most common case is a main app and a widget sharing an App Group: both `.entitlements` files have to list it, and both App IDs have to have it checked. The reason is simple: the widget process can't read the main app's sandbox, and the App Group is the only shared channel between the two.

To find out which extensions a project has, look directly in the project file for target types and embedded `.appex` products:

```bash
grep -E 'productType = "com.apple.product-type' <project>.xcodeproj/project.pbxproj | sort -u
grep -oE '[A-Za-z0-9_]+\.appex' <project>.xcodeproj/project.pbxproj | sort -u
```

Extensions come in two forms. A traditional app extension has productType `com.apple.product-type.app-extension`, with the extension point in `NSExtensionPointIdentifier` in `Info.plist`. The newer ExtensionKit has productType `com.apple.product-type.extensionkit-extension`, with the extension point in `EXAppExtensionAttributes.EXExtensionPointIdentifier` in `Info.plist`. Check for both.

## Three kinds of "capability" that get lumped together

When people say "this app needs the location capability" or "needs background capability", they are actually talking about three completely different things, differing in who approves them, where they are declared, and what failure looks like:

| | Who approves | Declared in | When something is wrong |
|---|---|---|---|
| Entitlement | Apple, locked in at signing time | `.entitlements` | Can't be signed, or can't be installed |
| Privacy permission | The user, via a runtime prompt | `NSxxxUsageDescription` in `Info.plist` | Installs and runs; the call is denied |
| Background Modes | No approval needed | `UIBackgroundModes` in `Info.plist` | Background behavior doesn't take effect |

Only the first kind needs authorization from a provisioning profile, so only the first kind shows up in signing errors. Camera, location and microphone belong to the second kind; they have nothing to do with signing, and an app signed with a free account can use them just the same. The latter two never produce signing errors, but leaving them out breaks features all the same, so don't skip them when working out what a project needs.

## Where a free account gets blocked

With an ordinary Apple account, without joining the paid Apple Developer Program, you can still build, sign and install on your own phone; this is exactly what sideloading tools like iloader and SideStore are built on. But for a feature to work, it has to get through three gates.

Gate one: does the feature need a capability at all. Most don't. Network requests, local notifications, camera, photos and location (with usage descriptions written), local storage and the app's own keychain, third-party sign-in such as WeChat or GitHub, audio and video playback, WebView, background audio — none of them require any switch on the developer site. A purely local tool, a networked client or a game runs perfectly well on a free account.

Gate two: can this type of account get it. In Apple's capability table, a free account can enable only 9 items on an App ID: App Groups, Keychain Sharing, Background Modes, Data Protection, HealthKit, HomeKit, Maps (without routing), the deprecated Inter-App Audio, and Wireless Accessory Configuration for setting up smart hardware. Outside the table there are a few more that a free account can enable, such as the increased memory limit that iloader turns on when installing SideStore. For the rest, Xcode reports outright that personal development teams don't support them. The commonly used ones you can't get: server push (third-party push services like JPush and FCM ultimately go through APNs on iOS, so they don't work either), iCloud and CloudKit, Associated Domains (that is, Universal Links and website password autofill), Sign in with Apple, in-app purchase, Apple Pay, Game Center, and Personal VPN and Network Extensions — the last two being the main function of VPN and proxy apps.

Gate three: does the type of App ID allow it. Push, iCloud, App Groups, Sign in with Apple, in-app purchase, HealthKit, Apple Pay and Personal VPN require an explicit App ID; a wildcard App ID (like `com.example.*`) can't use them. For a free account this gate doesn't matter, because a free account can't create wildcard App IDs in the first place: every app it installs registers an explicit App ID with its exact Bundle ID.

Then add the free account's quotas: at most 10 App IDs held at once, each expiring 7 days after creation, with no way to delete them — you can only wait. Extensions count as separate App IDs, so an app with a widget uses up two the moment it is installed. Widgets are the most convoluted case. A free account can enable App Groups, but group names are unique across all of Apple; the author's `group.xxx` is already registered by the author, so at signing time you can only register another one under your own team. This is what tools like SideStore do: register a new group named "original group name + your Team ID", sign it into the main app and the extensions, and write the new name into `ALTAppGroups` in `Info.plist`. But most apps hard-code the original group name, ask for the shared directory under that name, and get nothing back; the widget can't read the main app's data and shows no content even though it is installed. A few authors prepare for re-signing by reading `ALTAppGroups` first and only falling back to their own group if it is absent, and those widgets display normally; widgets that don't depend on the main app's data at all are unaffected too. Given the tight quota on top of this, sideloading tools commonly offer a "remove app extensions" option, which is generally recommended on a free account: it saves quota, and the extensions would most likely be broken anyway. Sideloading tools adding a suffix to the Bundle ID also eats quota — each new suffix is a new explicit App ID.

There is one more consequence the table doesn't show: when you re-sign someone else's app, the Team ID at the front of the App ID becomes your own. Things bound to the original developer's Team ID, such as the association file for Universal Links and shared keychain access groups, no longer match.

So the wall of a free account is not whether the app installs, but which features are broken afterward: push, Universal Links, iCloud and Sign in with Apple are always broken, and widgets are mostly blank because the group name doesn't match.

### Given an entitlements file, can a free account sign it

An `.entitlements` file contains keys, while the capability table lists capability names, so you first have to match one to the other. Take StosVPN's main app:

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

Step one: find the capability for each key. Apple's [Entitlements documentation](https://developer.apple.com/documentation/bundleresources/entitlements) has a page for every key at `https://developer.apple.com/documentation/bundleresources/entitlements/<key>`; you can also search for the key on the overview page and click through. The Discussion section of the page usually has a sentence like "To add this entitlement to your app, enable the Personal VPN capability in Xcode", and the name in it is the capability. A few pages don't have this sentence, App Groups for example; then go by the page title. The two keys above correspond to Personal VPN and Network Extensions.

Step two: look up the capability name in the last column, "Apple Developer", of the [capability table](https://developer.apple.com/help/account/reference/supported-capabilities-ios/); that column is the free account. A check mark means it can be enabled; an empty cell means it can't. Personal VPN and Network Extensions are both empty in that column, so a free account can't sign these entitlements. A single key landing on an empty cell is enough to make the whole file unsignable.

The keys for the items a free account can enable:

| Capability | Key |
|---|---|
| App Groups | `com.apple.security.application-groups` |
| Keychain Sharing | `keychain-access-groups` |
| Data Protection | `com.apple.developer.default-data-protection` |
| HealthKit | `com.apple.developer.healthkit` |
| HomeKit | `com.apple.developer.homekit` |
| Inter-App Audio | `inter-app-audio` |
| Wireless Accessory Configuration | `com.apple.external-accessory.wireless-configuration` |
| Background Modes | No key; it goes in `UIBackgroundModes` in `Info.plist` |
| Maps | No key on iOS; `com.apple.developer.maps` is macOS only |
| Increased Memory Limit (outside the table) | `com.apple.developer.kernel.increased-memory-limit` |

Ones a free account can't enable, the common ones first:

| Key | Capability | What it is for |
|---|---|---|
| `aps-environment` | Push Notifications | Server push; third-party push such as JPush and FCM goes through it too |
| `com.apple.developer.icloud-services`, `com.apple.developer.icloud-container-identifiers`, `com.apple.developer.icloud-container-environment`, `com.apple.developer.ubiquity-kvstore-identifier` | iCloud | iCloud Documents, CloudKit, key-value storage |
| `com.apple.developer.associated-domains` | Associated Domains | Universal Links, website password autofill |
| `com.apple.developer.applesignin` | Sign in with Apple | Sign in with Apple |
| `com.apple.developer.authentication-services.autofill-credential-provider` | AutoFill Credential Provider | A password manager supplying AutoFill to the system |
| `com.apple.developer.devicecheck.appattest-environment` | App Attest | Proving to a server that requests come from the genuine app |
| `com.apple.developer.in-app-payments` | Apple Pay | Apple Pay payments |
| `com.apple.developer.pass-type-identifiers` | Wallet | Reading and adding passes in Wallet |
| `com.apple.developer.game-center` | Game Center | Leaderboards, achievements |
| `com.apple.developer.networking.vpn.api` | Personal VPN | Creating a system VPN configuration |
| `com.apple.developer.networking.networkextension` | Network Extensions | VPN tunnels, proxies, content filters |
| `com.apple.developer.networking.wifi-info` | Access WiFi Information | Reading information about the current Wi-Fi network |
| `com.apple.developer.networking.hotspotconfiguration` | Hotspot Configuration | Configuring and joining Wi-Fi networks from the app |
| `com.apple.developer.networking.multipath` | Multipath | Multipath TCP, handing traffic over between Wi-Fi and cellular |
| `com.apple.developer.networking.slicing.appcategory`, `com.apple.developer.networking.slicing.trafficcategory` | 5G Network Slicing | 5G network slicing |
| `com.apple.developer.nfc.readersession.formats` | NFC Tag Reading | Reading NFC tags |
| `com.apple.developer.siri` | Siri | Handling Siri requests |
| `com.apple.developer.push-to-talk` | Push to Talk | Walkie-talkie style calls |
| `com.apple.developer.group-session` | Group Activities | SharePlay |
| `com.apple.developer.weatherkit` | WeatherKit | Weather data |
| `com.apple.developer.kernel.extended-virtual-addressing` | Extended Virtual Addressing | A larger virtual address space |
| `com.apple.developer.family-controls` | Family Controls | Screen Time, parental controls |
| `com.apple.developer.classkit-environment` | ClassKit | Sharing data with the Schoolwork app |
| `com.apple.developer.coremotion.head-pose` | Head Pose | Spatial audio following head movement via AirPods |
| `com.apple.developer.spatial-audio.profile-access` | Spatial Audio Profile | Using the personalized spatial audio profile |
| `com.apple.developer.sensitivecontentanalysis.client` | Sensitive Content Analysis | Detecting nudity in images and video |
| `com.apple.developer.journal.allow` | Journaling Suggestions | Journaling suggestions |
| `com.apple.developer.matter.allow-setup-payload` | Matter Allow Setup Payload | Adding Matter devices |
| `com.apple.developer.media-device-discovery-extension` | Media Device Discovery | An extension that lets the system discover a third-party media receiver |
| `com.apple.developer.on-demand-install-capable` | On Demand Install Capable | App Clips |

In-App Purchase is also empty in the free-account column of the table, but the Entitlements documentation has no key for it.

Unsignable doesn't mean uninstallable. When a sideloading tool re-signs the app, or when you sign with a wildcard profile, entitlements that can't be signed in are dropped; the app still installs, only the corresponding features are gone. StosVPN's main function lives in its Network Extension, so without it only a screen is left and the app is effectively useless. How badly things break once they're dropped is covered later in "What happens to an app without its capabilities and extensions".

## Paid accounts: most capabilities are self-service

On a paid account, the vast majority of capabilities take effect immediately when you check them on the developer site, with no human review: App Groups, push, iCloud, Sign in with Apple, HealthKit, Personal VPN, and Network Extensions with the value `packet-tunnel-provider`. Only a few require submitting a form and waiting for manual approval from Apple, such as CarPlay, Family Controls for non-debug use, Local Push Connectivity (`app-push-provider`), content filtering (`content-filter-provider`) and Hotspot Helper.

VPN apps are often mistakenly thought to need a request. Apple's technical support has stated clearly on the developer forums that Packet Tunnel Provider has no approval process: any paid developer can check Network Extensions on the App ID and select Packet Tunnel. It belongs to the "restricted but not managed" category: it must be authorized by a provisioning profile, but you can get it yourself. For Developer ID distribution on macOS, you use the variant values with the `-systemextension` suffix.

Also, the capability lists shown by some command-line tools and automation APIs are only the subset they support, not Apple's full set; push, iCloud, Associated Domains and Network Extensions are often missing from them. The `CapabilityType` enum of the App Store Connect API itself is much longer. Capabilities that need extra parameters (App Groups needs a group selected, iCloud a container, Apple Pay a merchant ID) and capabilities that need approval are inherently awkward to express in automation APIs. Absence from a list doesn't mean the capability doesn't exist or can't be enabled; go by the developer website. Certificates, App IDs and profiles can all be created directly on the web, with no Xcode and no Mac.

## How to find out which capabilities a project needs

The easiest way is to let the build tool tell you. kxbuild (a cross-platform iOS build tool) compares each target's entitlements against the provisioning profile during its planning stage and lists what is missing per target, without waiting for compilation to finish. It works on Windows and Linux, and when troubleshooting this is the most direct checklist.

The second way is to find every `.entitlements` file in the project:

```bash
find . -name "*.entitlements" -not -path "*/Pods/*" -exec sh -c 'echo "=== $1"; cat "$1"' _ {} \;
```

Two pitfalls here. One, look at every target, not just the main app; different targets in the same project may have different contents. Two, the file path may be a variable, for example `CODE_SIGN_ENTITLEMENTS = "$(TARGET_NAME)/$(TARGET_NAME).entitlements"`, in which case searching the project file won't show the actual path.

The third way is to look at what the profile you have authorizes. A provisioning profile is a plist wrapped in a CMS signature and can be unpacked on any platform:

```bash
openssl smime -inform der -verify -noverify -in profile.mobileprovision
```

Compare the `Entitlements` inside with the requirements found in the previous step and you know what is missing. You can also confirm the profile type along the way: `get-task-allow` true means development; `ProvisionedDevices` present means it carries a device allowlist; `ProvisionsAllDevices` true means enterprise In-House.

Finally, don't forget `Info.plist`. `UIBackgroundModes` and the various `NSxxxUsageDescription` keys never appear in any signing error; you have to look through them yourself.

## What three open-source projects actually look like

Take three open-source projects. pixez-flutter has the main app Runner and a WidgetKit widget, TinkerExtension; the two targets share one App Group and need 2 App IDs. Mornye has Runner, a WidgetKit widget PlayerWidget, and LinkNowPlaying, written with ExtensionKit (its extension point is `com.apple.nowplaying.remote-media`); the three targets use the same App Group and need 3 App IDs. StosVPN has the main app and a Packet Tunnel Provider extension, TunnelProv; both targets need Network Extensions, only the main app needs Personal VPN, and it takes 2 App IDs. All three projects must use explicit App IDs, and the number of App IDs equals the number of targets exactly.

When you want to sign projects like these under your own identifiers, how the project is written makes a big difference. Mornye turns the group name into a variable, `$(PLAYER_WIDGET_APP_GROUP)`, referenced by all three entitlements files, so switching to your own group means changing one place. StosVPN goes further and provides `CodeSigning.xcconfig.sample`: copy it to `CodeSigning.xcconfig`, fill in your own Team and Bundle ID prefix, and you never touch the project file. Conversely, if the group name is hard-coded in several places in the code, you have to hunt them down one by one.

## What happens to an app without its capabilities and extensions

When a capability can't be signed in or an extension is removed, the system's behavior is fixed: asking for the App Group directory returns nil, reading or writing a shared keychain group returns -34018, registering for push reports a missing `aps-environment`, initializing CloudKit throws an exception outright; and for a removed extension, its entry point simply doesn't appear. But whether the app then works as usual, loses one feature, crashes at a certain point, or crashes on launch is decided by the author's code. The same capability can be optional in one app and a precondition for launching in another.

pixez-flutter is one that handles it well. Its App Group is only used to share illustration data with the widget, and the code skips that when the shared directory isn't available. Build it unsigned, then sign it with a wildcard profile, and neither bundle has the App Group; the main app works entirely normally. The widget can be added to the home screen, but it is black, and tapping it only opens the app's home page. Delete the widget extension altogether and the app works as usual, just without a widget.

The opposite style is also common: putting the database in the App Group directory and opening it at launch; force-unwrapping the shared directory; storing the login token in a shared keychain group and bouncing back to the login page forever when it can't be read. Apps like these, short of a capability, at best crash when a certain feature is used and at worst crash on launch. There are also apps whose main function is the extension itself — VPNs, keyboards, ad blockers — and with the extension removed only a settings screen is left.

So when you get a project, first work out which capabilities it needs, then search the source for the corresponding calls, such as `containerURL(forSecurityApplicationGroupIdentifier`, `kSecAttrAccessGroup`, `CKContainer` and `registerForRemoteNotifications`, to see how it handles failure and whether it calls them right at launch. Reading code only gives an estimate; the most accurate way is still to install it and tap through every feature while watching the device log for missing-entitlement errors.

## When you can't sign it properly yet

If you only want to confirm first that the app itself builds and runs, you don't have to set up every App ID at the start. Pass `-D CODE_SIGNING_ALLOWED=NO` when building with kxbuild: nothing is signed at build time, so the project's `.entitlements` aren't compared against a provisioning profile. Then sign the result with kxsign (the signing tool in the kxbuild toolchain), which picks a profile for each bundle by Bundle ID and writes only the entitlements that the profile contains. Signed with a wildcard profile, the main app and all extensions can be signed and installed, but the capabilities the project wants are dropped silently, with no error.

If you don't want an extension, delete it from the package before signing; that is what "remove app extensions" in sideloading tools does. kxsign's `--strip-unsignable` removes only extensions for which no matching profile can be found, and with a wildcard profile it won't remove any. The cost is that the corresponding feature is gone — the widget is blank, the VPN tunnel won't start — and how badly things break is covered in the previous section. It is suited to getting the main body running first and coming back for capabilities later.

In the end, what really does the work in the signing system is the entitlement: the checkbox on the developer site is its switch, the provisioning profile is its authorization snapshot, and an extension is another identity that needs its own authorization. When a feature is broken, first see which kind of capability it belongs to, then which gate is blocking it. That helps far more than re-signing over and over.

## References

- [Apple Developer Forums: Do I need to request Packet Tunnel Provider entitlement from Apple?](https://developer.apple.com/forums/thread/816045)
- [Apple Developer Forums: Network Extension Framework Entitlements](https://developer.apple.com/forums/thread/67613)
- [Apple Developer Forums: How to get approval for content-filter entitlement](https://developer.apple.com/forums/thread/835776)
- [Supported capabilities (iOS)](https://developer.apple.com/help/account/reference/supported-capabilities-ios/)
- [Entitlements](https://developer.apple.com/documentation/bundleresources/entitlements)
- [App Store Connect API: BundleIdCapability](https://developer.apple.com/documentation/appstoreconnectapi/bundleidcapability)
- [Compare Memberships](https://developer.apple.com/cn/support/compare-memberships/)
