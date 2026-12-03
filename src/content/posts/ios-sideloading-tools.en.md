---
title: "iOS Sideloading Tools: Categories, How They Work, Their Limits, and Where SideStore Setup Usually Gets Stuck"
description: To put an app on an iPhone without going through the App Store, there are tools like AltStore, SideStore, Sideloadly, LiveContainer and TrollStore. This post covers how each of them solves the "install" step, where the walls of a free Apple account are, how to refresh after expiry, and the two places SideStore setup most often gets stuck — the LocalDevVPN IPs and the Anisette login. None of it needs a Mac; it works on Windows and Linux.
tags: [iOS sideloading, SideStore, AltStore, LiveContainer, iloader, LocalDevVPN, Anisette, free Apple account, iOS code signing, no Mac]
publishedAt: 2026-11-30
series: SideStore and iOS Sideloading
seriesOrder: 1
updatedAt: 2026-12-03
---

What tools exist today for installing apps on an iPhone without the App Store, what each of them relies on, how far a free account gets you, and the two places SideStore setup most often gets stuck.

## The phone can sign, but it can't install

To understand any sideloading tool, first separate two things: signing and installing. Signing means signing the app with a private key and attaching a provisioning profile. It is pure computation, and the phone's CPU is more than enough for it. Installing means actually writing the signed package into the system and registering it as an app, and under normal conditions the phone cannot do that by itself.

Installing an app that doesn't come from the App Store on iOS has to go through the `installation_proxy` service in `lockdownd`. That service only accepts requests from a trusted computer, over the usbmuxd protocol on USB or over Wi-Fi sync. Ordinary apps on the phone live in a sandbox and have no permission to call it to install other apps. This is a core iOS security boundary: if apps could freely install apps, App Store review would be meaningless.

So the computer's role in sideloading has never been signing; it is installing. The differences between the tools below mostly come down to how each one solves the "install" step.

## The wall of a free Apple account

Most sideloading tools use your own Apple account for development signing. A free account is enough, so they all share the same set of limits. Provisioning profiles expire after 7 days; after that the icon is still there, but the app crashes on launch. You get at most 10 App IDs, and each one frees its slot automatically 7 days after it was created — it is a rolling window, not a reset every Monday. At most 3 devices, also expiring on a rolling basis. Each device can have at most 3 apps installed at the same time; uninstalling one lets you install a new one, but uninstalling does not give the App ID slot back. At most 2 development certificates; when they are full the tool asks you to revoke an old one, and every app signed with the revoked certificate stops working. Capabilities like push notifications, iCloud and Universal Links are not available to free accounts.

Within these limits, registering the device, creating the App ID, requesting the certificate, generating the profile, re-signing and installing are all done for you by the tool; you don't have to click through the developer website item by item. What you do yourself: tap "Trust" on the phone the first time the computer connects; after installation, trust the developer under Settings → General → VPN & Device Management, with the phone online at that moment; and prepare an account. I recommend registering a separate account used only for signing — quotas and certificates are counted per account and will compete with your main account.

If you want to manage certificates and profiles yourself, or plan to publish to the App Store later, you can use AppUploader: requesting certificates, generating profiles and uploading ipa files are all in there, it has Windows, macOS and Linux versions, and no Mac is needed.

## Category one: sign with your account, then find a way to install

**AltStore Classic** was one of the earliest. AltStore on the phone has no permission to install apps, so it hands the job to AltServer on the computer. That makes the computer a long-term dependency: it has to be awake, on the same Wi-Fi as the phone, with AltServer running, before a refresh can happen.

**SideStore** is a fork of AltStore whose goal is to need a computer only the first time. It makes the phone pretend to be that computer: `minimuxer` re-implements the usbmuxd protocol inside the sandbox, LocalDevVPN builds a local loopback tunnel on the phone, and the phone behaves as if a computer were connected to it, talking to its own `lockdownd`. The reason a computer is still needed the first time is that `lockdownd` requires pairing with a genuinely trusted computer first, which produces a pairing file; after that, SideStore uses this file to impersonate that computer. Pairing files do become invalid — after a system update, a device reset, or for no apparent reason — and then you have to go back to the computer and generate a new one.

**iloader** is a desktop tool commonly used to install SideStore. Pick the device, sign in, and it registers the device, requests a certificate, registers the App ID, creates the App Group, enables the increased memory limit, installs SideStore, and puts the pairing file in place. It only accepts certificates it requested itself; the same computer and the same account reuse that one certificate, and you cannot import an existing p12.

**Sideloadly** is a closed-source, free desktop tool for Windows and macOS. You install over USB every time, and there is no automatic refresh. It has the most advanced options: change the Bundle ID, change the app name, lower the minimum OS version, remove app extensions, inject dylibs and frameworks, sign with a p12. It has the best support for modified ipa files.

**Feather, ESign, Scarlet** and similar tools sign on the phone without a computer, but generally require you to supply your own `.p12` certificate, which means you need a developer account first. The ones advertising "unlimited apps" mostly use enterprise certificates; Apple revokes enterprise certificates, and when that happens every installed app stops working with them. Don't rely on that.

## Category two: bypass installation, or use the official channel

**LiveContainer** is not an installer; it is a container. It does not actually install the target app. Instead it loads the app's binary as part of itself, so the system sees only one app and one App ID. That gets around the 3-app and 10-App-ID limits, and the number of things to refresh drops from N to 1. But it is itself an ipa and has to be installed by some other tool first; there is a standalone official build and a build with SideStore built in. It requires iOS 15 or later, and multitasking needs 16 or later. The costs are real: app extensions are not supported at all, so widgets don't exist; remote push is unavailable; permissions are global, so if one app in the container asks for the camera, the others share it; there is no sandbox isolation between apps in the container, so one app can read another's data. The project has specifically warned that closed-source third-party builds can access the data of every app in the container, including login credentials.

**TrollStore** uses a flaw in the system's signature verification. Apps installed with it are permanent: no expiry, no Apple account needed. But it only supports iOS 14.0 beta 2 through 16.6.1, 16.7 RC and 17.0, and new devices can't be downgraded to those versions, so for most people this road is already closed.

**AltStore PAL** is an alternative app marketplace that Apple opened in the EU under the DMA. Apps are notarized by Apple and don't expire, but it is EU-only.

## How to refresh after expiry

"Refreshing" means asking Apple for a new provisioning profile and installing it on the phone. What I saw with SideStore: a refresh only replaces the profile, the app is not reinstalled, and all data stays; the phone ends up with several old and new profiles, and the one that expires last is what counts.

The tools differ a lot here. Sideloadly doesn't handle it: plug in and reinstall every 7 days. AltStore Classic is semi-automatic, with a hard dependency on the computer. SideStore is designed to refresh periodically in the background, but in practice iOS background scheduling limits it and you often have to open the app and tap manually; add the fact that pairing files become invalid, and "automatic in theory" is the more accurate description. LiveContainer only refreshes the container itself, and the apps inside live on with it. TrollStore doesn't expire. Profiles from a paid developer account are valid for a year.

The three problems each have a fix, and the fixes can be stacked: if multiple devices and tools keep revoking each other's certificates, share one certificate; if you can only install 3 apps, use LiveContainer; if you don't want to turn on a computer to refresh, use SideStore. Sharing a certificate has an order that must not be reversed: in the new tool, import the certificate first, then sign in. If you sign in first, the tool finds a certificate it has no private key for and pops up a prompt asking you to revoke it; one tap and every device signed with that certificate is dead.

## What to do if you have the source code

These tools take an `.ipa`, and they do the signing themselves, so you don't need to prepare certificates. An ipa is essentially a zip containing a `Payload` directory with the compiled `.app` inside. The flow is: build the `.app` from source, package it as an ipa — unsigned is fine — and hand it to the tool to re-sign with your account and install. If you don't have a Mac, the build step can be done with kxbuild (a cross-platform iOS build tool), which works on Windows and Linux.

A few details worth knowing in advance. Flutter apps must be built in Release; Debug builds won't open without a computer attached. Use an English app name: SideStore's docs say registering the App ID fails when the name contains non-ASCII characters. Every app extension takes its own App ID, and 10 run out fast on a free account, so extensions usually have to be removed.

Also, AltStore and SideStore rewrite the Bundle ID by default. SideStore appends the Team ID to the original and registers that as a new App ID. This avoids conflicts with the same app from the App Store, but it takes up a slot. Things anchored to the Bundle ID stop matching too: reads and writes to a hard-coded shared keychain access group fail, which shows up as login state not being saved; Universal Links break, and tapping a link only opens the browser. In SideStore you can turn on Customize AppID under Settings → User Customizations and uncheck Append Team ID at install time to keep the existing ID. But note that the official build only recognizes the Team-ID-appended form when refreshing; if you install without appending, the refresh won't find it.

## Installing SideStore: watch a tutorial first

For how to install, I recommend the Bilibili video by creator 张大帆, "[LiveContainer+SideStore 安装新方法！让 iPhone 无限安装 iPA](https://www.bilibili.com/video/BV1UNyRzYEdx)" (in Chinese). Follow it once and you'll have it installed. Below I only add the two places where people most often get stuck, plus a few scattered pitfalls.

## Sticking point one: LocalDevVPN's two IPs

Before SideStore installs or refreshes an app, you have to open LocalDevVPN and tap Connect. LocalDevVPN is on the App Store, but not in the mainland China store; you need an account from another region to download it.

LocalDevVPN's settings have two IPs that are very easy to mix up. **Tunnel IP** is the phone's own address on the tunnel interface, that is, the source of the requests SideStore sends; the default is `10.7.1.1/32`. **Device IP** is which addresses go through the tunnel — it is a range — and the default is `10.7.0.1/32`. LocalDevVPN swaps the source and destination addresses of every packet that enters the tunnel and puts it back, so the phone thinks another machine is connecting to it.

SideStore has its own Device IP, under Settings → Connection Config. That one is the specific address to connect to; leave it empty and SideStore finds one from the tunnel's routes. What goes here is an address inside LocalDevVPN's Device IP range, not the Tunnel IP. The Tunnel IP is the phone itself. If you enter it, tapping Confirm with Use Local VPN turned off will still say it is reachable, but the real connection is refused by iOS with `Operation not permitted`.

Try the defaults first. If the defaults don't connect, change it like this: in LocalDevVPN, set Settings → Device IP to `10.7.0.0/24`, save, and reconnect; then in SideStore's Connection Config, turn off Use Local VPN, set Device IP to `10.7.0.1`, and tap Confirm. If it shows Reachable, it's right. After the VPN reconnects, come back and tap Confirm once more to check it is still Reachable.

Why would the defaults fail? From packet captures, I saw that LocalDevVPN 1.3.0 also uses the Device IP as the "VPN server address", and packets sent to that address went out over Wi-Fi instead of into the tunnel. After changing to `/24`, the address that goes over Wi-Fi becomes the first one in the range, `10.7.0.0`, and `10.7.0.1` goes into the tunnel. But when SideStore picks an address automatically it takes only the start of the subnet, `10.7.0.0` — exactly the one that goes over Wi-Fi — so `10.7.0.1` has to be entered by hand. I have only tested this configuration on one phone; other phones may not need the change.

## Sticking point two: switch the Anisette server before signing in

When SideStore signs in to your Apple account, it has to send anisette data along. It can generate that on the phone (On-Device Anisette) or request it from an anisette server. The on-device kind emulates the Android version and may not work; since October 2026 the community has moved to anisette servers that emulate Mac and Windows.

The order is: switch the server first, then sign in. Go to Settings → Anisette Servers and pick another server; if On-Device Anisette is on, turn it off first under Settings → User Customizations. Then sign in under Settings → Sign in with Apple ID: enter the account and password, choose Apple Devices as the verification method, and enter the code. On my phone, the official build signed in successfully with `new.ani.sidestore.io`.

Using a third-party anisette server means connecting to someone else's server, but the account and password are sent only to Apple.

## A few other scattered pitfalls

When selecting the device in iloader, the phone needs a lock-screen passcode, otherwise you get `MissingValue` and the device can't be selected; you can turn the passcode off again once the pairing file is in place. When iloader says the certificate limit has been reached, the dialog has all certificates checked by default, and tapping Continue revokes every one of them. Tap Cancel, or expand the list and leave only the one you want to revoke. When you see `Not enough available app IDs`, an extra certificate may already have been requested before the error; if you don't have enough slots, don't go down this path yet.

The SideStore built into LiveContainer only reads the pairing file automatically on first launch. A new one placed later is not read automatically and has to be imported manually in SideStore. When installing an ipa from Files in SideStore, tap confirm quickly once the confirmation dialog appears; wait too long and it reports the file can't be found. Just select it again.

## What to do about InvalidVPN

Some iOS 16 devices may hit InvalidVPN: sign-in works, the connection works, and the moment you install or refresh an app, the phone drops the connection. Although the name has VPN in it, that is only how SideStore categorizes this kind of error; it doesn't mean the VPN is down. In the same log, connecting to the phone and requesting the profile from Apple both succeed.

The cause is a missing heartbeat: the phone periodically checks that a "computer" connected over the network is still there, SideStore doesn't answer, and it is disconnected as soon as it starts a new service. Other phones on the same iOS 16 don't run into this. For how it was tracked down, how to fix it and how to build the fix, see the other post, "Having AI Patch and Build SideStore with kxbuild".

## Risks

All of these tools use your Apple account to call developer APIs. Once more: it is best to use an account dedicated to signing. They share the same kind of login channel, and starting in October 2026 there were occurrences of `-80045`: Apple rejected this kind of login in bulk before even checking the password, changing the password didn't help, and every tool that depends on Apple account login stopped working at once. Enterprise-certificate schemes can be revoked at any time. Closed-source third-party builds, especially containers, can see the data of every app inside them.

## Summary

The phone can sign but can't install; all the complexity of sideloading tools comes from that. The wall of a free account is not "can it be installed" but 7 days, 3 apps, 10 App IDs, and the fact that capabilities like push and Universal Links don't work after installation. SideStore lets the phone be its own computer, needing a real one only the first time. When setting it up, remember two things: what you enter in SideStore is an address from the Device IP range, not the Tunnel IP; and switch the Anisette server before signing in. None of this needs a Mac.
