---
title: "Having AI Patch and Build SideStore with kxbuild: InvalidVPN, Heartbeats, and a Project That Assumes It Is Built on a Mac"
description: "On some iOS 16 iPhones, SideStore fails to refresh with InvalidVPN because it never answers the heartbeat. Without a Mac, I had an AI use kxbuild to add it and build the main executable: how it was traced, fixed, and where the build got stuck."
tags: [SideStore, InvalidVPN, iOS 16, heartbeat, sideloading, kxbuild, no Mac, AI coding, iOS development, cross-compilation]
publishedAt: 2026-11-30
series: SideStore and iOS Sideloading
seriesOrder: 4
updatedAt: 2026-12-07
---

SideStore is a sideloading tool installed on the iPhone. Apps signed with a free Apple account expire after seven days; SideStore uses a local VPN to make the phone think a computer is connected to it, then re-signs apps and installs them back, all on the phone. A computer is needed only for the first installation.

On the iPhone X I have (iOS 16.7.11), I installed the official SideStore with iloader. Sign-in and the VPN connection were both fine, but tapping refresh spun briefly and reported `InvalidVPN`. This post records how that error was traced to a missing heartbeat; how the heartbeat is added; what got in the way when having an AI build it with kxbuild (a cross-platform iOS build tool) on a computer that isn't a Mac; why in the end only the main executable was built; and, as an aside, another modification: making SideStore honor your own Bundle ID and certificate when refreshing.

Other devices on the same iOS 16, installed the same way with iloader, work fine. What follows is a problem that some iOS 16 devices may run into, not a claim that SideStore doesn't work on iOS 16.

## 1. The scene: InvalidVPN is not a VPN problem

The error says `InvalidVPN`, which sounds like the VPN isn't connected. But in the same log, all the earlier steps went through: the probe to `10.7.0.1` connected, the device UDID was obtained, signing in to Apple, finding the App ID and requesting a provisioning profile from Apple all succeeded. `InvalidVPN` is only the category SideStore puts this kind of error in; it doesn't mean there is anything wrong with the VPN.

What actually broke was the last step: installing the provisioning profile on the phone. That step starts a system service on the phone, `misagent`, and the log shows:

```
installProvisioningProfile() misagent_install failed: Socket(Custom { kind: UnexpectedEof,
error: "peer closed connection without sending TLS close_notify" })
```

Going by the timestamps, the phone dropped the connection 91 milliseconds after `misagent` started; the time before, it was 106 milliseconds. Over 5 consecutive refreshes the error came in three forms: 3 times `UnexpectedEof` (the phone closed the connection), once `BrokenPipe` (writing into a connection that was already closed), and once `ConnectionReset` (the phone reset the connection). The different forms are probably just different timing of the disconnect; in essence, the service is cut off as soon as it starts. The image mounter, which reads the developer disk image state, is dropped in the same way.

I also tried installing an ipa with the official build. This time it broke at the AFC service that transfers the ipa to the phone, 0.07 seconds after connecting, and the log said exactly `InvalidVPN: Failed to open remote AFC file`. The SideStore built into LiveContainer also breaks at `misagent` when refreshing.

The pattern is clear: the VPN works, the main channel to the phone works, and every step that needs to "start one more service" is dropped as soon as it starts.

## 2. Ruling things out, one by one

First, rule out the easy suspects:

- **Installing the profile from a computer over USB**: succeeds.
- **Installing the profile from a computer over Wi-Fi**, with the phone's `EnableWifiDebugging` set to false: succeeds. So it is not a restriction from the lock-screen passcode or the wireless debugging switch.
- **Exporting the very profile SideStore obtained** and installing it from a computer over Wi-Fi: succeeds. The profile itself is fine.
- **The official build with everything in place**: `EnableWifiDebugging` true, App Group present, increased memory limit entitlement present — refreshing still fails.

To be clear, the computer-over-Wi-Fi run succeeded without sending heartbeats. The phone was plugged in over USB at the same time, which may be related; I didn't look into that further.

The clue was in the phone's system log: at the moment of the failure, the heartbeat service `heartbeatd` printed a line, `Invalidating service watcher`. Looking back at the official build's log, there isn't a single heartbeat-related entry from start to finish.

People upstream have hit this too. [SideStore#1406](https://github.com/SideStore/SideStore/pull/1406) is a PR saying that on iOS 16 and earlier, lockdown services over the network need a heartbeat session to be held first; the maintainers replied that heartbeats aren't needed, and the PR was closed without being merged. There are several issues with the same error on iOS 16. [#1466](https://github.com/SideStore/SideStore/issues/1466) is still open; [#1542](https://github.com/SideStore/SideStore/issues/1542) is the identical AFC error on iOS 16.7.16, where generating the pairing file with three different tools, rebooting and re-trusting all made no difference, and it was eventually closed as a duplicate.

The maintainers' view is that pairing on the phone side has gone wrong. Their suggested fix is to clear trusted computers, toggle Developer Mode off and on, and regenerate the pairing file, noting that the problem comes and goes. Someone in the community also says "turn on the computer that generated the pairing file, connect it to the same Wi-Fi, and it refreshes". If the heartbeat is the cause, that makes sense too: that computer's system services keep the session alive on the phone's behalf. But this is speculation and unverified, and I didn't try any of these fixes on my test phone.

## 3. What the heartbeat is

The iPhone has a system service, `com.apple.mobile.heartbeat`, used to confirm that a computer connected over the network is still there:

```
phone → peer: Marco (still there? reply within N seconds)
peer → phone: Polo (here)
…repeats forever; no reply means disconnect
```

A computer on USB doesn't need this: pull the cable and the phone knows immediately. For one connected over the network, the phone can't tell whether the other side is still there, so it asks every ten seconds or so.

SideStore connects to the phone itself through a local VPN. From the phone's point of view it is a computer connected over the network and has to answer heartbeats just the same. But the official build never answers. On my iOS 16 device, the result is that it is disconnected as soon as it starts a new service.

## 4. How the heartbeat is added

The change is in a single file, `Dependencies/minimuxer/DeviceGateway/idevice/IdeviceGateway.swift`, which is where SideStore's default `idevice` backend connects to services on the phone. I didn't copy the upstream PR; the approach is:

- Before calling any service through lockdown (misagent, AFC, installation_proxy and so on), call `holdLockdownHeartbeat()` first.
- If there is no heartbeat session yet, start a thread that connects to the heartbeat service and answers Polo to every Marco, in a loop.
- Wait until the first Polo has been sent before continuing, for at most 8 seconds; if that doesn't happen, continue anyway and don't raise an error here.
- After the last service call, keep the heartbeat for another 60 seconds, then disconnect.

The key lines:

```swift
// before calling a service
if serviceName != "heartbeat" { holdLockdownHeartbeat() }
return try performWithTcpService(connect: connectLockdown, ...)

// the loop in the heartbeat thread
heartbeat_get_marco(client, timeout, &requested)
heartbeat_send_polo(client)
timeout = min(requested + 5, 60)
```

`requested` is the interval the phone asks for; the next round waits that plus 5 seconds, 60 seconds at most. Connections using a Remote Pairing file, which exists only on iOS 17.4 and later, take a different path and don't go through this code.

The official code actually already has a `HeartbeatService`, but nothing starts it and there is no switch for it; it also reconnects for every heartbeat and disconnects right after sending, so it never holds a session.

### Result

With the heartbeat added, the log gains one line, and the step after it goes through:

```
lockdown heartbeat established, interval: 10
installProvisioningProfile() misagent_install succeeded
```

The controlled comparison was done like this: same day, same iPhone X, iOS 16.7.11, both installed with iloader, both without a lock-screen passcode, both with `EnableWifiDebugging` true.

| Build | Heartbeat | Refreshing SideStore itself |
|---|---|---|
| Official nightly `0.7.0-20261027.1507+cd260851` | No | Disconnected all 5 times |
| Same version with only the heartbeat added | Yes | 1 attempt, succeeded |

Between the two main executables, the only connection-related change is the heartbeat. So on this phone, the disconnect during refresh is caused by the missing heartbeat session. After a successful refresh, the phone keeps several old and new provisioning profiles at once, and the one that expires last is what counts.

## 5. No Mac — how to build it

Changing the code isn't hard; building it is. SideStore is a standard Xcode project with a pile of Swift packages, static libraries written in Rust, and several submodules. I don't have a Mac, so I handed the source to an AI and had it build with kxbuild: run it, read the error, fix, run again, until it built.

Most of what got in its way wasn't wrong code. It was this project and its dependencies assuming by default that "the computer doing the build is a Mac". On a Mac, "what computer are we building on" and "what platform are we building for" are both Apple systems, so asking the wrong one still gives the right answer and nothing looks wrong. Build for iPhone on a computer that isn't a Mac, and judging by the host picks the wrong thing. This class of problem isn't specific to any tool; you would run into it building on a non-Mac with other tools as well.

### 1. The manifest picks a library by the build host

The first error was a missing header:

```
AnisetteKit/Native/Loader/elf_loader_emulator.h:28:10: fatal error: 'unicorn/unicorn.h' file not found
```

AnisetteKit is a dependency of SideSign, downloaded at build time. Its `Package.swift` is written like this:

```swift
#if canImport(Darwin)        // Apple systems: download the prebuilt iOS Unicorn.xcframework
    .binaryTarget(name: "Unicorn", url: "...Unicorn.xcframework.zip")
#else                        // others: link the system's libunicorn
    .linkedLibrary("unicorn")
#endif
```

`Package.swift` is a Swift program that runs on the build host, and `canImport(Darwin)` checks whether **this computer** can import the Darwin module, not what the build target is. On a Mac, both the computer and the iPhone are Apple systems, the first branch is taken, and all is well. Building for iPhone on a non-Mac takes the `#else`, goes looking for `libunicorn` on the computer, and naturally doesn't find the iOS headers.

`canImport` is a compile-time check; an environment variable can't change it. The author split it this way because SideSign has a command-line tool that also ships for Linux; the CI there installs the Linux Unicorn before building and takes the `#else` branch as intended. Building for iPhone on a non-Mac wasn't something he had in mind. A better way to write it is to condition on the **target platform**, for example `.linkedLibrary("unicorn", .when(platforms: [.linux]))`, and let the build system decide by target. An earlier commit by the author was written exactly that way; it was later changed to `#if`, with no reason given.

The fix is to turn AnisetteKit into a local package and change `#if canImport(Darwin)` to `#if true`, so it always downloads the iOS Unicorn; SideSign's dependency points at this local package, at the same version the official build pins. Another way, without touching the source, is to download the same iOS Unicorn yourself (verifying the checksum in the manifest) and point the compiler at it with `HEADER_SEARCH_PATHS` and `LIBRARY_SEARCH_PATHS`. Note that you must not install `libunicorn` from the system package manager; that is the build for your computer, not for iOS.

The same kind of check exists in other dependencies: the privacy manifests of swift-crypto and ZIPFoundation are only in the Apple-system branch, so a non-Mac build is missing a few resource bundles. Fortunately that doesn't affect running, and when the executable is later swapped into the official ipa, those bundles are all still there.

### 2. File name case

> [!NOTE]
> 2026-12-07: kxbuild 1.0.2026120609 creates a lower-case `openssl.framework` symlink to `OpenSSL.framework` by itself, so this no longer comes up (1.0.2026120413 still failed). Below is how it was at the time.

```
RemotePairingKit/src/rppairing_tls_psk.h:15:10: fatal error: 'openssl/ssl.h' file not found
```

The code says lowercase `openssl/`, while the library it depends on is called `OpenSSL.framework`. The Mac file system is case-insensitive by default and finds it; a case-sensitive file system doesn't. You could create a lowercase symlink to it and add that to the header search paths, but there is no need: only the fallback backend uses RemotePairingKit, and removing that backend as described in the next item makes this problem go away too.

### 3. More than a hundred and thirty functions with the same names

> [!NOTE]
> 2026-12-07: from version `24.0.2026120511` of kxbuild's `ld64.lld` component, the two groups of duplicate symbols below are no longer treated as errors at link time; update the component with `kxbuild doctor`. The repository's `heartbeat-latest` branch links both backends into the main executable, as the official build does, and no longer weakens symbols. The libplist enum mismatch is handled by a patch instead: Minimuxer's imports of the two backends become `@_implementationOnly import`, so compiling SideStore no longer loads both copies of the libplist declarations. Below is how it was done at the time.

SideStore has two implementations of the protocol for talking to the phone's system services, called backends, switchable under User Customizations in settings: the default `idevice` is written in Rust (`libidevice_ffi.a`), and the fallback `libimobiledevice` is written in C (`libimobiledevice.a`). The two libraries do the same thing and their functions share names, such as `idevice_new`, `afc_file_open` and `misagent_install` — 132 identically named symbols in total.

```
ld64.lld: error: duplicate symbol: _idevice_new
>>> defined in libidevice_ffi.a(...)
>>> defined in libimobiledevice.a(idevice.o)
```

The official ipa contains both, so Xcode's linker manages to link them; a different linker reports duplicate definitions. I tried having the linker drop duplicates that would be stripped anyway, and 23 remained that both sides really use and that can't be ignored. The final fix: remove the fallback backend and leave Minimuxer with `idevice` only. Even if `libimobiledevice` is selected in settings, what actually runs is `idevice`.

After that there was still one pair of duplicates: two Rust standard library symbols, `_rust_eh_personality` and one more, present in both `libem_proxy.a` and `libidevice_ffi.a`. The fix is to turn those two into weak symbols in `libem_proxy.a` with `llvm-objcopy --weaken-symbol`. That library is downloaded at build time and a fresh download restores it, so this step is written into the build script.

Each backend also carries its own libplist declarations, of different versions, which additionally produced enum mismatch errors; removing the fallback backend took care of that as well.

### 4. Differences in linker and build settings

> [!NOTE]
> In a full build with kxbuild on 2026-12-04, none of these three settings was needed, and ThinLTO actually ran; the `build.sh` on the repository's `heartbeat-latest` branch no longer passes them. Below is how it was at the time.

The project turns on ThinLTO, which wants an `LTOCache` directory at link time; the project also passes the linker `-warn_unused_dylibs` and `-warn_duplicate_libraries`, which `ld64.lld` doesn't recognize. These are only build settings and can be turned off on the command line:

```bash
-D LLVM_LTO=NO -D LD_WARN_DUPLICATE_LIBRARIES=NO -D LD_WARN_UNUSED_DYLIBS=NO
```

### 5. A few specialized build tools

> [!NOTE]
> 2026-12-04: kxbuild (1.0.2026120413) now includes `momc`, `mapc` and `intentbuilderc`, and the repository's `heartbeat-latest` branch builds the models, mapping models, Intents and widget itself instead of hand-writing the Intent classes. Below is how it was done at the time.

The project has Core Data models (`.xcdatamodeld`), mapping models (`.xcmappingmodel`) and Intent definitions (`.intentdefinition`), which need `momc`, `mapc` and `intentbuilderc` respectively:

```
ERROR Core Data models (.xcdatamodeld) (AltStore.xcdatamodeld) needs momc, which is not available on this host; remove it from the target or contact us target=SideStore
```

kxbuild didn't include these three yet when I did the build; they will be released officially soon. My approach was not to build them: take the model, the 12 mapping models, the two `.intentdefinition` files and the widget that uses them out of the SideStore target, and use the compiled results from the official ipa directly. The Intent classes used in the code are written by hand in `AltStore/Intents/GeneratedIntents.swift`; they would normally be generated by `intentbuilderc`.

One more item is assets: kxbuild's `actool` uploads `.xcassets` to a server to compile and downloads the result. SideStore's icon assets are 6.5 MB, and that download was slow on that occasion — it hadn't finished after more than ten minutes. If all you need is the main executable, there is no need to wait: a failed asset compile doesn't affect linking, so the build can be stopped once the main executable has been produced, and the official assets used instead.

## 6. Replacing just one file

After working through the items above, the least-effort approach falls out naturally: **build only the main executable `SideStore.app/SideStore` from source and swap it into the official ipa of the same commit**. The UI, icons, data models, widget and Frameworks are all official originals. This has several advantages:

- Things that can't be built, or build slowly (models, Intents, assets), don't need to be built; the official ones are used. Models and Intents can now be built; assets still come from the official ipa.
- The interface files are also the official ones compiled by Xcode. Separately, I tried building the whole app myself; the compiled storyboards weren't exactly the same as the official ones, and two screens crashed when opened until the storyboards were modified. Replacing only the main executable sidesteps this kind of problem.
- The Bundle ID doesn't change, so iloader treats it as the official SideStore: App ID, App Group, certificate and pairing file all follow the official flow.

After the swap, a file-by-file comparison against the official ipa: 184 files, only the main executable differs, and the Bundle ID is the same. To install, don't choose the built-in SideStore in iloader; click Import IPA, select this ipa, and let iloader sign and install it. After that, signing in, connecting LocalDevVPN and refreshing all work the same as with the official build.

The precondition is that the main executable must be paired with the official ipa of the same commit; it can't be swapped into another version. There are also some known limitations:

- Only refreshing SideStore itself has been verified. Installing other apps and refreshing other apps with this build hasn't been tried.
- The main executable lacks the two classes `intentbuilderc` should have generated; the widget and the Siri and Shortcuts configuration may not work properly. Not tested. Since 2026-12-04 the Intent classes are generated by `intentbuilderc`, so this no longer applies.
- Don't switch the backend to `libimobiledevice` in settings; it was removed at build time. On the `heartbeat-latest` branch both backends are built in, but the heartbeat is only in the default `idevice` backend; `libimobiledevice`, as in the official build, has no heartbeat, so still don't switch.
- Don't update SideStore from within SideStore; the update puts the official build back.

## 7. On GitHub: one command to build the ipa

The heartbeat build's code and build script are at [iosxqpa/SideStore](https://github.com/iosxqpa/SideStore), based on the official nightly `0.7.0-20261027.1507+cd260851`. Submodules stay on their upstream commits; the changes live in `patches/` and are applied to the submodule working trees by the script. The README lists which files were changed and why.

With kxbuild installed and the license activated:

```bash
git clone --recursive -b heartbeat https://github.com/iosxqpa/SideStore SideStore-heartbeat
cd SideStore-heartbeat
./build.sh
```

The output is `build/SideStore-heartbeat.ipa`. The script does the following in order: checks the tools and the license; downloads the official nightly ipa and verifies its sha256, version and Bundle ID; initializes the submodules and applies the patches; resolves Swift packages and weakens the symbols in the downloaded `libem_proxy.a`; builds the main executable with kxbuild, unsigned, stopping once the executable is linked (add `--wait-actool` to wait for assets to finish compiling); and finally swaps the executable into the official ipa and compares file by file, failing if anything other than the main executable differs or the Bundle ID doesn't match. It can be run repeatedly; from the second run on, builds are incremental.

That is the version this article describes, on the `heartbeat` branch. The version updated along with kxbuild is on the `heartbeat-latest` branch: clone with `-b heartbeat-latest` instead of `-b heartbeat`; the differences are in the notes above and in its README.

The official nightly download URL is overwritten every time a new version comes out. Once that happens the sha256 no longer matches and the script stops. You then have to find the official ipa for `0.7.0-20261027.1507+cd260851` yourself and specify it with `OFFICIAL_IPA=<file>`. kxbuild itself works on Windows and Linux; this script is written in bash, and I have only run it on Linux.

Dependencies get updated, and if some day it no longer builds, you don't have to investigate from scratch yourself: hand the error to an AI and have it carry on fixing with kxbuild. The problems above were worked through exactly that way, one at a time.

SideStore is licensed under AGPL-3.0, and this repository keeps that license. If you distribute the built ipa, you must provide the source code along with it.

## 8. Going further: refreshing with your own Bundle ID

The heartbeat build fixes only one connection problem; everything else behaves exactly like the official build. Since it can be built, it can also be changed into what you want. This section describes another modification. This build is not published; I only explain how to make the change.

**To be clear up front: if you don't need it, don't change it.** With the official build (or the heartbeat build above) installed by iloader, refreshing already works. The change below only suits the case where you want to use a Bundle ID you already have and your own certificate, and don't want iloader to register a new App ID and request a certificate.

### Why the official build can't do it

When SideStore refreshes itself, the App ID it looks for is fixed at `com.SideStore.SideStore.<TeamID>`, regardless of which ID is actually installed on the phone. Installed by iloader, the ID is exactly that, and the refresh works. Installed under your own ID, it doesn't match: SideStore goes to register `com.SideStore.SideStore.<TeamID>`, which fails if a free account's App ID slots are used up; and even with a slot available, it downloads a profile for a different ID while the one on the phone expires anyway.

Other apps installed with SideStore are the same: the "Append Team ID" checkbox only applies at install time and goes back to the default on refresh, so if it was unchecked at install, the refresh can't find the app. iOS itself has no such restriction; it only requires the profile's Bundle ID to match the installed app.

### What to change

The refresh logic changes in just one file, `SideStore/Core/Operations/PipelineOperations/FetchProvisioningProfilesOperation.swift`, in three places:

- Finding the installed-app record: when refreshing or re-signing, use the record this operation is for directly, instead of matching by custom ID or re-signed ID (SideStore itself can't be matched that way).
- Whether the installed ID can be kept: originally this required the team to match **and** the ID to contain the Team ID; now it requires only the team to match.
- Extension IDs: originally the main app's ID was used directly; now it is the main app's ID plus the extension's own suffix.

After the change, whichever ID an app was installed with is the one that gets refreshed. Installing another app for the first time still follows the original rules; to use your own ID, turn on Customize AppID and leave Append Team ID unchecked.

The Bundle ID and team in the project are changed with kxbuild's project settings, and the build signs according to them, rather than modifying the built package:

```bash
P=AltStore.xcodeproj
kxbuild project add-setting --project $P --target SideStore --key PRODUCT_BUNDLE_IDENTIFIER --value <your Bundle ID>
kxbuild project add-setting --project $P --target SideStore --key DEVELOPMENT_TEAM --value <your Team ID>
kxbuild project add-setting --project $P --target SideStore --key CODE_SIGN_ENTITLEMENTS --value kxbuild.entitlements
kxbuild project add-setting --project $P --target SideBackup --key CODE_SIGNING_ALLOWED --value NO
```

SideBackup is another app bundled inside SideStore and re-signed by SideStore when it is used, so it isn't signed here. `kxbuild.entitlements` is a file containing an empty dictionary: your own profile has no App Groups, building with the original entitlements fails, and `add-setting` can't set an empty value.

### The cost: no App Group

With your own provisioning profile you don't get the App Groups and increased memory limit that iloader sets up automatically. When SideStore can't get the shared directory, it falls back to its own directory for the database and login data. Basic features work, but there is a chain of knock-on problems that have to be fixed together:

- "Cleanup already done" is recorded in the App Group; when it can't be recorded, the cleanup is redone on every launch, wiping the login information and certificate. Change it to record in Application Support when the shared directory isn't available.
- Long-pressing an app installed with SideStore crashes, because the backup directory is in the App Group and the code force-unwraps it. Change it so that without an App Group the menu doesn't show "Backup" and "Deactivate", and the corresponding operations return an error instead of running.
- The widget is gone too.

A few more things to know: the first profile you have to prepare yourself, and SideStore refreshes it from then on; a package you build yourself doesn't contain the certificate file iloader puts in, so import a p12 in SideStore and activate it first, then sign in; on the first refresh, SideStore turns on the App Groups capability for this App ID on Apple's side, not just downloads a profile. Newer upstream versions fail outright when the App Group isn't available instead of falling back to their own directory, so this modification can only be based on a version before that.

In my tests, the build modified this way successfully refreshed itself under its own ID, and installed another app under its own ID and then refreshed it, with no new App IDs created and the apps' data intact. Of course, this build also needs the heartbeat from earlier, or refreshing still gets dropped on this iOS 16 device.

## Closing

Looking back, the actual bug fix this time was seventy or eighty lines of heartbeat code in one file. What took the time was the build, and most of the places where the build got stuck were default assumptions of a project that had only ever been built on a Mac, exposed only on another kind of computer. Each of these problems has a cause and a fix; hand it to an AI to run, read, fix and run again with kxbuild, and it goes through.

Without a Mac, you can still build open-source iOS projects, and still change them into what you want.
