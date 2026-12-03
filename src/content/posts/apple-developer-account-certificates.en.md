---
title: Understanding iOS Developer Accounts, Certificates and Provisioning Profiles Without a Mac
description: Why a free account expires after 7 days, why certificates get revoked, what is actually inside a provisioning profile, and how to request certificates and upload an app to the App Store when you don't have a Mac.
tags:
  - iOS development
  - no Mac
  - developer account
  - iOS certificates
  - provisioning profile
  - iOS code signing
  - sideloading
  - App Store submission
  - AppUploader
  - kxbuild
publishedAt: 2026-11-30
series: SideStore and iOS Sideloading
seriesOrder: 2
updatedAt: 2026-12-03
---

After sideloading tools like SideStore and iloader sign in to your Apple account, they request certificates, register App IDs and generate provisioning profiles on their own, and the user hardly has to care. But once something goes wrong — an app suddenly won't open after a week, all your old apps crash after signing in with a different tool, a message says the quota is full — you need to know what each of these things is. And if you want to sign and publish yourself, there is no way around them.

This post goes through the whole system from the start: the account, the difference between free and paid, what questions signing actually answers, how to request certificates and profiles, and finally how to upload and publish without a Mac.

## First, an Apple Account

Apple ID has been renamed "Apple Account". You sign in with an email address or phone number plus a password. Registering doesn't require an Apple device: the web page [account.apple.com](https://account.apple.com) is the easiest, and you can also register from Apple Music on Windows or from an Android device.

You fill in name, birthday, email, password, and country or region. The country or region determines the App Store storefront and payment methods, and changing it later is a hassle, so pick the right one at the start. The payment method can be "None"; if you don't buy anything, there are no charges.

A phone number is unavoidable. The reason isn't the registration flow but two-factor authentication: Apple requires accounts with two-factor authentication to have at least one trusted phone number, two-factor authentication is the default security method for most accounts, and once a newly registered account has it on, it basically can't be turned off. In mainland China, Apple's documentation says a +86 number may be required; other regions don't restrict where the number is from, and the number can be changed after registration. A trusted device can only be an Apple device such as an iPhone, iPad or Mac. If you have none, verification codes can only reach you by SMS or voice call.

Two practical suggestions:

- If an iPhone is your only trusted device and your number is only on that phone, losing the phone means you can't receive verification codes and have to go through account recovery, which can take several days. It's best to register another number that has nothing to do with that iPhone.
- Third-party tools don't go through Apple's official sign-in UI and can't use your account password together with two-factor authentication directly. For those, use an app-specific password: generate one under "Sign-In and Security" on account.apple.com and enter it in the tool. It is also safer than your main password, and you can revoke it whenever you stop using it.

If registration says "Your account cannot be created at this time", it is usually risk control: try another device, another network, or wait a while. If it says the maximum number of free accounts have been activated on this device, the device has reached its limit; register on another device.

## Free accounts and the Apple Developer Program

An ordinary Apple Account is already a developer account. Go to [developer.apple.com](https://developer.apple.com/) and accept the developer agreement once; there is no separate registration. The only difference is whether you have joined the Apple Developer Program, the paid membership, about ¥688 a year. A free account shows up in Xcode as a "Personal Team", and it has its own Team ID too.

| | Free account | Apple Developer Program |
|---|---|---|
| Build and install on your own phone | Yes | Yes |
| Provisioning profile validity | 7 days | Up to 1 year |
| App IDs | Up to 10, each expiring after 7 days | Create as needed |
| Devices | Up to 3, expiring after 7 days | 100 per device type per year |
| Apps installed per device | Up to 3 | Unlimited |
| Development certificates valid at the same time | Up to 2 | Multiple |
| Wildcard App IDs | Not available | Available |
| Capabilities such as push and iCloud | Mostly unavailable; only a few such as App Groups | Available |
| Certificates section of the developer website | No access | Yes |
| TestFlight, App Store release | No | Yes |

One consequence in the table is not very visible: a free account can't get into Certificates, Identifiers & Profiles on the developer website, so you can't create certificates and profiles on the web yourself, and you can't delete App IDs either. These can only be handled by Xcode, or by tools like SideStore and iloader that call Apple's APIs on your behalf.

If you want to publish, you also choose between individual and organization. An individual account shows your real name in the store. An organization account shows the company name and lets you share the team with colleagues, but you have to apply for a free D-U-N-S number first and then wait for Apple to verify the organization. The Enterprise Program is only for distribution inside an organization and can't publish to the App Store.

### The three quotas of a free account

Apple's rules for a Personal Team are: at most 10 App IDs and at most 3 devices, all expiring after 7 days; and at most 3 apps per device. The three are counted differently:

- **The 10 App IDs expire on a rolling basis.** You can hold at most 10 at a time; each expires 7 days from the day it was created and its slot frees up automatically. It is not "10 per week". A free account has no way to delete them; you can only wait.
- **The 3 devices** work the same way, expiring on a rolling basis after 7 days.
- **3 apps per device is the number currently installed.** Uninstall one and you can install a new one. But uninstalling doesn't refund the App ID quota: the new app only installs if it reuses an existing App ID or there is still room.

A free account also can't get wildcard App IDs (the `com.example.*` kind); every Bundle ID needs its own explicit App ID. That is why sideloading tools adding a suffix to the Bundle ID eats quota. To save quota, Apple Developer Technical Support has suggested using the same Bundle ID for all your practice and test projects so they share one App ID. The cost is that apps with the same Bundle ID overwrite each other on the phone, so only one can be installed at a time.

### After the 7 days are up

An app signed with a free account expires after 7 days. The symptom: the icon is still there, and tapping it crashes or says it can't be verified.

What expired is the provisioning profile, not the code. Not a single byte of the app binary has changed, so it only needs to be re-signed and reinstalled, not rebuilt. Apple's documentation says "rebuild and reinstall the app", but that is from an Xcode user's point of view: in Xcode, one click on Run does build, sign and install together. A sideloading tool that only has an ipa can renew just the same.

A full renewal goes like this: if the App ID has expired, register a new one (using up one slot); if the device registration has expired, register it again; then re-sign with the existing certificate and a new profile, and install it back. The first two steps need to ask Apple over the network, so when the tools that depend on Apple login all fail together, it is these two steps that are stuck, not signing itself.

This also explains why the quota is 10: with 3 apps on the phone renewed every 7 days, you use 3 App IDs a week, and 10 is just enough.

Two more points. The certificate is not part of those 7 days; what expires in 7 days is the profile, the App ID and the device registration. A development certificate lasts much longer, usually a year — go by the expiry date on the certificate itself — so renewal generally doesn't require a new certificate. And reinstalling with the same Bundle ID and the same signing identity counts as an upgrade install, so the app's data is kept.

### Certificates full, certificates revoked

Many sources say a free account can only have one certificate at a time, and SideStore's UI says so too, but in fact you can have two. Request another while both exist and Apple returns error 7460, saying you already have a valid development certificate. When a sideloading tool hits this error it asks you to revoke an old certificate and request again. iloader's dialog has all certificates checked by default, and tapping Continue revokes them all, so look carefully at this step.

So switching devices or tools doesn't necessarily kill your old apps. Only apps signed with the revoked certificate are affected: the icon is still there and it crashes on launch, or installation reports `0xe8008024` or `0xe8008018`. Apps signed with the certificate that wasn't revoked are unaffected. To check whether a certificate has been revoked, you can query Apple's OCSP service with OpenSSL: `good` means valid, `revoked` means revoked.

Across multiple devices and tools, the right approach is not to switch accounts but to request the certificate in one place, export a `.p12` with the private key, and import it everywhere else. This is how Apple designed it in the first place: a team is allowed only one distribution certificate of each kind, requested by one person, exported, and handed to colleagues and build machines. If everyone requests their own, they start revoking each other's once there are two. When importing, the order must not be reversed: import the certificate first, then sign in. If you sign in first, the tool finds a certificate it has no private key for and prompts you to revoke it.

## Signing answers three questions

Before an iPhone installs any app, it confirms three things: who signed this app, which app it is, and which phones it is allowed on. The certificate answers the first; the provisioning profile answers the other two.

Building and signing are two separate things. You can build without a certificate; the output is just unsigned, and an iPhone refuses to install any unsigned app. This is also why the build can be handed to a tool like kxbuild (a cross-platform iOS build tool) on Windows or Linux, with signing handled separately.

### The provisioning profile: tying everything together

The core of the whole system is actually the provisioning profile (`.mobileprovision`), not the certificate. It is a signed plist, and you can open it on any OS:

```bash
openssl smime -inform der -verify -noverify -in profile.mobileprovision
```

The most important fields: `application-identifier` is the App ID; `DeveloperCertificates` is an array listing which certificates may sign; `ProvisionedDevices` is also an array, listing the UDIDs of the devices it may be installed on; `Entitlements` is what the app is allowed to use; `ExpirationDate` is when it expires. So a profile is one App ID, some certificates, some devices and a set of entitlements bound together.

Why is the certificate field an array? Because development certificates belong to individuals and distribution certificates belong to the team. A five-person team has five development certificates, and a development profile that lets all five sign has to include all five. When a certificate is close to expiring and a new one has just been issued, you can also include both old and new for a smooth transition.

Whether a device list is needed depends on the type of profile, not on free versus paid:

| What I want to do | Certificate | Profile | How it gets onto the phone |
|---|---|---|---|
| Debug it myself | Apple Development | Development | Install directly, only on phones with registered UDIDs |
| Give it to a few testers | Apple Distribution | Ad Hoc | Send the ipa directly, only for phones with registered UDIDs |
| Beta testing, App Store release | Apple Distribution | App Store Connect | No direct install; via TestFlight or the App Store |
| Internal company distribution | Apple Distribution (enterprise account) | In-House | No device limit, internal use only |

A free account can only get the Development type, which happens to be one that requires registering devices, so many people think "only free accounts need to register devices". In fact Development and Ad Hoc on a paid account need it just the same. Only App Store and In-House profiles have no device list, and neither of those can simply be installed straight onto a phone.

### Certificates: a `.cer` is not the whole certificate

The certificate answers "who signed it", and what actually does the signing is its private key. The two common types are Apple Development and Apple Distribution; the old names iOS App Development and iOS Distribution do the same job and still work. There is also the Apple Push Notification service SSL certificate, which is for a server sending push notifications, not for signing apps — don't confuse it with signing certificates.

The `.cer` you download from Apple's website can't sign anything by itself; it contains only the public-key certificate, not the private key. There are only two ways to turn it into a usable `.p12`: combine the `.cer` with the private key from when you generated the certificate signing request (CSR), or export the certificate together with its private key from Keychain Access on a Mac. If the private key is lost, you can only request a new certificate.

### A few terms

The Bundle ID is the identifier written in the app, like `com.example.myapp`, and it has to match exactly in three places: the project settings, the provisioning profile, and the app record in App Store Connect. The App ID is "Team ID + Bundle ID", the full identity in the developer system; it is not the same thing as the Bundle ID. The Team ID is the team's 10-character identifier. A free account can't get into the developer site to see it, but it can be read from `TeamIdentifier` in a profile. When you re-sign someone else's app, the Team ID becomes your own, and things that were bound to the original developer's Team ID, such as Universal Links and shared keychains, no longer match. The UDID is each iPhone's unique identifier; when an app won't install on a new phone, most likely the new UDID hasn't been registered.

### Where the wall of a free account is

The limit of a free account is not "can it be installed" but "which features are broken after it is installed". Network requests, local notifications, camera, photos and location, local storage, third-party sign-in such as WeChat or GitHub, audio and video, WebView — none of these need a switch turned on in the developer site, and apps built with a free account can use them all. What you can't get is most of the capabilities that have to be enabled on the App ID: server push (JPush and FCM also end up going through Apple's push service on iOS), Universal Links, iCloud, Sign in with Apple, in-app purchase, and so on. In Apple's comparison table a free account can enable only a few; the commonly used ones are App Groups and Keychain Sharing, plus HealthKit, HomeKit and a few others. Home-screen widgets are a typical case: App Groups can be enabled, but group names are unique across all of Apple, so a sideloading tool can only register a new name under your team, while the app's code has most likely hard-coded the author's original name. The widget can't read the main app's data, so even when installed it is mostly empty. On top of that, every extension takes its own App ID, which is also why sideloading tools commonly offer a "remove app extensions" option.

## Requesting certificates and profiles yourself

Paid members can create certificates, App IDs, devices and profiles entirely in [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources) on the developer website. Xcode is just a graphical front end to the same resources; the whole process needs neither Xcode nor a Mac.

Step one is generating the certificate request. A CSR hands your public key to Apple in exchange for a certificate, while the private key stays with you the whole time. OpenSSL does this on any OS:

```bash
openssl req -new -newkey rsa:2048 -nodes \
  -keyout ios.key -out ios.csr \
  -subj "/emailAddress=you@example.com/CN=Your Name/C=CN"
```

Keep `ios.key` safe. Then on the website, click the plus button under Certificates, choose Apple Development or Apple Distribution, upload `ios.csr`, and download the issued `.cer`. Next, register an explicit App ID under Identifiers and enter the Bundle ID; if you need capabilities like push or App Groups, check them at this step. For debugging or Ad Hoc, register the phone's UDID under Devices. Finally, under Profiles, choose the type, the App ID, the certificates and the devices, then generate and download the `.mobileprovision`.

Combine the `.cer` and the private key into a `.p12`:

```bash
openssl x509 -in development.cer -inform DER -out development.pem
openssl pkcs12 -export -inkey ios.key -in development.pem -out development.p12
```

Some older tools can't read a p12 exported by newer versions of OpenSSL; in that case add `-legacy` after `pkcs12 -export`. After exporting, you can check it with `openssl pkcs12 -in development.p12 -info -noout`.

Whatever build method you use, what you need in the end is the two files, `.p12` and `.mobileprovision`, plus a few values: the p12 password, the Bundle ID and the Team ID. All of them can be prepared in advance and given to CI. Note that some profiles generated by Xcode's automatic signing don't appear in the Profiles list on the website; when building outside Xcode, use ones created manually on the web.

Roles in a team differ too: Account Holder and Admin can create and revoke development and distribution certificates; an ordinary Developer can't create distribution certificates, and creating development certificates requires being granted that permission separately.

## Leaving it to tools

Every step above can be done by hand, but clicking through item by item and typing command after command is tedious, so there are tools that bring all of it into one interface. They are a convenience, not a requirement.

**AppUploader** is a desktop tool for requesting certificates, generating profiles and uploading ipa files when you don't have a Mac. It has desktop versions for Windows, macOS and Linux, and comes with a command-line tool, `appuploader-cli`. What it does maps one-to-one onto the steps above:

- **Certificates**: development, distribution and push certificates can all be requested. Enter a name and a p12 password and you download the `.p12` directly; the private key is generated locally, and you don't have to run OpenSSL yourself. You can choose to back up the p12 to appuploader.net and download it again on another computer.
- **Bundle IDs, devices, profiles**: create Bundle IDs and change capabilities in the same interface; read the UDID from a phone over a cable (Windows needs Apple's drivers) or get it by scanning a QR code; profiles can be created for development, Ad Hoc, App Store and enterprise distribution.
- **Upload**: select the ipa and click upload, or use `appuploader-cli build upload` on the command line. The interface has several upload channels; if one fails, switch to the "legacy channel" or another network.
- **TestFlight, store metadata, submission**: these can already be done on the App Store Connect website, and it can do them too; screenshots and preview videos can be uploaded in batches. The command-line `release` chains certificates, profiles, upload, screenshots and submission into one pipeline; releasing after approval is a separate run you do yourself.
- **Building**: not covered. The ipa has to be built first, for example with kxbuild.

A free Apple account can sign in too (check the "have not paid the 688 fee" option at login), but it can only create development certificates. It can't create distribution certificates, upload or publish, or use push; it gets at most 3 test devices and profiles of at most 7 days. Those are Apple's limits on free accounts and have nothing to do with whether you pay for the tool. The tool itself is charged by time; after downloading you can use all features free for 7 days. An activation code is bound to an Apple account, with no limit on the number of computers. That money is separate from the Apple Developer Program's annual fee.

There are three ways to sign in: Apple ID plus password, Apple ID plus app-specific password, or an App Store Connect API key. Before uploading an ipa, you must set an app-specific password in the tool. Neither the website nor the privacy policy says whether your account password or ipa passes through their servers. All that can be said for certain is that the certificate private key is generated locally, and a p12 you chose to back up is uploaded to appuploader.net. If you care about account security, sign in with an app-specific password or an API key rather than your main password, and revoke it on Apple's side when you no longer use it.

If you only want to sideload apps onto your own phone, sideloading tools are more direct. **iloader** signs in to your Apple account on the computer, then automatically registers the device, requests a certificate, registers the App ID, and installs SideStore on the phone. **SideStore** then refreshes on the phone by itself, with no need to find a computer every 7 days. The certificates they request are subject to the same two-certificate limit described above.

## Uploading and publishing

There are three ways onto a device: direct install (with a Development or Ad Hoc profile, registered phones only), TestFlight, and the App Store. The latter two both use an App Store Connect profile and require uploading the ipa to App Store Connect first. After the upload, wait a while for Apple to process it; then testers can install from TestFlight, or you submit for review and it goes live once approved.

There is a well-hidden trap here: a package built with a Development or Ad Hoc profile also uploads successfully, but TestFlight can't install it and review will reject it — and the upload step reports no error. So which route you take decides which set of certificate and profile you should have prepared earlier.

Without a Mac, the only really troublesome step is the upload. TestFlight settings, store information and submitting for review are all done on the App Store Connect website and never needed a Mac anyway. The upload options are:

- Xcode and `altool` are Mac-only.
- Apple's official Transporter has Windows and Red Hat Enterprise Linux versions and can sign in with an API key; however, there are quite a few reports on the developer forums of the Windows and Linux command-line versions failing to upload.
- The App Store Connect API has a Build Uploads endpoint, which the official documentation lists alongside Xcode and Transporter as an upload method, but you have to write the calls yourself.
- The open-source [ios-uploader](https://github.com/simonnilsson/ios-uploader) works on all three operating systems and signs in with an Apple ID plus app-specific password.
- In AppUploader, select the ipa and click upload, or use `appuploader-cli build upload` on the command line.

The build step can be handed to kxbuild, which produces an ipa on Windows or Linux; connect that to any of the upload methods above and the whole route needs no Mac. If the upload says the build number already exists, `CFBundleVersion` duplicates an earlier upload; raise it and build again.

## Troubleshooting

Some common symptoms: the build succeeds but won't install on the phone — most likely the output isn't signed, or the profile doesn't include this phone's UDID. "Untrusted Developer" — go to Settings → General → VPN & Device Management, tap the developer name and trust it; the phone must be online when you do. It suddenly won't open after a week — the free account's profile has expired; re-sign and reinstall. You only have a `.cer` and can't sign — the private key is missing. `The executable was signed with invalid entitlements` — commonly an extension is using another team's profile; use profiles from the same team for the main app and every extension, each with its own Bundle ID, and rebuild the whole project. Xcode says a personal development team does not support some capability — a free account can't get that capability; either remove it or join the paid program.

When troubleshooting, walk back along the signing chain one link at a time: is the certificate there, is it a p12 with the private key, has it been revoked somewhere else; which type is the profile, does it match the certificate, has it expired; is the Bundle ID the same in the project, the profile and App Store Connect; is this phone's UDID registered; does the feature in use need a capability, and if a free account can't get it, the feature itself is broken.

Once these are clear, whether you are using SideStore or iloader, or requesting things on the web yourself and uploading with AppUploader, you will know which link an error is stuck on.
