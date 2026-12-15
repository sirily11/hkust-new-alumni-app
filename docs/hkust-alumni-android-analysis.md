# HKUST Alumni Android App — Technical Reverse-Engineering & Native Swift Recreation Guide

**Analyzed artifact:** `Alumni_APP_v3-0-20-26032301.apk` / decompressed folder `Alumni_APP_v3-0-20-26032301/`  
**Package:** `hk.ust.alum` · **Version:** 3.0.20 (versionCode `26032301`) · **App name:** HKUST Alumni  
**Platform:** Android, React Native 0.74.4 (minSdk 23, target/compileSdk 35)  
**Analysis date:** 15 Dec 2026  
**Companion:** [HKUST Alumni App — User Stories, Screen Recordings & Visual Flow Guide](./hkust-alumni-user-stories.md) (20 user stories with MP4 recordings, posters and related screenshots)

> **About the screenshots in this document:** The APK is a release build of a React Native app and there is no source project or runnable emulator in this workspace. All screenshots in [§7](#7-screens--views-with-screenshots) are **high-fidelity UI reconstructions rendered from the decompiled React Native layout/styles, the app's own extracted image assets, and live public API data** (onboarding art, news, offers, home icons, etc.). They are not raw device captures. Where an API requires login or returned no records (events/highlights/user data), representative sample data is shown and marked as such in the screen notes. Use them as layout/flow references, not as pixel-authoritative captures of authenticated screens.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [App Identity, Build & Architecture](#2-app-identity-build--architecture)
3. [Technical Stack & Native Modules](#3-technical-stack--native-modules)
4. [Configuration, Environments & Live API Checks](#4-configuration-environments--live-api-checks)
5. [Authentication, Session, App Lock & Push Lifecycle](#5-authentication-session-app-lock--push-lifecycle)
6. [API Reference & Data Models](#6-api-reference--data-models)
7. [Screens & Views (with Screenshots)](#7-screens--views-with-screenshots)
8. [Navigation Map — “Click which button → which page”](#8-navigation-map--click-which-button--which-page)
9. [Behavioral Details for Swift Recreation](#9-behavioral-details-for-swift-recreation)
10. [Appendices](#10-appendices)

---

## 1. Executive Summary

The HKUST Alumni Android app is a **React Native 0.74.4** application with an **unbundled Metro JavaScript bundle** (`assets/index.android.bundle` + 2,163 files in `assets/js-modules/`). The JS is production-minified but fully readable, so all screens, navigation calls, state, API endpoints and storage keys could be recovered.

Key facts for a native Swift rebuild:

| Area | Finding |
|---|---|
| UI framework | React Native 0.74.4 + NativeBase + `react-native-vector-icons` (MaterialIcons, FontAwesome, Entypo, Fontisto, AntDesign, Octicons, SimpleLineIcons, MaterialCommunityIcons) |
| Navigation | `react-native-router-flux` (`Actions.<scene>()`), a root stack with ~43 named scenes, a 3-tab bottom bar (**Home / Notifications / Me**), and modal WebView/HTML pages |
| Backend base URL | `https://w5.ab.ust.hk/msalum/api` (the bundle exports the `prod_cn` config, but URL is the same in `prod` and `prod_cn`) |
| Active authentication | **Microsoft Entra ID OAuth** inside a `WebView` (`GET /app/auth/legacy-cas/url` → `login.microsoftonline.com/.../oauth2/v2.0/authorize` → redirect to `hk.ust.alum://login` → `POST /app/auth/legacy-cas/auth`). Older email/password login exists but auto-redirects to the WebView login and is effectively legacy/unused. |
| Token transport | `Authorization: Bearer <token>` on all requests (if stored); JSON `Accept`/`Content-Type` headers |
| Response envelope | `{ "meta": { "code": 200, "message": "Success" }, "data": { ... } }`; network failures synthesize `meta.code = 598` |
| Session invalidation | `meta.code` **4031** or **4032** → clear token/user/PIN/biometric keys → native alert *“Session expired. You would be logged out of your account.”* → app restart |
| Local persistence | `@react-native-async-storage/async-storage` (13 keys; token, PIN, eCard cache, push token, redirects). PIN is stored in plain AsyncStorage (security improvement opportunity for Swift: Keychain). |
| Payments | Event payments: Alipay native SDK (`RNAlipay`) for `alipay_cn_app`/`alipay_hk_app`, otherwise WebView payment gateway + URL callback handling/polling. Subscription payments: WebView gateway + `verifySubscription` when URL contains `verify?invoiceNumber`. |
| Push | Alibaba Cloud EMAS/Agoo push + vendor channels (Huawei, Xiaomi, OPPO, Vivo, Meizu) + FCM, wrapped by `AliyunPush` native module; local notifications via `@react-native-community/push-notification-ios`/Wix notifications. On `android-cn` locale, `PUSH_TOKEN` is the Aliyun device ID; on iOS/world it is the APNs/FCM device token. |
| App lock | Optional 4-digit PIN stored in AsyncStorage + optional biometric unlock (`react-native-touch-id`, Android fingerprint). |
| App-critical boot rule | On launch: version check → maintenance check → onboarding (if `@DONE_ONBOARD != "done"`) → if logged in, `/app/users/me` + update push token + require profile `barcode` (otherwise upload-photo page) → optional app-lock screen → main tabs. |
| Current production data (15 Dec 2026) | System operational (`system_status: true`); 2 news items; 4 onboarding slides; 0 home highlights; 0 events; 50 alumni offers; 12+ campus offers; 4 transit routes; Android v3.0.20 is listed in `supported_versions`, so the forced-update alert does *not* appear for this build today. |

---

## 2. App Identity, Build & Architecture

### 2.1 Android manifest highlights

| Item | Value |
|---|---|
| Application ID | `hk.ust.alum` |
| Version name / code | `3.0.20` / `26032301` |
| Min / target / compile SDK | 23 / 35 / 35 |
| Main activity | `hk.ust.alum.MainActivity` (`MAIN` + `LAUNCHER`) |
| Application class | `hk.ust.alum.MainApplication` |
| Deep-link scheme used by login flow | `hk.ust.alum://login` (handled inside the CAS `WebView` navigation callback, not via an Android intent-filter) |
| Cleartext traffic | `android:usesCleartextTraffic="true"` (dev configs use `http://10.0.2.2:3100` / `http://localhost:3100`); production base is HTTPS |
| Backups / RTL | `allowBackup="false"`, `supportsRtl="true"` |
| Native ABIs packaged | `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64` |
| Notification channels | Created in `MainApplication` before RN init (local/default channel + Alibaba push init) |
| Firebase | `google-services` Firebase Analytics/Messaging/IID present; default notification icon `@7f080129`, color `@7f060031`; metadata values include `hkust-alum-apps` / `https://hkust-alum-apps.firebaseio.com` |
| Alibaba push metadata | `com.alibaba.app.appkey = 31807244`, `com.alibaba.app.appsecret = 536393a6207396976cf69134ddda8909` (embedded in the APK — **do not copy the secret to an iOS app**; route push through your backend/APNs/FCM) |
| Alipay SDK | `com.alipay.sdk.*` activities (`H5PayActivity`, `PayResultActivity`, etc.) + custom native module `RNAlipay` |
| Image pickers/cropper | `com.imagepicker.*` and `com.reactnative.ivpusic.imagepicker.*` providers, `com.yalantis.ucrop.UCropActivity` |
| File providers | `hk.ust.alum.provider`, `hk.ust.alum.imagepickerprovider`, `hk.ust.alum.fileprovider` |
| Other native activities | `androidx.biometric.DeviceCredentialHandlerActivity`, `com.jakewharton.processphoenix.ProcessPhoenix`, `com.wix.reactnativenotifications` services, `org.wonday.aliyun.push.ThirdPartMessageActivity`, Huawei HMS/UpdateSDK, Xiaomi/OPPO/Vivo/Meizu push services |

**Manifest permissions** (deduplicated):
`INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `ACCESS_FINE_LOCATION`, `READ_PHONE_STATE`, `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `GET_TASKS`, `REORDER_TASKS`, `CAMERA`, `WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_EXTERNAL_STORAGE`, `USE_FINGERPRINT`, `USE_BIOMETRIC`, `POST_NOTIFICATIONS`, `com.google.android.gms.permission.AD_ID`, `com.google.android.c2dm.permission.RECEIVE`, badge-count permissions for Samsung/Sony/HTC/Huawei/OPPO/etc., and custom push permissions (`MIPUSH_RECEIVE`, `C2D_MESSAGE`, `AGOO`, `ACCS`, etc.).

### 2.2 JavaScript bundle structure

- `assets/index.android.bundle` (~8.7 KB) is the Metro **unbundled** loader. It initializes core and calls `__r(0); __r(1);`.
- Module `1` registers `AppRegistry.registerComponent("HKUSTAlumni", () => App)` (module `473`), whose root component is in module `474`.
- `assets/js-modules/` contains **2,162 module files** (`0.js` … `2165.js`), each `__d(factory, id, [dependencies])`.
- App-specific code (screens, services, components) is mostly in modules **1242–2165**; API client/config/services are in modules **549–592**; the scene router is module **474**; the entry wrapper is module **1**.
- Useful module index for further extraction:

| Module(s) | Responsibility |
|---|---|
| `474` | Root app: React Native Router Flux scene registry, theme, nav bar styles, logged-in tab gating |
| `1`, `473`, `2165` | `AppRegistry` entry, `App` wrapper, component name `HKUSTAlumni` |
| `551` | `fetch` API client (GET/POST/PUT/PATCH/DELETE, query string builder, auth headers, 4031/4032 handling, network error 598) |
| `552` | AsyncStorage key constants |
| `553`–`567` | Environment configs (14 variants); `553` re-exports `prod_cn` |
| `549` | API service aggregator (`api.auth`, `api.events`, `api.users`, `api.fbs`, …) |
| `550`, `568`–`592` | One module per API domain (endpoint definitions) |
| `1243` | Splash/boot flow (version, maintenance, onboarding, login, profile photo, app lock) |
| `474`, `534`, `594` | Router provider, CAS WebView login, router flux export |
| `1246` | Legacy email/password Login page (auto-redirects to CAS) |
| `1252` + `1253`–`1274` | Home screen + eCard FAB, highlights carousel, icon grid, news cards, popups |
| `1321`–`1324`, `1382`–`1384`, `1405`, `1411` | Onboarding, happenings list/detail, news detail, highlight detail, registration form/preview/success |
| `1375`–`1381` | Notifications list/item/empty state, Me screen, membership row |
| `1412`–`1417`, `1590` | USTransit, Job Board + filters/disclaimer, Job detail |
| `1591`–`1594`, `1612`, `1969`, `1980`, `2152` | Library, Subscription, Alum eCard page, QR/barcode, card image WebView |
| `1982`–`1992` | Savings tabs, offers, coupons, coupon redeem/QR modals, offer detail |
| `1993`–`1996` | Parking privileges + modal, Give to UST WebView |
| `1997`–`2037` | Facility booking, modals, booking card, calendar/timeslot page, sports application |
| `2083`–`2088`, `2126`–`2127` | Edit profile, push settings, app-lock settings/enter/choose PIN |
| `1242`, `1245`, `1247`–`1251` | Loading spinner, `isLoggedIn()` helper, custom Dialog/ProgressDialog/ConfirmDialog/TouchableEffect |
| `2150`, `2153`, `2155`, `2157`, `2164` | Payment WebView, maintenance page, push notification wrapper, profile photo upload, privacy policy agreement |

---

## 3. Technical Stack & Native Modules

### 3.1 JavaScript libraries (confirmed via code, strings, and autolinked native packages)

| Layer | Library / component | Swift / iOS replacement hint |
|---|---|---|
| Core | React Native **0.74.4** (Hermes/JSC native libs both packaged; Fabric/TurboModule libs present; New Architecture-capable) | SwiftUI (iOS 17+) or UIKit |
| Navigation | `react-native-router-flux` (Stack + Tabs + Scene), back button handling via `BackHandler` | `NavigationStack` + `TabView`; sheet/fullScreenCover for modals |
| UI kit | NativeBase (`Container`, `Content`, `Card`, `ListItem`, `Form`, `Item`, `Label`, `Input`, `Picker`, `Button`, `Tabs`, `Badge`, `Fab`, `List`, `CheckBox`), custom Dialog components (`1248`–`1250`) | Build native design-system components matching tokens in §3.4 |
| Icons/Fonts | `react-native-vector-icons` (MaterialIcons, MaterialCommunityIcons, FontAwesome, FontAwesome5, Entypo, Fontisto, AntDesign, Octicons, SimpleLineIcons, Feather, Ionicons, etc.); bundled Roboto/Roboto_medium; `rubicon-icon-font` | SF Symbols (map each icon listed in §7) |
| Carousels | `react-native-snap-carousel` (eCard, highlights), `react-native-swiper` (home/facility icon paging, highlights autoplay 5s) | `TabView(.page)` / paged `ScrollView` |
| HTML content | WebView (`react-native-webview`) for WebView pages/eCard HTML; JS HTML renderer (module `1325`/`1374`, htmlparser2-based) for news/description/offers | `WKWebView` for exact HTML; `AttributedString` for simple HTML |
| Pickers/dropdowns | `react-native-dropdown-picker` (filters, ticket count), `@react-native-community/picker` | SwiftUI `Picker` / custom multi-select sheet |
| Checkbox | `@react-native-community/checkbox` (registration preview) | SwiftUI `Toggle`/custom checkbox |
| Modals | `react-native-modal` | `.sheet`, `.fullScreenCover`, `confirmationDialog`, `alert` |
| Calendar | `react-native-calendars`, `react-native-calendar-strip` | SwiftUI custom horizontal week strip + calendar grid / `DatePicker` |
| SVG/QR/Barcode | `react-native-svg`, QR code component (`1613`), barcode component (`1929`, CODE39) | CoreImage `CIFilter.qrCodeGenerator` / `CICode128BarcodeGenerator` (or custom CODE39) + `Image` |
| Storage | `@react-native-async-storage/async-storage` | Keychain (token/PIN/biometric flags) + `UserDefaults`/file cache (eCard, flags) |
| Device/OS | `react-native-device-info`, `react-native-permissions`, `react-native-netinfo`, `react-native-restart`, `react-native-orientation-locker`, `react-native-system-setting` (app brightness), `react-native-config`, `react-native-safe-area-context`, `react-native-screens`, `react-native-gesture-handler`, `react-native-reanimated` | `UIDevice`, `NWPathMonitor`, `UIDevice.orientation`, `UIScreen.brightness`, no restart needed (reload root state) |
| Images | `react-native-image-picker` + `react-native-image-crop-picker` (UCrop 750×1000, circular overlay, base64) | `PHPickerViewController`/`UIImagePickerController` + custom crop UI |
| Camera | `react-native-camera` (`RNCameraPackage`) linked in PackageList, no clear screen usage found | Likely unused — omit unless needed |
| Auth/biometrics | `react-native-touch-id` (`FingerprintAuthPackage`), `react-native-pincode` (modules `2088`, `2126`, `2127`), `react-native-keychain` linked (not used by app code; only bundled with pincode) | `LocalAuthentication` (`LAContext`) + Keychain |
| Payments | Custom native module `RNAlipay` (`alipay(orderStr)`, `authInfo`, `getVersion`, `setAlipaySandbox`; JS wrapper adds no-op `setAlipayScheme` on Android) + Alipay SDK; WebView payment gateway | AlipaySDK-iOS or `ASWebAuthenticationSession`/`WKWebView`; keep server contract identical |
| Push/notifications | Alibaba Cloud EMAS Push/Agoo (`AliyunPush` native module: `getDeviceId`, events, `getInitialMessage`), FCM/HMS/vendor channels; `@react-native-community/push-notification-ios` (`NotificationsRoot` module `1300`) + Wix local notification bridge (`com.wix.reactnativenotifications`) | APNs + Firebase Messaging (if Android parity needed); `UNUserNotificationCenter` for locals; map payload keys identically |
| Analytics | Firebase Analytics / Google DataTransport, Alibaba Analytics (`com.alibaba.mtl`), HMS Analytics | Firebase Analytics iOS / own analytics |
| Misc | `moment` (timezone default `Asia/Hong_Kong`), lodash, `react-native-render-html` + HTML renderer | `Foundation` date formatting with `Asia/Hong_Kong` calendar/timezone, Codable models |

### 3.2 Native Package list (`PackageList.smali`)

`MainReactPackage`, `AsyncStoragePackage`, `ReactCheckBoxPackage`, `RNCMaskedViewPackage`, `NetInfoPackage`, `ReactToolbarPackage`, `RNCPickerPackage`, `AliyunPushPackage`, `RNCameraPackage`, `RNCConfigPackage`, `RNDeviceInfo`, `RNGestureHandlerPackage`, `PickerPackage` (image-crop-picker), `ImagePickerPackage`, `KeychainPackage`, `RNNotificationsPackage`, `OrientationPackage`, `RNPermissionsPackage`, `ReanimatedPackage`, `RestartPackage`, `SafeAreaContextPackage`, `RNScreensPackage`, `SvgPackage`, `SystemSettingPackage`, `FingerprintAuthPackage`, `VectorIconsPackage`, `RNCWebViewPackage`, plus manual `RNAlipayPackage` in `MainApplication`.

### 3.3 Storage keys (`assets/js-modules/552.js`)

| Constant | Key string | Used by / meaning |
|---|---|---|
| `USER_AUTH_TOKEN` | `@USER_AUTH_TOKEN` | Bearer token; presence = logged in; cleared on logout/session expiry |
| `USER_LANGUAGE` | `@USER_LANGUAGE` | Declared only (no code references in app modules) |
| `DONE_ONBOARD` | `@DONE_ONBOARD` | Set to `"done"` when onboarding finishes; checked on splash |
| `AGREED_PRIVACY_POLICY` | `@AGREED_PRIVACY_POLICY` | Set to `"done"` after accepting privacy policy on first CAS login |
| `USER_ID` | `@USER_ID` | Alumni ID (`data.alumni.id` from CAS auth; `data.alumni.emplid` from legacy login); appended as `user_id` on event calls |
| `USER_APPLOCK_PIN` | `@USER_APPLOCK_PIN` | 4-digit passcode (plain text) |
| `USER_APPLOCK_ENABLE_BIOMETRIC` | `@USER_APPLOCK_ENABLE_BIOMETRIC` | `"enabled"` when biometric unlock switch is on (otherwise key removed) |
| `USER_SUBSCRIPTIONS` | `@USER_SUBSCRIPTIONS` | JSON array of active subscriptions (library/sports/alumni_association) cached on Home |
| `PUSH_TOKEN` | `@PUSH_TOKEN` | Aliyun device ID on Android-CN, or remote notification token on iOS/world |
| `ECARD_DETAILS` | `@ECARD_DETAILS` | JSON array of eCards cached for offline display on Alum eCard & Maintenance screens |
| `LOCAL_NOTIFICATION_IDS` | `@LOCAL_NOTIFICATION_IDS` | JSON array of scheduled local-notification IDs (renewal reminders) |
| `PUSH_NOTIFICATION_ID` | `@PUSH_NOTIFICATION_ID` | Initial push payload IDs (`news_id`, `event_id`, `coupon_id`, `parking_id`) for cold-start redirect on Home |
| `EVENT_ID_REDIRECT` | `@EVENT_ID_REDIRECT` | Event object saved when a logged-out user taps Register on an event; consumed by Home after login |

### 3.4 Design tokens recovered from styles

| Token | Value(s) | Usage |
|---|---|---|
| Primary navy | `#003366` | Nav bar background, titles, focus color; status bar `#003366` |
| Secondary navy | `#0B3366` | Screen headers, USTransit/eCard background, body titles, loading spinner |
| Deep blue | `#0F3A74`, `#0A3265`, `#1E3E71`, `#0F3874`, `#2B6394` | Modal titles, notification titles, parking titles, privacy button, waitlist banner |
| Accent green | `#059A63` | Primary buttons, links/buttons, active indicators, USTransit times, job section headings |
| Gold | `#9C6F00` (eCard), `#996600` (icons), `#A47800` (opening hours) | eCard FAB & accents, calendar/hourglass icons |
| Danger red | `#ed1b2f` (logout text), `#EC2135` (cancel booking), `#FF0000` (pending payment warning) | Destructive and warning states |
| Status colors | confirmed `#02ab3a` / transparent banner `#00e673`; pending `#F2711C`; waiting list `#0F3874` or `#86b300`; closed/full `#f2f2f2`; cancelled `#ff525a` | Event card/status banners |
| Neutral text | `#333333`, `#555555`, `#666666`, `#565656`, `#777777`, `#8B8F90` | Body, labels, secondary metadata, inactive tab |
| Surfaces | `#FFFFFF`, `#FAFAFA`, `#F3F4F6`, `#f2f2f2`, dividers `#D8D8D8`/`#D6D6D6`/`#E6E6E6` | Backgrounds, cards, input borders |
| Radius / shadow | Cards 4–5 px radius with elevation 5/shadow; buttons rounded (22–30px); eCard radius 15; modal radius 10; bottom sheets radius 20–25 | |
| Typography | System/Roboto; page title 22px medium `#0B3366`; nav title 17px medium white; section title 16px bold `#003366`; body 13–14px; small metadata 10–12px | |

Primary native fonts: `Roboto.ttf`, `Roboto_medium.ttf` + 17 icon fonts under `assets/fonts/` (`AntDesign`, `Entypo`, `EvilIcons`, `Feather`, `FontAwesome`, `FontAwesome5_*`, `Fontisto`, `Foundation`, `Ionicons`, `MaterialCommunityIcons`, `MaterialIcons`, `Octicons`, `SimpleLineIcons`, `Zocial`, `rubicon-icon-font`).

### 3.5 App-provided image assets (extracted to `docs/assets/`)

- App logo: `src_images_hkust` (1200×1845) → `assets/logo-hkust.png`
- Home icon set: `home_ecard`, `home_happenings`, `home_job_board`, `home_savings`, `home_sports`, `home_library`, `home_transit`, `home_donation`, `home_parking`, `home_transcript`, `home_souvenir`, `home_path_adviser`, `home_help` → `assets/icon-*.png`
- Empty states: `empty_state_ecard`, `empty_state_no_notifications`, `empty_state_maintenance`, `empty_state_sports_subscriptions` (plus `facility_no_booking_found`) → `assets/empty-*.png`
- Facility icons: 27 PNGs (`ACTIVITY_ROOM`, `BASKETBALL`, `BADMINTON`, `TENNIS`, `SQUASH`, `SOCCER_PITCH`, etc.) → `assets/src_images_facility_*.png`
- Camera placeholder (`placeholder_camera`) → `assets/placeholder-camera.png`
- Live public API images fetched for mockups: `onboard-1..4.jpg` (1500×3244), `news-1..2.jpg`, offer logos `offer-alumni-*.png` / `offer-campus-*.png`. Image files returned by `/app/assets/id` are `data:<mime>;base64,...` strings in `data.asset.file`.

---

## 4. Configuration, Environments & Live API Checks

### 4.1 Environment table (`553.js` exports `prod_cn` for all variants)

| Variant | API base | Locale | Env |
|---|---|---|---|
| `local` / `local_cn` | `http://10.0.2.2:3100` (Android emulator; `http://localhost:3100` for cn) | `world` / `cn` | `local` |
| `dev` / `dev_cn` | `https://admsu19.ust.hk:9998/msalum/api` | `world` / `cn` | `dev` |
| `uat` / `uat_cn` | `https://admsu23.ust.hk:9998/msalum/api` | `world` / `cn` | `uat` |
| `sit` / `sit_cn` | `https://admsu21.ust.hk:9998/msalum/api` | `world` / `cn` | `sit` |
| `prod` / `prod_cn` | `https://w5.ab.ust.hk/msalum/api` | `world` / `cn` | `prod` |
| `testing` / `testing_cn` | `https://ust-testing.beautitag.com/msalum/api` | `world` / `cn` | `testing` |
| `testing2` / `testing2_cn` | `https://ust-testing2.beautitag.com/msalum/api` | `world` / `cn` | `testing2` |

All configs have `loginTimeout: 86400` (not referenced elsewhere in app modules). **Active export is `prod_cn`** (`locale: "cn"`, `env: "prod"`).

Platform identifier sent to login/push endpoints:
- iOS → `"ios"`
- Android with `locale === "world"` → `"android"`
- Android with `locale === "cn"` → `"android-cn"`

### 4.2 Splash version check vs. live API

`SplashPage.checkNeedUpdate()` calls `GET /app/settings/supported-versions` and finds an entry where `version === DeviceInfo.getVersion()` and `platform === Platform.OS` (note: `Platform.OS` is `"android"` / `"ios"`, so the `android-cn` entries are never selected by this lookup).

- **Match found:** sets runtime `config.api = entry.host` and returns `false` (proceed).
- **No match:** returns `true`; if `config.env === "prod"`, shows native alert **“New version available / Please update app to new version to continue”** with **Update** (opens App Store `https://apps.apple.com/hk/app/hkust-alumni/id1435768421` or Play Store `https://play.google.com/store/apps/details?id=hk.ust.alum&hl=en_US`) and **Cancel** (Android `BackHandler.exitApp()`; on iOS no-op handler).
- **Live observation 15 Dec 2026:** supported list includes `android 3.0.20 → https://w5.ab.ust.hk/msalum/api` (and 3.0.21/3.0.22, iOS 3.0.19–3.0.21). So this exact build **proceeds** without the update alert; if backend removes `3.0.20` from the list, launch becomes blocked by the update dialog.

### 4.3 Live public API snapshot (15 Dec 2026)

| Endpoint | Live result (trimmed) |
|---|---|
| `GET /app/settings/system-status` | `{"meta":{"code":200,"message":"Success"},"data":{"system_status":true}}` |
| `GET /app/settings/supported-versions` | 12 entries: iOS 3.0.19–3.0.21, android/android-cn 3.0.19–3.0.22; hosts `w5.ab.ust.hk` / `admsu23.ust.hk:9998` |
| `GET /app/settings/home-screen` | 12 icons: Happenings, Job Board, Savings, Sports, Library, USTransit, Give to UST, Parking (`enabled:false`), Transcript, Souvenir, Path Advisor, Help |
| `GET /app/onboarding-screens` | 4 slides: Alum eCard, Library and Sports, Savings, Job Board (each with `asset_id`) |
| `GET /app/news` | 2 news items (Prof. Nancy Ip UNESCO honor; HKUST Bionic Eye), each with `asset_id` whose `file` is a base64 data URI |
| `GET /app/highlights?location=home` | `highlights: []` |
| `GET /app/events` | `events: []` |
| `GET /app/alumni-offers` | 50 offers (`Hong Kong Raw Honey`, `MobiChef`, `MyiCellar`, `sensory ZERO`, …) with thumbnail relative paths |
| `GET /app/campus-offers` | Campus offers (`Mega Hair Saloon`, Shenzhen meeting room, HKUST Souvenir Shop, …) |
| `GET /app/transit-schedules` | 4 routes (`11 Minibus`, `11M Minibus`, `12 Minibus`, `792M Bus`) with `sequences[].to`, `etaInfo` (empty at check time) |
| `GET /app/static/privacy` | HTML privacy policy string (`data.html`) |
| `GET /app/auth/legacy-cas/url` | Microsoft Entra authorize URL: `https://login.microsoftonline.com/6c1d4152-39d0-44ca-88d9-b8d6ddca0708/oauth2/v2.0/authorize?client_id=ef3c9b40-3a6c-41ea-9301-7f9c2df93b33&response_type=code&redirect_uri=hk.ust.alum://login&scope=openid profile email offline_access` |
| `GET /app/jobs` (no auth) | `{"meta":{"code":4031,"message":"Missing Bearer Token."}}` |
| `GET /app/fbs/status` (no auth) | `{"meta":{"code":4031,"message":"Missing Bearer Token."}}` |
| `GET /app/donation-projects` | `{"meta":{"code":500,"message":"Internal server error - RequestError: Error: getaddrinfo ENOTFOUND alumgiving.ust.hk"}}` (legacy endpoint; screen not linked in app) |

---

## 5. Authentication, Session, App Lock & Push Lifecycle

### 5.1 Boot & gating flow (SplashPage `1243`)

1. **Version check** (`GET /app/settings/supported-versions`) as described in §4.2.
2. **System status** (`GET /app/settings/system-status`). If `meta.code !== 200` → alert `ERROR` + message; stops. If `data.system_status` is false → replace root with **Maintenance** scene (`2153`). Maintenance page re-checks every time app returns to foreground and when `enterTime` changes, auto-replaces to Main if operational, and shows **VISIT ECARD** button if `ECARD_DETAILS` exists locally.
3. **Onboarding gate:** if `@DONE_ONBOARD !== "done"` → `GET /app/onboarding-screens`; if `onboarding_screens.length > 0` → replace root with **Onboard** scene (`1321`). Onboard page fetches slides again, resolves each `asset_id` via `GET /app/assets/id?asset_id=...`, shows a full-screen `Swiper` (background image per slide, no buttons, pagination dots `#013972` / `#BDBEC0`, loop off); only the **last slide** shows green **GET STARTED** button → sets `@DONE_ONBOARD = "done"` → replace root with `mainPage`.
4. **Logged-in checks** (if `isLoggedIn()` i.e. `@USER_AUTH_TOKEN` exists):
   - `GET /app/users/me`; on non-200 alert error.
   - Best-effort `PUT /app/users/me/push-token` with `{ push_token: AsyncStorage(@PUSH_TOKEN), device_id: DeviceInfo.getUniqueId(), device_name: DeviceInfo.getDeviceId(), platform: android | android-cn | ios }`.
   - If `data.user.barcode` is missing/empty → replace root with **Upload Profile Image / My Profile** scene (`2157`) (forced alumni ID photo upload).
5. **App lock gate:** `checkIfHasPin()` reads `@USER_APPLOCK_PIN` and `@USER_APPLOCK_ENABLE_BIOMETRIC`. If PIN exists → replace root with **Passcode App Lock** scene (`2087`, params `hasPin:true, appLockPin, appUseBiometric, hideNavBar:true, hideTabBar:true`); else replace root with **mainPage** (`hideTabBar:true`).
6. **Root render:** root component (`474`) initially shows spinner while `isLoggedIn()` resolves. It wraps the router in NativeBase `Root` + `StyleProvider` + PushNotification wrapper (`2155`). Uses `moment.tz.setDefault("Asia/Hong_Kong")`. StatusBar: light-content, background `#003366`. Android hardware back: if router state index != 0 → `Actions.pop()`, else default. Nav bar styles: background `#003366`, title white, back button tint `#fff`.

### 5.2 Active login: Microsoft Entra ID via WebView (`casLoginPage`, module `534`)

1. Scene opens with title **“Login”**, back button. Immediately loads `GET /app/auth/legacy-cas/url`; response `data.url` is loaded in a `WebView`.
2. WebView config:
   - Injected JS forces viewport `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=0`.
   - `originWhitelist: ['*']`, `cacheEnabled:false`, `cacheMode:"LOAD_NO_CACHE"`, `incognito:true`, `saveFormDataDisabled:true`.
   - Android WebView error handling: ignores error code `-10`; `-2` → alert “Network Error. Please check your network settings.”; anything else (excluding URLs containing `itsc`) → alert “Login service is temporarily not available. Please try again later.” Custom error view shows “Webpage not available” + Retry (increments WebView key).
3. **Intercept redirect:** `onNavigationStateChange` checks `url.indexOf("hk.ust.alum://") === 0`; any URL with that scheme is passed to `submitExchangeToken({url})`.
4. **Token exchange:** `POST /app/auth/legacy-cas/auth` with:
   ```json
   {
     "url": "hk.ust.alum://login?code=...&state=...",
     "push_token": "<AsyncStorage @PUSH_TOKEN or null>",
     "device_id": "<DeviceInfo.getUniqueId()>",
     "device_name": "<DeviceInfo.getDeviceId()>",
     "platform": "ios | android | android-cn"
   }
   ```
   (while exchanging, shows full-screen loading overlay; on failure alert ERROR with `meta.message`).
5. **On success (`meta.code === 200`):**
   - Read `@AGREED_PRIVACY_POLICY`.
   - If it equals `"done"`: wait 1s → store `@USER_AUTH_TOKEN = data.auth.token`, `@USER_ID = data.alumni.id`; if route param `event` exists, store `@EVENT_ID_REDIRECT = JSON.stringify(event)`; wait 1s → `RNRestart.Restart()`.
   - Else: replace scene with **privacyPolicyPage** (`2164`) passing `{ token: data.auth.token, id: data.alumni.id }`. That screen loads `GET /app/static/privacy` (`data.html`), renders it in a scroll view; tapping **Agree and Proceed** → wait 1s → stores `@USER_AUTH_TOKEN`, `@USER_ID`, `@AGREED_PRIVACY_POLICY="done"` → `Restart()`. External links open via `Linking.openURL`.
   - Note: `EVENT_ID_REDIRECT` is only saved when login succeeds; if privacy acceptance is triggered, the `event` prop is not forwarded to the privacy page (potential edge-case bug in original app).

### 5.3 Legacy email/password login (`loginPage`, module `1246`)

- The screen exists in the scene registry and renders `NativeBase` Card/Form with Email + Password, labels from i18n key `containers.LoginPage.*` (`this.props.t` — no i18n provider exists in this bundle, so this screen is clearly legacy/dead), text *“Click here if you are first time user or if you forgot your password”* (not tappable) and **LOGIN WITH CAS** button.
- `componentDidMount` immediately calls `Actions.casLoginPage({event: this.props.event})`, so users never stay on the form. No other code navigates to `loginPage`.
- If invoked manually, submit calls `POST /app/auth/login` with `{email, password, push_token, device_id: getUniqueId(), device_name: getDeviceId(), platform}`; on success stores `data.auth.token` as `@USER_AUTH_TOKEN` and `data.alumni.emplid` as `@USER_ID` (inconsistent with CAS flow's `data.alumni.id`), optionally `@EVENT_ID_REDIRECT`, then restarts after 1s. Failure shows native alert `錯誤 Error` with `${meta.message} (${meta.code})`.

### 5.4 Logout (`Me` screen `1380`)

- Tap **Logout** → `POST /app/auth/logout` (Bearer token). If `meta.code !== 200`, alert ERROR + message and stop.
- On 200, `AsyncStorage.multiRemove` keys: `@USER_AUTH_TOKEN`, `@USER_ID`, `@DONE_ONBOARD`, `@ECARD_DETAILS`, `@USER_APPLOCK_PIN`, `@USER_APPLOCK_ENABLE_BIOMETRIC`; then `RNRestart.Restart()`.
- Note `DONE_ONBOARD` is removed, so the next launch shows onboarding again.

### 5.5 API client behavior (`551.js`)

- URL: `config.api + path`; for GET and DELETE, second argument is converted to query string via `encodeURIComponent` (handles embedded `?` paths such as `/app/events/id?id=...&user_id=...` — when params arg is absent no `?` appended; when params passed on a path already containing `?`, a second `?` would result, so call sites avoid that).
- Headers: `Accept: application/json`, `Content-Type: application/json`, and `Authorization: Bearer <@USER_AUTH_TOKEN>` if token exists. POST/PUT/PATCH body: `JSON.stringify(body)` (or null).
- `_handleInvalidBearerToken`: always parses response JSON first; if `meta.code` is `4031` or `4032`, removes `@USER_AUTH_TOKEN`, `@USER_ID`, `@USER_APPLOCK_PIN`, `@USER_APPLOCK_ENABLE_BIOMETRIC`, shows non-cancelable native alert *“Session expired. You would be logged out of your account.”* with **OK → RNRestart.Restart()**, then returns the parsed JSON.
- Any fetch exception logs “Network error ->” and returns synthetic `{ meta: { code: 598, message: "Network error" } }`.
- Screens consistently check `res.meta.code === 200`; on error they call custom toast/alert `Alert.alert(title, message)` after 200ms delay (`593.js`).

### 5.6 App lock / passcode & biometrics (`2087`, `2088`, `2126`, `2127`)

- Storage: `@USER_APPLOCK_PIN` (4-digit string), `@USER_APPLOCK_ENABLE_BIOMETRIC = "enabled"` when switch on.
- **Gate mode:** Splash (or Home when app returns from background while logged in + PIN set) navigates to `appLockPage` with `hasPin:true, appLockPin:<pin>, appUseBiometric:<stored>` and `REPLACE`/`RESET` root. Renders `react-native-pincode` enter screen: 4 circles, numeric keypad 1–9 + delete, title **“Enter your HKUST Alumni Passcode”**, maxAttempts 9999, delay 1s between attempts; bottom-left biometric button if supported & enabled (Face ID icon `face-recognition` or fingerprint icon). Correct PIN → `Actions.homePage({hasPin:true, unlocked:true, type:REPLACE})`; wrong → failure status (“Please try again” / “Incorrect PIN Code”).
- Biometric prompt: `react-native-touch-id` `authenticate("To unlock your application", {... sensorDescription:"Touch sensor", sensorErrorDescription:"Failed", cancelText:"Cancel", fallbackLabel:"Show Passcode", unifiedErrors:false, passcodeFallback:false})`; success invokes the same PIN success handler. On settings screen, `checkSupportedBiometric()` determines `faceid` vs `touchid` label (iOS: Face ID/Touch ID, Android: Fingerprint).
- **Settings mode** (from Me → Passcode App Lock, props `hasPin` current state & `checkHasPin` callback):
  - If no PIN: icon `phonelink-lock` (150), title “Passcode Lock”, explanatory text, **Turn Passcode On** → `react-native-pincode` choose flow: title “Enter a passcode” / confirm “Re-enter your new passcode” (4 digits) → saves PIN; calls parent `checkHasPin`; note about deleting/reinstalling if forgotten.
  - If PIN set: **Turn Passcode Off** (removes PIN + biometric key, refreshes Me screen), **Change Passcode** (choose flow then overwrites PIN), explanatory text, and **Unlock with Face ID / Touch ID / Fingerprint** switch (writes/removes `@USER_APPLOCK_ENABLE_BIOMETRIC`).
- Security note for Swift: original stores PIN in AsyncStorage and sends PIN through JS state; use Keychain + LocalAuthentication and avoid passing raw PIN around views.

### 5.7 Profile-photo requirement & upload (`2157`)

- Triggered only from Splash when logged-in user's `barcode` is missing/empty.
- Loads `GET /app/users/me`. Shows circular placeholder (camera asset) + read-only **Last Name** and **First Name** fields + full-width **Upload** button (disabled until a photo is chosen; label changes to “Uploaded” after success; gray when no photo, navy `#0B3366` when ready).
- Tap photo → Android camera permission prompt (`PermissionsAndroid` CAMERA; title “App Camera Permission”, message “App needs access to your camera ”, buttons Ask Me Later / Cancel / OK) → modal bottom/center dialog with **Take a photo** (`launchCamera`) / **Choose a photo** (`launchImageLibrary`). Picked image → `ImageCropPicker.openCropper({ path, width:750, height:1000, includeBase64:true, cropperCircleOverlay:true, avoidEmptySpaceAroundImage:false })` → `photo = cropperResult.data` (base64) → preview `data:image/jpg;base64,<photo>`.
- Tap **Upload** → Alert 1 title `Alert \n\nThis Alum eCard will serve as your official and lifelong alumni identity. \n` + photo rules, buttons Cancel / Confirm → Alert 2 title `Important` + “Recent colour passport photo of yourself only; The photo cannot be changed or altered once confirmed.”, Cancel / Confirm → `PUT /app/users/me/photo` body `{ "photo": "<base64>" }` → success Alert “Your profile picture has been uploaded” → OK → restart. Failure toast “Please upload again or try to upload another photo.”

### 5.8 Push notifications (`2155`, `2156`, `1300`, `1252`)

- Push wrapper component surrounds the entire app; behavior branches on `Platform.OS` and `config.locale`:
  - **iOS:** `Notifications.registerRemoteNotifications()` + events for remote token (`@PUSH_TOKEN = deviceToken`), foreground notification → posts local notification with `payload.gcm.notification.title/body` + payload fields; opened notification → navigates `event_id → happeningDetailPage`, `coupon_id → notificationsPage`, `parking_id → parkingPage`, `news_id → newsDetailPage`; initial notification handled.
  - **Android + `locale === "world"`:** same Wix/Notifications flow.
  - **Android + `locale === "cn"` (the active `prod_cn` config):** gets Aliyun push device ID (`DeviceInfo.getDeviceId()`, e.g. Huawei device ID) and stores it in `@PUSH_TOKEN`; listens to `AliyunPush` events; on message, posts local notification with Aliyun `title`/`body`. Also native `MainApplication.initCloudChannel()` initializes Alibaba Cloud Push with appKey/appSecret, registers Huawei channel and FCM (`GcmRegister`).
- **Initial notification redirect on Home (`1252`):** `checkNotificationRedirect()` reads `@PUSH_NOTIFICATION_ID` (set from `getInitialNotification()` payload after 3s delay): `news_id → newsDetailPage({newsId})` (unless already on newsDetailPage); `event_id → happeningDetailPage({eventId})` (unless already there); `coupon_id → notificationsPage()`; `parking_id → parkingPage()` (unless already there); then removes the key. On Android, checked after Home's subscriptions fetch (only if logged in); on iOS after local-notification renewal scheduling.
- **Notification list tap routing (`1377`):** mark unread notification read via `POST /app/notifications/id/read?id=<_id>` then refetch list, and navigate based on `notification.type` + `notification.data` JSON:
  - `event` + `data.event_id` → `happeningDetailPage({eventId})`
  - `coupon` + `data.coupon_id` → `savingsPage({activeTab: 2})`
  - `parking` + `data.parking_id` → `parkingPage()`
  - `news` + `data.news_id` → `newsDetailPage({newsId})`
  - `highlight` + `data.highlight_id` → no navigation implemented.
- **Local renewal notifications (`1252`):** on Home (iOS path; code is inside iOS branch after `checkEventRedirect` return for Android — see note), for active subscriptions (status name `"Active"`) with expiry year != 3000, schedules local notification 2 weeks + 10 hours before expiry: title `"Renew Service"`, body `"Your <name> will expire on <D MMM YYYY>. Please go to home page to renew"` (for IDs `SAO01`/`SAO02` wording uses `access right to <lowercase name>`); cancels IDs stored in `@LOCAL_NOTIFICATION_IDS` and stores new IDs. **Important platform quirk:** in `getSubscriptions`, Android returns early after `checkNotificationRedirect()` and `checkEventRedirect()` before local-notification scheduling, so local renewal notifications are effectively iOS-only in this code.

### 5.9 Event deep-link redirect after login (`1252`)

On Home, `checkEventRedirect()` reads `@EVENT_ID_REDIRECT` (saved by Login/CAS when user tapped Register on an event while logged out):
1. If parsed JSON has `id` → `GET /app/events/id?id=<id>&user_id=<USER_ID>`.
2. If event `type === "external"`: ensure URL scheme (`https://` prefixed if missing) → `Actions.externalEventPage({url})` (unless already there); remove key.
3. Else if `event_registration_participants` is nil → `Actions.registrationFormPage({event})` (unless already there).
4. Else build `tickets` array from `event_participant_field_values` grouped by `event_registration_participants[].id` → `Actions.registrationFormPreviewPage({ transaction, event_registration_participants, event, tickets, eventId })`.
5. Remove key in all cases.

---
## 6. API Reference & Data Models

See [API flow and authentication](api-flow.md) for a Mermaid overview of the request lifecycle and login flow.

### 6.1 Conventions

- **Base URL:** `https://w5.ab.ust.hk/msalum/api` (production). All paths below are relative to this base (e.g. `/app/events`).
- **Request headers:** `Accept: application/json`, `Content-Type: application/json`, plus `Authorization: Bearer <token>` when logged in.
- **GET/DELETE params:** object converted to URL-encoded query string (`?k=v&...`).
- **POST/PUT/PATCH bodies:** JSON. Several endpoints wrap payloads (`{ "user": {...} }`, `{ "event": {...} }`, `{ "booking": {...} }`, `{ "event_registration": {...} }`, `{ "redeem_coupon": {...} }`, `{ "push_notification_setting": {...} }`); noted per endpoint.
- **Envelope:**
  ```json
  { "meta": { "code": 200, "message": "Success" }, "data": { } }
  ```
  Client treats only `meta.code == 200` as success; shows `meta.message` in an alert/toast on failure. Network failure is synthesized client-side as `{ "meta": { "code": 598, "message": "Network error" } }`.
- **Auth failure codes:** `4031`, `4032` → client-side forced logout & restart (§5.5). Unauthenticated requests to protected endpoints return `4031` with message `"Missing Bearer Token."` (confirmed live on `/app/jobs` and `/app/fbs/status`).
- **Images from API:** `/app/assets/id` returns base64 data URIs in `data.asset.file`. Offer thumbnails are relative paths resolved against `https://alum.hkust.edu.hk/` (code builds `https://alum.hkust.edu.hk/${thumbnail}`; leading `/` in live data works as `//`? Live thumbnail starts `/sites/...` so `https://alum.hkust.edu.hk/` + `/sites/...` = double slash, which the server tolerates; in Swift normalize to single slash).

### 6.2 Endpoint catalog (all endpoints defined in the app)

> “Used by” lists screens/modules that call the endpoint. Endpoints marked **unused** are defined in service modules but not referenced by any screen/component in this bundle.

#### Authentication (`auth`, module `550`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `POST /app/auth/login` | `{ email, password, push_token, device_id, device_name, platform }` | `data.auth.token`, `data.alumni.emplid` | Legacy `loginPage` (`1246`, auto-redirects to CAS; effectively unused) |
| `POST /app/auth/logout` | none (Bearer) | `meta.code === 200` | Me → Logout (`1380`) |
| `GET /app/auth/legacy-cas/url` | none | `data.url` = Microsoft Entra authorize URL | CAS WebView (`534`) |
| `POST /app/auth/legacy-cas/auth` | `{ url, push_token, device_id, device_name, platform }` | `data.auth.token`, `data.alumni.id` | CAS WebView (`534`) |

#### Onboarding (`onboarding_screens`, module `568`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/onboarding-screens` | optional query params (paginated object; no params at call sites) | `data.onboarding_screens[]` (`id`, `name`, `asset_id`, `sort`, dates, `rnum`); live returns 4 | Splash (`1243`), Onboard (`1321`) |

#### Assets (`assets`, module `569`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/assets/id?asset_id={asset_id}` | path already embeds query | `data.asset = { file_type, file_name, file }` where `file` is `data:<mime>;base64,...` (live verified) | Home news/highlights/popups, onboarding, happenings, detail, savings coupons |

#### News (`news`, module `570`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/news` | query object passed through | `data.news[]`: `id`, `title`, `description` (HTML), `display_date`, `asset_id`, pagination fields | Home (`1252`) |
| `GET /app/news/id?id={id}` | path embeds query | `data.news` (same shape) | News Detail (`1382`) |

#### Highlights (`highlights`, module `576`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/highlights?location={location}` | query `{location}` | `data.highlights[]`: `id`, `title`, `description` (HTML), `display_date`, `asset_id` | Highlights component (`1255`) used on Home (`location=home`), Library (`library`), Parking (`parking`), Savings (`coupon`), Facility Booking (`facility`). Live `home` is empty; 0–N expected |

#### Events & event registration (`events` `572`, `event_pricing_groups` `581`, `event_registrations` `592`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/events` | query object + `{ user_id: @USER_ID }` if stored | `data.events[]` with fields below; `file` attached after asset resolution | Happenings list (`1322`) |
| `GET /app/events/id?id={id}&user_id={userId}` | path embeds query | `data.event` incl. `event_registration`, `event_registration_participants`, `event_participant_field_values`, `transaction` | Happening Detail (`1324`), Home event redirect (`1252`), Preview/Success refresh (`1405`/`1411`) |
| `POST /app/events/join/id?id={id}` | `{ "event": { "tickets": [...], "payment_method": "visa_master", "update_email": bool } }` | `data.event` incl. `transaction` and `event_registration` | Registration Preview/Success (`1405`/`1411`) |
| `GET /app/events/payment-methods` | none | `data.payment_methods[]` (`id`, `name`, …; picker label `name`, value `id`) | Registration Preview/Success (`1405`/`1411`) |
| `GET /app/event-price-groups?event_id={event_id}` | path embeds query | `data.event_price_groups[]`; used to compute total via `getTotalPrice` | Registration Form (`1384`), Preview/Success (`1405`/`1411`) |
| `PATCH /app/event-registrations/id?id={id}` | `{ "event_registration": { "payment_method": "<id>" } }` | `data.event_registration.transaction` | Preview/Success “UPDATE PAYMENT METHOD” (`1405`/`1411`) |
| `PATCH /app/event-registrations/cancel/id?id={id}` | none | `meta.code === 200` | Preview “CANCEL REGISTRATION” (`1405`), Success (`1411`) |

#### Transactions & payments (`transactions` `587`, `payment_methods` `586`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/transactions/id?id={id}` | path embeds query | `data.transaction` with `status` (`paid` / `cancelled` / …) | Payment WebView polling for `callback/jsup/success` (`2150`) |
| `POST /app/transactions/id?id={id}` | none | `data.event_registration.transaction` | Registration Preview/Success “PROCEED TO PAYMENT” when retrying (`1405`/`1411`) |
| `POST /app/transactions/id/status?id={id}` | none | `meta.message`, updated transaction status | Payment WebView for `callback/jr_upg/success` (`2150`) |
| `GET /app/payment-methods` | `{}` query | payment methods (shape not consumed) | **Unused** (screens use `events.getPaymentMethods`) |

#### Savings / offers / coupons

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/savings/coupons` | none | `data.coupons[]`: `id`, `name`, `description` (HTML), `merchant_name`, `publish_end_date`, `redeemed`, `asset_id` (→ `file`) | Savings → Coupons tab (only if logged in) (`1982`/`1986`) |
| `GET /app/savings/coupons/id?id={id}` | path embeds query | coupon detail (not used by current UI; list already has fields) | **Unused** |
| `POST /app/savings/coupons/redeem` | `{ "redeem_coupon": { "coupon_id": id, "expiry_date": "YYYY-MM-DD", "status": "Used", "used_at": "YYYY-MM-DD" } }` | `meta.code === 200`; then refetch coupons & show QR modal | Coupon redeem modal (`1989`) |
| `GET /app/alumni-offers` | none | `data.alumni_offers[]`: `id`, `category`, `title`, `thumbnail`, `detail` (`{description, operatingHours, contact}` HTML), `keywords` (comma-separated), `date`, `caption`, `priority` | Savings → Alumni Offers (`1982`/`1983`) |
| `GET /app/campus-offers` | none | `data.campus_offers[]` same shape | Savings → Campus Offers (`1982`/`1985`) |

#### Users (`users`, module `579`) & SIS countries (`sis`, `591`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/users/me` | optional `{ photo: true }` (Edit Profile), none (others) | `data.user` (fields below) | Splash, profile upload, Edit Profile, Registration Form, Subscription, Me splash/check |
| `PATCH /app/users/me` | `{ "user": { preferred_email, mobile_country, mobile_number, mailing_address_1..4, mailing_address_country, mailing_address_state, postal_code, current_location_country, current_location_state, current_location_city } }` | 200 then refetch `getMe`; toast “Successfully updated profile” | Edit Profile (`2083`) |
| `PATCH /app/users/me/preferred-email` | `{ "user": { "preferred_email": "<email>" } }` | 200 required before subscription payment | Subscription (`1593`) |
| `PUT /app/users/me/photo` | `{ "photo": "<base64 jpeg>" }` | 200 required; restart after alert | Upload Profile Image (`2157`) |
| `PUT /app/users/me/push-token` | `{ push_token, device_id, device_name, platform }` | best-effort on Splash (errors logged only) | Splash (`1243`) |
| `GET /app/users/me/ecards` | none | `data.ecards[]`: `service_code`, `service_name`, `ecard_html`, `card_name`, `card_description`, `code`, `code_type` (`qrcode` / `barcode`), spans | Alum eCard (`1594`) |
| `GET /app/users/me/qrcode` | none | `data.qr_code = { value, expire_at_unix }` | Alum eCard, refreshed every 30s (`1594`) |
| `GET /app/sis/countries` | none | `data.countries[]` with `countryCode`, `countryName` (used in pickers; state also keeps `mailing_address_state` / `current_location_state`) | Edit Profile (`2083`) |

#### Jobs (`jobs`, module `582`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/jobs` | optional query object | `data = { total, jobs[] }`; job fields: `o_id`, `mTitle`, `mCompany`, `mCompanyName`, `mCompanyDetail`, `mReferred`, `mCloseDate`, `mPostDate`, `mIndustry`, `mCategory[] {id, mName, key}`, `mRequirement`, `mJobInfo[] {mHighlightTitle, mHighlightValue}`, `mHighlightValue` | Job Board (`1413`) — requires auth (live returns 4031 without Bearer) |
| `GET /app/jobs/id?id={id}` | path embeds query | `data.job` | Job Detail (`1590`) |

#### Facilities Booking System / FBS (`fbs`, module `583`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/fbs/status` | none | `data.status`, `data.message`; if `status === "unavailable"` shows alert with message | Facility Booking (`1997`) |
| `GET /app/fbs/facility-types` | optional query | `data.facility_types[]` (`id`, `name`, icons mapped locally by name) | Facility Booking (`1997`) |
| `GET /app/fbs/facilities?facility_type_id={id}` | path embeds query | `data.facilities[]` (`id`, `name`, `location`, …) | Calendar/Timeslot page (`2037`) |
| `GET /app/fbs/facility-timeslots?facility_id={id}&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` | path embeds query | `data.facility_timeslots[]`: `facility_id`, `date`, `start_time`, `end_time`, … | Calendar/Timeslot page (`2037`) |
| `GET /app/fbs/bookings?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` | path embeds query (today → tomorrow) | `data.bookings[]`: `id`, `facility_name`, `start_time`, `end_time`, `date`, `location`, … | Facility Booking (`1997`) |
| `POST /app/fbs/bookings` | `{ "booking": { facility_id, date, start_time, end_time } }` | 200 → alert “Successfully reserved!” → pop | Calendar page Reserve (`2037`) |
| `POST /app/fbs/bookings/id/cancel?id={id}` | path embeds query | 200 → alert “Successfully canceled!” → pop | Calendar page Cancel Booking (`2037`) |

#### Notifications (`notifications`, module `584`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/notifications` | query `{ status: 'sent', type: 'push' }` | built as `/app/notifications?status=sent&type=push`; `data.notifications[]`: `_id`, `title`, `content`, `created_at`, `read_at`, `type`, `data` (object/JSON with `event_id`/`coupon_id`/`parking_id`/`news_id`) | Notifications tab (`1375`) |
| `GET /app/notifications/id?id={id}` | path embeds query | `data.notification` | **Unused** in UI |
| `POST /app/notifications/id/read?id={id}` | path embeds query | 200 marks read | Notification item tap (`1377`) |

#### Settings (`settings`, module `585`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/settings/home-screen` | none | `data.icons[]`: `type`, `name`, `enabled` | Home (`1252`) |
| `GET /app/settings/system-status` | none | `data.system_status` (bool) | Splash, Maintenance, Home, eCard |
| `GET /app/settings/supported-versions` | none | `data.supported_versions[]`: `platform`, `version`, `host` | Splash |

#### Pop-ups (`popups`, module `588`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/pop-ups` | none | `data.popups[]`: `id`, `title`, `description`, `asset_id` (→ `file`) | Home (only if logged in) (`1252`) |
| `POST /app/pop-ups/id/read?id={id}` | path embeds query | 200 logged when popup closed | Home popup close (`1252`, modal `1274`) |

#### Subscriptions (`subscriptions`, module `589`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/subscriptions?type={type}` | query `{type}` (`library`, `sports`, `alumni_association`) | `data.subscriptions[]`: `id`, `name`, `description`, `has_subscription`, `can_subscribe`, `subscription_status_name`, `subscription_expiry_date`, `application_method` (`app`/`web`), `application_extenral_url` [sic], `apply_type` (`New`/`Renew`), `photo`, `application_service_description`, `application_fee_description`, `application_discount_description`, `application_confirmation_description`, `term_condition_url` | Home (all 3 types), Library, Me, Facility Booking |
| `GET /app/subscriptions/id?id={id}` | path embeds query | `data.subscription` (same shape) | Subscription page (`1593`) |
| `POST /app/subscriptions/subscribe` | `{ "subscription_id": id, "payment_method": "visa_master" }` | `data = { invoice_number, redirect_url }`; empty `redirect_url` means success with no payment | Subscription page SUBMIT (`1593`) |
| `POST /app/subscriptions/verify` | `{ "invoice_number": "<invoice>" }` | 200 → toast “Your application is successful” → pop | Subscription WebView callback (`1593`) |
| `GET /app/subscriptions/payment-methods` | none | payment methods | **Unused** |

#### Push notification settings (`push_notification_settings`, module `590`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/push-notification-settings` | none | `data.push_notification_settings[]`: `id`, `name`, `enabled` | Push Notification settings (`2086`) |
| `PATCH /app/push-notification-settings/id?id={id}` | `{ "push_notification_setting": { "enabled": bool } }` (screen calls service with `{enabled: !current}`; service wraps in `push_notification_setting`) | 200 then refetch settings; progress dialog “Saving...” | Push Notification switch (`2086`) |

#### Donations (`donations`, module `571`) — legacy/unused

| Method & path | Request | Notes |
|---|---|---|
| `GET /app/donation-projects` | none | `giveToUSTPage` uses a direct WebView to `https://alum.hkust.edu.hk/index.php/giving`; endpoint returned 500 (upstream `alumgiving.ust.hk` DNS failure) on live check |
| `GET /app/donation-projects/id?id={id}&lang={lang}` | path embeds query | unused |
| `GET /app/donation-projects/id/html?id={id}&lang={lang}` | path embeds query | unused |

#### Static (`static`, module `580`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/static/privacy` | none | `data.html` privacy policy HTML | First-login privacy policy page (`2164`) |

#### Parking privileges (`parking_privileges`, module `577`)

| Method & path | Request | Response / notes | Used by |
|---|---|---|---|
| `GET /app/parking-privileges` | none | `data.parking_privileges[]`: `id`, `name`, `description` (HTML), `use_start_date`, `use_end_date`, `code_type` (`qrcode`/`barcode`), `code` | Parking page (`1993`) |
| `POST /app/parking-privileges` | `{ "privilege": ... }` (service passes body directly) | Defined but **unused** by current UI (no “use privilege” button found) |

### 6.3 Data models (fields observed in code)

#### User (`data.user` / module `2083`, `1384`, `2157`)
```
emplid, first_name, last_name, email, preferred_email,
mobile_country, mobile_number,
mailing_address_1, mailing_address_2, mailing_address_3, mailing_address_4,
mailing_address_country, mailing_address_state, postal_code,
current_location_country, current_location_state, current_location_city,
barcode, photo?, ...
```
- `barcode` empty/missing → forced profile photo upload on Splash.
- Login/CAS `data.alumni`: CAS returns `{ id }`; legacy login returns `{ emplid }`.
- Registration form initialization pre-fills ticket #0 fields from `last_name`, `first_name`, `emplid`, `email`, `mobile_number`; selects `user_type` whose `name === "Alumni"`.

#### Event (`data.event`, `data.events[]`)
```
id, name, description (HTML), type ("internal" | "external" | "none" maybe),
url (for external), event_start_date, event_end_date, deadline_date,
remaining_quota, show_quota_left, allow_waiting_list (0|1),
asset_id, file (resolved data URI),
max_guest_num, user_types: [{ id, name }],
form_fields: [{ name, type ("text"|"dropdown"|...), settings (JSON string e.g. {"is_required":true}),
                dropdown_values, placeholder, value, is_alumni_only }],
event_registration: { id, status: "confirmed"|"pending"|"pending_payment"|"waiting_list"|"cancelled",
                       payment_status, payment_method, transaction },
transaction: { id, status: "paid"|"cancelled"|"pending"|..., amount, payment_method,
               redirect_url, jsup_order_str },
event_registration_participants: [{ id, event_user_type, ... }],
event_participant_field_values: [{ event_participant_id, ... }]
```
- Card badge logic (`1323`):
  - `deadline_date && today > deadline && event_registration && status != confirmed` OR (`event_registration == null && remaining_quota <= 0 && allow_waiting_list === 1 && today > deadline`) → overlay **REGISTRATION CLOSED**.
  - registration status `waiting_list` → navy strip **On Waitlist (Registered)**; `confirmed` → green **Registered**; `pending_payment` or (`pending` + payment_status `pending`) → orange **Pending for payment**; no registration + quota <= 0 + allow_waiting_list != 1 + type internal → gray **Full**; no registration + quota <= 0 + allow_waiting_list == 1 → olive **On Waitlist Event**.
- Detail button logic (`1324`):
  - If `event_registration_participants` exists AND (today <= deadline OR registration status confirmed) → **View my registration** (grey `#8b8f90`) → Preview with built tickets.
  - Else if before/equal deadline AND registerable conditions (`type !== "none"` and (remaining_quota > 0 or waitlist allowed)) or `type === "external"` → **Register** (green `#059a63`) → login gate / external WebView / form.
  - Else if not closed and full → disabled **Full**; else disabled **REGISTRATION CLOSED**.
- Quota text: `remaining_quota < 1 && !allow_waiting_list` → “No available seat remaining.”; `< 1 && allow_waiting_list` → “On Waitlist.”; else `"<n> seat(s) remaining."`.
- Pricing calculation: `getTotalPrice({tickets, event_price_groups, event})` matches each ticket's `user_type_value` against groups by `min_person` and `event_price_group_price[].event_ut_id === user_type_value.id`; total passed to preview; `HK$<amount>` if >0, `Free` if 0, otherwise `No Ticket Price Available`.

#### Event registration request shape
```json
{
  "event": {
    "tickets": [
      {
        "user_type_value": { "id": 1, "name": "Alumni" },
        "form_fields": [
          { "name": "Family Name", "value": "Chan", "settings": "{\"is_required\":true}", ... }
        ]
      }
    ],
    "payment_method": "visa_master",
    "update_email": false
  }
}
```

#### Subscription
```
id, name, description, has_subscription, can_subscribe,
subscription_status_name ("Active"/...), subscription_expiry_date,
application_method ("app" | "web"), application_extenral_url,
apply_type ("New" | "Renew"), photo,
application_service_description, application_fee_description,
application_discount_description, application_confirmation_description,
term_condition_url
```
- Card labels (`1592`): `has_subscription` → `Valid Thru: <D MMM YYYY>`; else `can_subscribe` → `Click to apply`; else `Not applicable`.
- Home stores active subscriptions (`subscription_status_name === "Active"`) from library/sports/alumni_association in `@USER_SUBSCRIPTIONS`.

#### eCard (`data.ecards[]`)
```
service_code, service_name, ecard_html, card_name, card_description,
code, code_type ("qrcode" | "barcode"), ...
```
- Dynamic QR from `/app/users/me/qrcode`: `data.qr_code.value`, `data.qr_code.expire_at_unix` (Unix seconds; UI formats `moment(1000 * u).format("LLLL")`).
- Card description modal is hidden when active card `service_code === "AAS1"` (`1969`).

#### Parking privilege
```
id, name, description (HTML), use_start_date, use_end_date, code_type ("qrcode"|"barcode"), code
```

#### Coupon
```
id, name, description (HTML), merchant_name, publish_end_date, redeemed, asset_id, file
```
- Redeem payload uses `coupon_id = id`, `expiry_date = publish_end_date formatted YYYY-MM-DD`, `status:"Used"`, `used_at = today YYYY-MM-DD`.

#### Offer (alumni / campus)
```
id, category, title, date, thumbnail, caption, priority,
detail: { description?, operatingHours?, contact? },
keywords (comma-separated)
```
- Offer detail screen renders thumbnail `https://alum.hkust.edu.hk/${thumbnail}`, title, `detail.description` HTML, `detail.operatingHours` centered gold text, `detail.contact` with HTML tags stripped.

#### Job
```
o_id, mTitle, mCompany, mCompanyName, mCompanyDetail, mReferred, mCloseDate, mPostDate,
mIndustry, mCategory: [{id, mName, key}], mRequirement,
mJobInfo: [{mHighlightTitle, mHighlightValue}], mHighlightValue
```
- List shows `mTitle`, `mCompany` + `" (Referred by HKUST alumni)"` if `mReferred`, `Close on (<mCloseDate>)` if not nil.
- Detail shows title, company, line, Post Date, optional Close Date, Category = `mIndustry`, Company Details = `mCompanyDetail` HTML, Job Requirements = `mRequirement` HTML, Application Method from `mJobInfo` entry with `mHighlightTitle === "Application Method"` using `mHighlightValue` HTML; fallback `<h5>No data found</h5>`; links open externally.

#### Notification
```
_id, title, content, created_at, read_at (nullable), type, data (object with event_id/coupon_id/parking_id/news_id)
```

#### Facility & timeslot
```
FacilityType: { id, name }
Facility: { id, name, location, timeslots? }
FacilityTimeslot: { facility_id, date, start_time, end_time, ... }
Booking: { id, facility_name, date, start_time, end_time, location?, ... }
```
Calendar page groups unique timeslots by `start_time`; each timeslot lists matching `facility_timeslots` across facilities returned for selected facility type; user filters facilities, picks a timeslot + facility (shows form) and reserves/cancels.

#### Popup
```
id, title, description, asset_id, file (data URI)
```

#### Home screen icon
```
type, name, enabled
```
Types map to actions (see §8.2): `happenings`, `job_board`, `savings`, `sports`, `library`, `ust_transit`, `give_to_ust`, `parking`, `transcript`, `souvenir`, `path_advisor`, `help`.

### 6.4 Payment flows in detail

#### A. Event registration payment (`1405`, `1411`, `2150`)

1. **Join event:** `POST /app/events/join/id?id=<eventId>` with `{ event: { tickets, payment_method, update_email } }`.
2. Response `data.event.transaction`. If no transaction OR user registered as waitlist (`waiting_list` passed to handler when over quota) → go to **Registration Success** (status page) with `{ eventId, tickets, event, enterTime, REPLACE }`.
3. If transaction exists:
   - **Alipay native:** if `transaction.payment_method` in `["alipay_cn_app", "alipay_hk_app"]` → call `RNAlipay.setAlipayScheme("alipayScheme")` (iOS only native call; wrapper) then `RNAlipay.alipay(transaction.jsup_order_str)`. Maps Alipay `resultStatus`:
     - `9000` → alert “Successful Payment / Registration status would be updated shortly.”
     - `8000`, `6004` → “Processing / Payment is under processing.”
     - `6002` → “Network Error / Please check your internet connection and try again.”
     - `6001` → “Payment Cancelled / Payment is cancelled. Please make another payment attempt.”
     - `5000` → “Error / Duplicated payment attempt.”
     - `4000` → “Failed Payment / This payment attempt is not successful. Please try again”
     - default → `meta.message` / `memo`.
     Then (in Preview) opens Registration Success with REPLACE; (in Success page) refreshes event.
   - **WebView gateway:** navigate to `paymentPage({ tickets, event, url: transaction.redirect_url || event.transaction.redirect_url })`.
4. **Payment WebView (`2150`)** monitors navigation URL:
   - URL contains `callback/jr_upg/success` → extract query param `transaction_id` (error “No Transaction ID found” if missing) → `POST /app/transactions/id/status?id=<txn>`; on 200 show toast `meta.message` and replace with Registration Success.
   - URL contains `callback/jsup/success` → extract `transaction_id` → poll up to **100 times every 1.5 s** via `GET /app/transactions/id?id=<txn>`; stop when `data.transaction.status` is `paid` (toast “Paid”) or `cancelled` (toast “Cancelled”); replace with Registration Success. Non-200 shows error → pop back to detail with refresh.
   - Missing `url` prop on mount → alert “No Payment Redirect URL found” → pop with refresh `{event, enterTime}`.
5. **Retry payment from Preview/Success:** when user taps **PROCEED TO PAYMENT** without a join/update action in this session, calls `POST /app/transactions/id?id=<registrationId>` to create a fresh transaction, then follows step 3.
6. **Update payment method:** when registration status pending/pending_payment and picker selection differs from stored method, shows **UPDATE PAYMENT METHOD** → confirm Alert → `PATCH /app/event-registrations/id?id=<registrationId>` body `{event_registration:{payment_method}}` → proceeds to payment.

#### B. Subscription / membership payment (`1593`)

1. Screen loads `GET /app/subscriptions/id?id=<subscription_id>` and `GET /app/users/me` (pre-fills preferred email).
2. User edits email, reads service/fee/discount text, may tap **Terms of Services** (`Linking.openURL(subscription.term_condition_url)`).
3. Tap **SUBMIT** → Alert with `subscription.application_confirmation_description`, Cancel / Submit.
4. On Submit:
   - `PATCH /app/users/me/preferred-email` `{ user: { preferred_email } }` (200 required).
   - `POST /app/subscriptions/subscribe` `{ subscription_id, payment_method: "visa_master" }`.
   - If `redirect_url` is empty → toast **“Success” / “Your application is successful”** → `Actions.pop()` after 100ms.
   - Else switch screen to full `WebView` loading `redirect_url`.
5. WebView `onNavigationStateChange`: if URL includes `verify?invoiceNumber` → stop loading, hide WebView, call `POST /app/subscriptions/verify` `{ invoice_number: state.invoiceNumber }` → on 200 toast success → `Actions.pop()` after 100ms. (`invoice_number` is the value returned by `subscribe`, not parsed from URL.)

#### C. Sports facilities application (`2034` → `2036` → `2037`)

- Facility Booking fbs status/availability check; **Apply Now** modal (1998) → `subscriptionPage({subscription_id: subscriptions[0].id})` then closes modal.
- `sportsFacilitiesApplyNowPage` (`2034`) is a static application info page (title “Sport facilities”, placeholder email `test@gmail.com`, “Sports Facilities Access”, “HK$xxxx for 1 year”, Terms of Services, Submit → Alert personal-data consent → `sportsFacilitiesPaymentPage`). It is **not linked from any screen** in this build; `sportsFacilitiesPaymentPage` (`2036`) is a stub that just renders “Payment here”. Treat both as incomplete/dead scenes, and build the real flow around subscription + WebView payment.

---

## 7. Screens & Views (with Screenshots)

The app registers the following scenes in `474.js` (router-flux). Scenes marked **dead/stub** exist in the registry but have no navigation entry point in this build. Nav bar is navy `#003366` with white title/back button unless noted. Screenshots are in `docs/screenshots/` (reconstructed mockups, see disclaimer at top).

**Scene registry summary (43 scenes):**

| Scene key | Nav title | Component module | Notes |
|---|---|---|---|
| `splashPage` | hidden | `1243` | Boot gate; logo centered |
| `maintenancePage` | hidden | `2153` | Inoperable system page |
| `loginPage` | Login | `1246` | Legacy email form; auto-redirects to `casLoginPage` |
| `casLoginPage` | Login | `534` | Microsoft Entra OAuth WebView; redirect `hk.ust.alum://login` |
| `onboardPage` | hidden | `1321` | Remote image carousel + GET STARTED |
| `mainPage` | hidden (tab container) | — | Tabs: `homePage`, `notificationsPage`, `mePage` |
| `homePage` | Welcome | `1252` | Home tab; highlights, icon grid, news, eCard FAB, popups |
| `notificationsPage` | Notification | `1375` or `1987` | If not logged in → LoginRequired; else Notifications list |
| `mePage` | Me | `1380` or `1987` | If not logged in → LoginRequired; else Me menu |
| `happeningsPage` | Happenings | `1322` | 2-column event card grid |
| `happeningDetailPage` | Happening Details | `1324` | Hero, quota, HTML, Register / View my registration |
| `registrationFormPage` | Registration Details | `1384` | Dynamic form + total + PREVIEW |
| `registrationFormPreviewPage` | View Summary | `1405` | Summary, payment method, Register / Pay / Update / Cancel |
| `registrationSuccessPage` | Registration Status | `1411` | Status banner, summary, OK → Happenings |
| `USTransitPage` | USTransit | `1412` | Polling schedule table every 10s |
| `libraryPage` | Library | `1591` | Highlights + subscription cards grid |
| `subscriptionPage` | Subscription | `1593` | Service details + email + SUBMIT → payment WebView |
| `jobsPage` | Job Board | `1413` | Search, filter modal, disclaimer modal, list |
| `jobDetailPage` | Job Description | `1590` | HTML job detail |
| `newsDetailPage` | News Details | `1382` | Hero + HTML |
| `highlightDetailPage` | Highlight Details | `1383` | Props-driven hero + HTML |
| `transcriptPage` | Transcript | `2145` | WebView `https://alum.hkust.edu.hk/services-and-benefits/diploma-and-transcript` |
| `souvenirPage` | Souvenir | `2146` | WebView `https://souvenir.hkust.edu.hk` (JS enabled) |
| `pathAdvisorPage` | Path Advisor | `2147` | WebView `https://pathadvisor.ust.hk/` |
| `helpPage` | Help | `2148` | WebView `https://alum.hkust.edu.hk/about-us/contact-us` |
| `giveToUSTPage` | Give to UST | `1996` | WebView `https://alum.hkust.edu.hk/index.php/giving` (links open externally) |
| `externalEventPage` | Registration | `2149` | WebView with route param `url` (external event registration) |
| `paymentPage` | Payment | `2150` | Payment gateway WebView + callbacks → Registration Success |
| `parkingPage` | Parking | `1993` | Highlights + privilege cards + QR/barcode modal |
| `studentCardPage` | Alum eCard | `1594` | Brightness 100%, portrait lock, eCard carousel + dynamic QR |
| `cardImagePage` | Student Card (dynamically service_name) | `2152` | Full eCard HTML WebView |
| `savingsPage` | Savings | `1982` | Tabs Alumni Offers / Campus Offers / Coupons (conditional) |
| `offersDetailPage` | title passed (e.g. Alumni Offers) | `1992` | Offer HTML detail |
| `facilityBookingPage` | Facilities Booking | `1997` | Facility icons, Coming Reservations, access/renew modals |
| `sportsFacilitiesApplyNowPage` | Sports Facilities | `2034` | **Dead/stub** — not linked; static application info |
| `sportsFacilitiesPaymentPage` | Sports Facilities | `2036` | **Dead/stub** — renders “Payment here” |
| `calendarPage` | pageTitle (e.g. Basketball) | `2037` | Calendar strip + timeslots + booking form (Reserve/Cancel/Back) |
| `editProfilePage` | Edit Profile | `2083` | Contact/address form + Confirm |
| `pushNotificationPage` | Push Notification | `2086` | Notification category switches |
| `appLockPage` | Passcode App Lock (or hidden in gate) | `2087` | PIN gate / settings / choose PIN |
| `alumniMembershipPage` | Alumni Membership | `2141` | **Dead/stub** — renders empty `View > Text` (no UI, not linked) |
| `alumniWineMembershipPage` | Alumni Wine Membership | `2142` | **Dead/stub** — renders empty `View > Text` (no UI, not linked) |
| `termsPage` | Terms of Service | `2143` | WebView `https://dataprivacy.ust.hk/university-data-privacy-policy-statement/` (same URL as privacyPage) |
| `privacyPage` | Privacy Policy | `2144` | WebView `https://dataprivacy.ust.hk/university-data-privacy-policy-statement/` |
| `privacyPolicyPage` | Privacy Policy | `2164` | First-login API privacy HTML + Agree and Proceed |
| `uploadProfileImagePage` | My Profile | `2157` | Forced profile photo upload (when `user.barcode` empty) |

### 7.1 Boot, Onboarding & Login

#### 01 — Splash (`splashPage`, module `1243`)
<img src="./screenshots/01-splash.webp" alt="Splash" width="300" />

- White full-screen; HKUST logo centered (`src_images_hkust`, `maxWidth:"20%", height:180, resizeMode:"contain"`).
- Runs full boot sequence in §5.1 (version check, maintenance, onboarding, session check, push token update, barcode check, app lock).
- No user interaction.

#### 02 — Forced-update alert (shown over Splash when version/platform not listed)
<img src="./screenshots/02-update-alert.webp" alt="Update alert" width="300" />

- Native `Alert.alert("New version available", "Please update app to new version to continue", [Update, Cancel], {cancelable:false})`.
- Update → App Store/Play Store URL; Cancel → Android `BackHandler.exitApp()`.
- At analysis time Android v3.0.20 is in `supported_versions`, so this alert is not triggered now; it triggers if backend removes 3.0.20 for `android`.

#### 03 — Onboarding (`onboardPage`, module `1321`)
<img src="./screenshots/03-onboarding.webp" alt="Onboarding" width="300" />

- `GET /app/onboarding-screens`; each slide resolves `asset_id` via `/app/assets/id` → `file` data URI → `ImageBackground` (`resizeMode:"contain"`, black slide background).
- Swiper: no nav buttons, pagination dots active `#013972`, inactive `#BDBEC0`, loop false. Only last slide renders green **GET STARTED** button (`marginBottom` 60 Android / 40 iOS).
- GET STARTED → `@DONE_ONBOARD = "done"` → `Actions.mainPage({ type: REPLACE })`.
- If onboarding list empty → directly replace with mainPage.
- Live slides: “Alum eCard”, “Library and Sports”, “Savings”, “Job Board”.

#### 04 — CAS / Microsoft Entra login (`casLoginPage`, module `534`)
<img src="./screenshots/04-cas-login.webp" alt="CAS login" width="300" />

- Nav bar **Login** with back button. `GET /app/auth/legacy-cas/url` → full-screen WebView (loading spinner while fetching URL/exchanging token; error view with Retry).
- WebView intercepts navigation to `hk.ust.alum://*` → `POST /app/auth/legacy-cas/auth`.
- Success → privacy policy gate or store token + restart (§5.2).
- Screenshot shows the WebView frame with Entra OAuth URL and generic sign-in form (actual Microsoft page is remote).

#### 05 — Login required placeholder (`LoginRequired`, module `1987`)
<img src="./screenshots/05-login-required.webp" alt="Login required" width="300" />

- Used for **Notifications** and **Me** tabs when `isLoggedIn()` is false (scene component chosen dynamically in `474.js`: `isLoggedIn ? NotificationsPage/MePage : LoginRequired`).
- Layout: empty-state eCard image (`empty-ecard`, height 290), H2 **“Login to view this page”** (20px, weight 600), full-width rounded green **Login** button (padding 18) → `Actions.casLoginPage()`.
- Still shows bottom tab bar (tab title "Notification" / "Me" per scene).

#### 06 — Home (`homePage`, module `1252`)
<img src="./screenshots/06-home.webp" alt="Home" width="300" />

- Nav title **Welcome**, bottom tabs **Home** (active), Notifications, Me.
- **Sections:** Highlights carousel (hidden when `highlights.length === 0`; live currently empty) → icon grid swiper (2 rows × 4 icons per page; 8 icons/page, swipeable) → **News** section (2-column grid of cards) → gold **eCard** floating action button (bottom-right, 67×67 circle, `#9C6F00`, white border, opens eCard/Login) → popup modals if any (`GET /app/pop-ups`, only logged in) → bottom tab bar.
- **Data on mount:** `getSystemStatus`, `checkIfHasPin`, `checkIfLoggedIn`, `getHomeScreenIcons` (filter `enabled === true` and hide `parking` if not logged in), `getPopups` (if logged in), `getNews` (resolves each `asset_id`), `getSubscriptions` (library/sports/alumni_association if logged in; caches active to `@USER_SUBSCRIPTIONS`; local renewal notifications on iOS; notification/event redirect checks on Android).
- **Pull-to-refresh:** re-runs news, icons, login check, popups, random `key` for highlights remount.
- **AppState background→active:** if logged in and PIN set → lock screen.
- **Android back:** on home exits app; elsewhere pops; other screens' back handled by router.
- **Highlights card:** 150px height card, autoplay 5s, dots white/`#003366`; tap → `highlightDetailPage({ id, description, highlightTitle: title, file, display_date })`.
- **News card:** rounded 4, elevation/shadow, image 120px cover, title 12px `#003366` weight 500; tap → `newsDetailPage({ newsId: id })`.
- **eCard FAB:** logged in → `studentCardPage()`; logged out → `casLoginPage()`. Icon `home_ecard` + label “eCard”.
- **Popups:** each popup (resolved asset) shown sequentially with react-native-modal card: close `times-circle` → `POST /app/pop-ups/id/read?id=<id>` → next popup or hide.

#### 07 — Home popup modal (`1274`)
<img src="./screenshots/07-home-popup.webp" alt="Home popup" width="300" />

- Modal width 334, white radius 10; top-right FontAwesome `times-circle` (#8E8E93, 17) → `onClose(popup.id)`; image 250×200 cover (data URI); title 16px weight 600 `#0F3A74` centered; description 14px `#6A6868` centered, line height ~20.
- Multiple popups: closing advances `activeModalIndex`; when last is closed hide modal. Each close logs `/app/pop-ups/id/read`.

### 7.2 Happenings & Event Registration

#### 08 — Happenings list (`happeningsPage`, module `1322` + card `1323`)
<img src="./screenshots/08-happenings.webp" alt="Happenings" width="300" />

- Nav **Happenings** with back. `GET /app/events` (adds `user_id` when logged in); resolves `asset_id` for each event with artwork.
- 2-column card grid, margins 12, bottom 80; card height: 120 image + title (2 lines max visually) + separator + date row (`D MMM YYYY` or `D MMM YYYY - D MMM YYYY`).
- Badge strip variants listed in §6.3. Card tap → `happeningDetailPage({ eventId: id })`.
- Empty state text: **“No events found”**. Live API currently returns 0 events (mockup uses sample cards).

#### 09 — Happening Detail (`happeningDetailPage`, module `1324`)
<img src="./screenshots/09-happening-detail.webp" alt="Happening detail" width="300" />

- Loads `GET /app/events/id?id=<eventId>&user_id=<@USER_ID>`; resolves optional hero image.
- Layout: full-width hero image → content margins 14 → title 22px `#0B3366` medium → date row (FontAwesome calendar, gold `#996600`) → quota row (hourglass-o) if `show_quota_left` → HTML description (`render-html`, links open external) → bottom action button (margins 24, height 40, rounded).
- **Buttons / logic:** see §6.3. In short:
  - **View my registration** (grey) → builds `tickets` from participant fields → `registrationFormPreviewPage({ transaction, event_registration_participants, event, tickets, eventId })`.
  - **Register** (green) → if not logged in `Actions.casLoginPage({ event })`; if `event.type === 'external'` normalize URL (prefix `https://` if missing scheme) → `externalEventPage({ url })`; else `registrationFormPage({ event })`.
  - Disabled **Full** or **REGISTRATION CLOSED**.
- Back button returns to Happenings.

#### 10 — Registration Form (`registrationFormPage`, module `1384`)
<img src="./screenshots/10-registration-form.webp" alt="Registration form" width="300" />

- Props: `{ event }` (from detail or event redirect).
- Loads `GET /app/users/me`, pre-fills ticket #0 fields for **Family Name**, **First Name**, **Student ID**, **Email**, **Mobile No.**; selects `user_type` named “Alumni” from `event.user_types`; loads `GET /app/event-price-groups?event_id=<id>`; calculates total.
- **UI:** No. of Tickets dropdown (1..max_guest_num+1; if max_guest_num === 0 only option “1”; selecting triggers `onBlur` rebuilding tickets) → “Max number of guest/s” disabled input → per-ticket card: (ticket index > 0 shows **Type** picker with “Guest”/selected type; ticket 0 type is fixed Alumni) → dynamic fields rendered by field `type`:
  - `text` → NativeBase Input; email-like field shows helper text “Email to receive registration confirmation”.
  - dropdown → Picker with `dropdown_values` (split by commas in code).
  - Alumni-only fields hidden for non-Alumni; Student ID hidden for Guest; Child user type only shows First/Last Name and hides graduation/degree fields.
  - Required field indicated ` *` based on `settings` JSON `is_required`.
- **Validation on PREVIEW:**
  - 0 tickets → toast ERROR “Please create 1 or more tickets.”
  - Missing required fields → “Please check required fields”
  - guest count > `event.max_guest_num + 1` → “Guests is over the limit, please try removing guest/s.”
  - missing user_type → “Please select type of the user.”
- **Total Amount** disabled input: `HK$<n>`, `Free` if 0, or “No Ticket Price Available”.
- **PREVIEW** (green full-width) → `Actions.registrationFormPreviewPage({ event_price_groups, tickets, eventId, event, totalAmount })`.

#### 11 — Registration Preview / View Summary (`registrationFormPreviewPage`, modules `1405`, `1411` overlap)
<img src="./screenshots/11-registration-preview.webp" alt="Registration preview" width="300" />

- Props from form: `{ event_price_groups, tickets, eventId, event, totalAmount }`; from “View my registration” or redirect: `{ transaction, event_registration_participants, event, tickets, eventId }`.
- Top status banner full-width (color by status; text `Pending Payment` for `pending`/`pending_payment`, otherwise `registrationStatus(status).toUpperCase()`); italic red warning when payment incomplete; olive waitlist banner when over quota.
- Summary: No. of Tickets; **Registration Details** per ticket (Type, form field values, Amount); separator; Total Amount; Payment Method picker (if total > 0 and status not confirmed/paid/pending conditions; options from `/app/events/payment-methods`; dropdown); checkbox **“Update my alumni email and mobile no. with the provided contact information”** (`update_email`); personal-data consent paragraph; action buttons at bottom.
- **Buttons:**
  - **Register** (green, or disabled gray if current selected payment method missing / total invalid) → Alert “Submit / Are you sure you want to submit?” Cancel / **Register** → `onClickRegisterButton()` (or `onClickRegisterButton("waiting_list")` if tickets exceed quota) → `POST /app/events/join/id?id=<eventId>` → if transaction exists & not waitlist → proceed payment; else → **Registration Success** (REPLACE).
  - **UPDATE PAYMENT METHOD** (shown when pending/pending_payment, picker value differs from stored method) → Alert → `PATCH /app/event-registrations/id?id=<id>` → proceed payment.
  - **PROCEED TO PAYMENT** (when pending & no method change) → Alert “Are you sure you want to proceed to payment?” → Alipay native or `paymentPage` (see §6.4).
  - **CANCEL REGISTRATION** (when registration active/paid pending not cancelled/confirmed) → Alert → `PATCH /app/event-registrations/cancel/id?id=<id>` → on 200 `happeningsPage({ hideTabBar:true, type:JUMP, refresh:{enterTime}, enterTime })`.
  - Waiting-list over quota: disabled text button **“Payment will be available once a quota is available.”**
- App bar back uses custom left button (iOS shows “Back” + Fontisto angle-left; Android MaterialIcons arrow-back) → `happeningDetailPage({ eventId, enterTime, hideTabBar, type: JUMP })` (iOS) / normal back (component updates navigation left param).

#### 12 — Registration Success / Status (`registrationSuccessPage`, module `1411`)
<img src="./screenshots/12-registration-success.webp" alt="Registration success" width="300" />

- Props: `{ eventId, tickets, event, enterTime, ... }`; loads event/pricing/payment methods; shows status banner + summary like Preview (no payment picker/checkbox).
- **OK** gray full-width button at bottom → `Actions.happeningsPage({ hideTabBar:true, type:JUMP, refresh:{enterTime}, enterTime })`.
- Can also show pending-payment warning + actions (inherits preview methods) when arrived after payment/cancel edge cases; normally read-only success summary.

#### 13 — Payment WebView (`paymentPage`, module `2150`) & External Event (`2149`)
- **paymentPage:** nav **Payment**; while processing shows spinner + “Payment Processing”; else full-screen WebView of `props.url`; URL callbacks drive completion (§6.4). Back button pops with refresh to detail.
- **externalEventPage:** nav **Registration**; full-screen WebView of `props.url` (external registration page) — minimal wrapper, no custom buttons.
- **Transcript / Souvenir / Path Advisor / Help / Give to UST** WebView pages:
  - `transcriptPage` (title **Transcript**) → `https://alum.hkust.edu.hk/services-and-benefits/diploma-and-transcript`, `startInLoadingState`.
  - `souvenirPage` (title **Souvenir**) → `https://souvenir.hkust.edu.hk`, `javaScriptEnabled:true`.
  - `pathAdvisorPage` (title **Path Advisor**) → `https://pathadvisor.ust.hk/`.
  - `helpPage` (title **Help**) → `https://alum.hkust.edu.hk/about-us/contact-us`.
  - `giveToUSTPage` (title **Give to UST**) → `https://alum.hkust.edu.hk/index.php/giving`; `onShouldStartLoadWithRequest` opens non-`about:blank` URLs with `Linking.openURL` and returns false; loading spinner overlay until `onLoadEnd`.
  - `termsPage` / `privacyPage` (both titles **Terms of Service** / **Privacy Policy**) → `https://dataprivacy.ust.hk/university-data-privacy-policy-statement/` (both scenes load the same URL).

### 7.3 Home Utilities

#### 14 — USTransit (`USTransitPage`, module `1412`)
<img src="./screenshots/13-ustransit.webp" alt="USTransit" width="300" />

- Nav **USTransit**; status/nav background `#003366`; white sheet with top radius 10; title **Schedule** (18px weight 500).
- Polls `GET /app/transit-schedules` every **10 seconds** (interval created in constructor, cleared on unmount); loading spinner while fetching; empty text **“No Schedule available”**.
- Each route: header columns **Route / Arriving / Next / 2nd Next** (flex .34/.22/.22/.22); green route name (15px weight 500 `#059A63`); each sequence shows destination `to` and up to 3 `etaInfo` entries showing `Math.floor(eta / 60)` minutes + “min(s)” (live `etaInfo` currently empty).
- No buttons/navigation.

#### 15 — Library (`libraryPage`, module `1591` + card `1592`)
<img src="./screenshots/14-library.webp" alt="Library" width="300" />

- Nav **Library**; highlights component with `location:"library"`; refreshes when route `enterTime` changes.
- `GET /app/subscriptions?type=library`; 2-column card grid (each card 50% width, 129px height, elevation 5): photo cover top 98px, bottom label 10px gray: `Valid Thru: <D MMM YYYY>` if `has_subscription`; `Click to apply` if `can_subscribe`; `Not applicable` otherwise.
- Tap card: only if `can_subscribe` → `subscriptionPage({ subscription_id: id })`.
- Empty text **“No subscriptions”**.

#### 16 — Subscription detail (`subscriptionPage`, module `1593`)
<img src="./screenshots/15-subscription.webp" alt="Subscription" width="300" />

- Nav **Subscription**; loads `GET /app/subscriptions/id?id=<id>` + `GET /app/users/me` (pre-fill `preferred_email`).
- Content: title 15px bold `#0F3A74`; `application_service_description` 12px `#606060`; email input (rounded, autoCapitalize none, height 34); `application_fee_description`; blue link **Terms of Services** (`term_condition_url`); `application_discount_description`; full-width green **SUBMIT** button (height 38) → confirm Alert (`application_confirmation_description`) → payment/verify flow (§6.4B).
- If subscription not found → centered “Subscription not found”.

#### 17 — Job Board (`jobsPage`, module `1413`)
<img src="./screenshots/16-jobs.webp" alt="Jobs" width="300" />

- Nav **Job Board**; on revisit (`enterTime` change) adds right nav button FontAwesome `info-circle` (white, 20px) → disclaimer modal (`1414`, width 320, maxHeight screen/2, text about job board + disclaimer + note, close `times-circle`).
- `GET /app/jobs` (auth required): builds filter options from `mCategory` (`Job Category` group) and `mIndustry` split by comma (`Business Nature` group); sorts categories/industries by name; keeps `filtered_jobs`, `filtered_jobs_category`.
- Search input placeholder **Search Job**; sanitizes input to `[A-Za-z0-9 ]` and regex-filters by `mTitle` (case-insensitive), operating on category-filtered list if active.
- Filter button (module `1415`, uses `react-native-dropdown-picker` in modal with search, multi-select, “Remove all”, confirm **Filter selected**) → `handleFilter(selectedNames)` matches job `mCategory[].mName` or `mIndustry.includes(name)`; empty selection resets filter.
- Job cards: title 14px bold `#003366`, company 12px + “ (Referred by HKUST alumni)”, italic close date “Close on (date)”; tap → `jobDetailPage({ id: o_id })`. Empty text **“No Jobs available”**.

#### 18 — Job Detail (`jobDetailPage`, module `1590`)
<img src="./screenshots/17-job-detail.webp" alt="Job detail" width="300" />

- Nav **Job Description**; `GET /app/jobs/id?id=<id>`; loading spinner; if missing text “Cannot find job”.
- Content: title 15px `#0B3366`, company `#059A63`, line, Post Date, optional Close Date, Category (`mIndustry`), section **Company Details** (HTML), **Job Requirements:** (HTML), and any `mJobInfo` item titled “Application Method” → **Application Method:** (HTML). External links via `Linking.openURL`.

#### 19 — News Detail (`newsDetailPage`, module `1382`)
<img src="./screenshots/18-news-detail.webp" alt="News detail" width="300" />

- Nav **News Details**; `GET /app/news/id?id=<newsId>` + asset resolution; hero image full width, title 22px `#0B3366` medium, date `D MMM YYYY` 12px `#565656`, HTML description; links open externally. No buttons.

#### 20 — Highlight Detail (`highlightDetailPage`, module `1383`)
<img src="./screenshots/19-highlight-detail.webp" alt="Highlight detail" width="300" />

- Nav **Highlight Details**; purely props-driven (`description`, `highlightTitle`, `file`, `display_date` passed from Home/Library/etc. highlights carousel). Same layout as News Detail (hero image, title, date, HTML). No API call.

#### 21 — Notifications tab (`notificationsPage`, module `1375` + item `1376` + empty `1378` + routing `1377`)
<img src="./screenshots/20-notifications.webp" alt="Notifications" width="300" />

- Logged in: Nav **Notification**, bottom tabs with Notifications active. `GET /app/notifications` with `{status:'sent', type:'push'}`.
- Empty state (0 items): empty image (`empty-no_notifications`) with H2 **“No notifications”**.
- Items: card with bold 14px title `#0A3265`, content gray 14px, date `D MMM YYYY` 12px, unread yellow/orange `Badge` dot when `!read_at`; tap marks read via `POST /app/notifications/id/read?id=<_id>` + refetch, then navigates per type/data routing table in §5.8.
- Logged out: scene renders `LoginRequired` (screenshot 05).

#### 22 — Me tab (`mePage`, module `1380` + membership rows `1381`)
<img src="./screenshots/21-me.webp" alt="Me" width="300" />

- Logged in: Nav **Me**, bottom tabs with Me active. Loads `GET /app/subscriptions?type=alumni_association` (and checks `@USER_APPLOCK_PIN` for row subtitle).
- Rows: **Edit Profile** → `editProfilePage`; **Push Notification** → `pushNotificationPage`; **Passcode App Lock** (right note “Click to Modify” if PIN set else “Click to Configure”) → `appLockPage({ hasPin, checkHasPin })`; divider; subscription rows: title `description` if `has_subscription` (with note `Valid thru <D MMM YYYY>` unless expiry year 3000) else `name`; if not subscribed shows right “Click to apply”; tap behavior: subscribed → no-op; `application_method === 'web'` and URL present → `Linking.openURL(application_extenral_url)`; `application_method === 'app'` → `subscriptionPage({ subscription_id: id })`; divider; **Terms of Service** → `termsPage`; **Privacy Policy** → `privacyPage`; divider; **Logout** centered red `#ed1b2f` → logout flow with ProgressDialog “Loading...”.
- Logged out: `LoginRequired` (screenshot 05).

#### 23 — Edit Profile (`editProfilePage`, module `2083`)
<img src="./screenshots/22-edit-profile.webp" alt="Edit profile" width="300" />

- Nav **Edit Profile**; loads `GET /app/sis/countries` and `GET /app/users/me?photo=true`.
- Fields: Email, Mobile Country Code (number-pad, maxLength 3), **Mobile Phone Number \*** (number-pad, maxLength 24), **Mailing Address 1 \*** (maxLength 55), Mailing Address 2/3/4 (maxLength 55), Country picker for mailing address (opens modal picker with search), postal code, current location country picker, city, state fields (shown based on country selection; changing country resets state).
- **Confirm** → validation alerts joined by newline: Mobile Phone Number required, Mailing Address 1 required, Mailing Address Country required, Current Location Country required → `PATCH /app/users/me` with all fields in `{user:{...}}` → on 200 refetch me → toast **“Successfully updated profile”**.

#### 24 — Push Notification settings (`pushNotificationPage`, module `2086`)
<img src="./screenshots/23-push-notifications.webp" alt="Push notifications" width="300" />

- Nav **Push Notification**; `GET /app/push-notification-settings`; list rows with name + NativeBase Switch.
- Switch toggle → `PATCH /app/push-notification-settings/id?id=<id>` body `{push_notification_setting:{enabled: !current}}` → refetch list; ProgressDialog visible while saving (“Saving...”). Error alert on failure.

#### 25 — App Lock settings (`appLockPage`, module `2087`)
<img src="./screenshots/24-app-lock-settings.webp" alt="App lock settings" width="300" />

- From Me with nav title **Passcode App Lock** (no PIN state shown): large `phonelink-lock` icon 150, title **Passcode Lock**, explanatory text, list row **Turn Passcode On** (blue `#2B7EC6`), note about deleting/reinstalling if forgotten.
- With PIN set: rows **Turn Passcode Off**, **Change Passcode**, explanatory text, biometric switch row (**Unlock with Face ID / Touch ID / Fingerprint**).
- Selecting On/Change opens choose-PIN screen (react-native-pincode 4-digit circle UI, titles “Enter a passcode” / “Re-enter your new passcode”, subtitle “ ”); saves/overwrites `@USER_APPLOCK_PIN` and calls parent `checkHasPin`.

#### 26 — App Lock / PIN gate (enter mode, module `2087`)
<img src="./screenshots/25-pin-lock.webp" alt="PIN lock" width="300" />

- Full-screen hide nav/tab when opened from Splash or background resume. Title **“Enter your HKUST Alumni Passcode”** (300 weight), 4 circles (outlined empty/filled dark), numeric keypad circles 80px, delete key; bottom-left biometric button when supported/enabled (fails silently/console log; `maxAttempts:9999`).
- Correct PIN → `Actions.homePage({ hasPin:true, unlocked:true, type: REPLACE })`. Wrong PIN → attempts/delay logic from react-native-pincode (`delayBetweenAttempts:1000`).

### 7.4 eCard, Savings, Parking, Facilities

#### 27 — Alum eCard (`studentCardPage`, module `1594`)
<img src="./screenshots/26-ecard.webp" alt="Alum eCard" width="300" />

- Nav **Alum eCard**; if not logged in → `casLoginPage()`. Locks orientation to portrait, saves current app brightness and sets brightness to **1.0**, restores on unmount; reloads eCards every 15 min (900,000 ms) and dynamic QR every 30 s.
- Data: `GET /app/users/me/ecards` (cached to `@ECARD_DETAILS`; used if offline or system status false; otherwise fetched fresh when system operational), `GET /app/users/me/qrcode` → `qrCodeValue` + `expireAtUnix`.
- UI: blue `#003366` header band (~100px) behind carousel; eCard carousel (`react-native-snap-carousel`) rendering each card's `ecard_html` in a non-scrollable WebView inside 15px-radius card (width screen-80, aspect 1942:1225 ≈ 1.585); tap card → `cardImagePage({ selectedEcard: activeCard })`; below: gold card name, pagination dots, gold info icon (hidden if service_code === “AAS1”) → description modal (`1980`, card_name + card_description + Close).
- White rounded bottom panel: QR code (`react-native-qrcode-svg`) using dynamic `qrCodeValue || ecard.code` when `code_type === 'qrcode'` (size `screenWidth/375*250`) + text “The dynamic QR Code will expire on\n<LLLL>”; or CODE39 barcode when `code_type === 'barcode'`. If `ecard.code` empty → blank white panel.
- No explicit button to reload; QR polling automatic.
- `cardImagePage` (`2152`): title set via navigation params to `selectedEcard.service_name`; full-screen WebView `source={{html: selectedEcard.ecard_html}}`.

#### 28 — Savings (`savingsPage`, module `1982`)
<img src="./screenshots/27-savings.webp" alt="Savings" width="300" />

- Nav **Savings**; top tabs **Alumni Offers**, **Campus Offers**, **Coupons**. Coupons tab is rendered only if coupons array length > 0; coupons are fetched only when logged in (`getCoupons` returns early if not logged in), so logged-out users see only the two offer tabs. `activeTab` route param (e.g. `2` from coupon notification) selects initial tab when Coupons data is loaded and other tabs finished.
- Each tab content: optional Highlights card (`location:"coupon"`) → filter button row (`1984`: “Filter” with FontAwesome filter icon, opens modal with search, multi-select keywords, “Remove all”, “Filter selected”) → 2-column offer cards / coupon cards.
- **Offer cards:** 50% width, 161px row height; thumbnail `https://alum.hkust.edu.hk/${thumbnail}` (contain, height 106 in card 129), footer 32px title 12px weight 600 `#555`; tap → `offersDetailPage({ alumniOfferDetail: offer, title: 'Alumni Offers' })` (campus variant passes `campusOfferDetail`, title `Campus Offers`).
- **Coupon cards (`1990`):** card with 162×95 cover image, red merchant name 8px `#F21E25`, coupon name 12px `#1B1B1B`, “Valid until <D MMM YYYY>” 8px `#996500`, footer button “Redeem Coupon” (`#7C2548`) or “Used” gray disabled.
- **Coupon tap (`1986` → modal `1989`):** shows coupon image/title/HTML description; if not redeemed and not used: text “This coupon is valid until <date>. Are you sure you want to redeem the coupon now?” + button **Redeem** → native Alert “Redeem Coupon / Your coupon will be valid for 48 hours after redeeming…” Cancel/Ok → `POST /app/savings/coupons/redeem` (`{redeem_coupon:{coupon_id, expiry_date, status:'Used', used_at}}`) → refetch coupons + switch modal to “View QR Code”. If redeemed: button **View QR Code** opens code modal (`1991`) with close `times-circle`.
- **Offer detail (`offersDetailPage`, `1992`):** nav title from param (e.g. “Alumni Offers”); ScrollView: thumbnail (width screen-120, marginLeft 60/top 30, URL prefix), title 22px medium `#0B3366`, HTML description, optional openingHours centered gold 12px, optional contact HTML-stripped centered gray 12px; links open externally.

#### 29 — Offer Detail (`offersDetailPage`, module `1992`)
<img src="./screenshots/28-offers-detail.webp" alt="Offer detail" width="300" />

- Shown above; mockup uses “Hong Kong Raw Honey” live offer.

#### 30 — Parking (`parkingPage`, modules `1993`, `1994`, `1995`)
<img src="./screenshots/29-parking.webp" alt="Parking" width="300" />

- Nav **Parking**; background `#f3f4f6`; highlights component (`location:"parking"`); `GET /app/parking-privileges` (loaded on mount; loading spinner; error toast title “Error”).
- Privilege cards (`1994`): white card margins 8, height 80, bold 16px navy name, 13px validity “Validity: YYYY-MM-DD ~ YYYY-MM-DD”, green rounded **Details** button (80×32).
- Details modal (`1995`): width 96%, white radius 10, close `times-circle` top-right; centered privilege name, HTML description, validity line, and QR code (size 84% screen width) if `code_type === 'qrcode' && code` or CODE39 barcode (width 80% screen, height 150, text code) if `barcode`.
- Live mockup shows modal open over cards.

#### 31 — Facilities Booking (`facilityBookingPage`, module `1997`)
<img src="./screenshots/30-facility-booking.webp" alt="Facility booking" width="300" />

- Nav **Facilities Booking** (no border under nav). On mount: `GET /app/fbs/status` (if `data.status === 'unavailable'` shows alert message), `GET /app/fbs/facility-types`, `GET /app/fbs/bookings?start_date=today&end_date=tomorrow`, `GET /app/subscriptions?type=sports`.
- Subscription logic: first sports subscription (`subscriptions[0]`); if none or not `has_subscription` → open Apply-access modal (`1998`: “Apply for access / Apply for access right to sports facilities” with Apply Now → `subscriptionPage({subscription_id: subscriptions[0].id})` + close modal; if not `can_subscribe` variant shows “Subscription required” text and Back; Maybe later/Back/close call `Actions.pop()`). If `has_subscription`: `can_subscribe && apply_type === 'New'` → apply modal; `can_subscribe && apply_type === 'Renew'` and expiry within 31 days (`showRenewModal`) → renew modal (`2033`: title “Access right expired” if expiry date is past else “Access right is about to expire”, message, **Renew Now** → `subscriptionPage` + close, **Maybe later** → pop if expired else close modal).
- UI: highlights (`location:"facility"`); facility types swiper pages of 8 (2 rows × 4 icons using local facility icon assets mapped by name in `2001.js` / modules `2002`–`2030`, default icon fallback); tapping a facility type → `calendarPage({ pageTitle: name, facilityType, hasSubscription })`; below: **Coming Reservations** (bold 16px `#003366`), booking cards (`2031`: white card with time 16px, date `MMM D`, facility name 16px bold, duration `x hr/hrs` computed from start/end HH:mm; tap → `calendarPage({ booking })`); empty state icon 63×63 `facility_no_booking_found` + gray text **“You do not have upcoming booking”** (`2029`).
- On `enterTime` changes (returning to page): refetch subscriptions/facility types/bookings and set nav bar title + right button **Subscription** (white 16px) which toggles expiry-info modal `2032` (“Access right is about to expire” + expiry date + Close). The renew modal `2033` is controlled by `toggleRenewModal` (`isOpen={l}`); `2032` is controlled by `toggleSubscriptionModal` (`isOpen={o}`).
- **Requires logged in** effectively (subscriptions/fbs return 4031 otherwise → session expired handling). Home gates `sports` icon behind login.

#### 32 — Facility Calendar / Timeslot / Booking (`calendarPage`, module `2037`)
<img src="./screenshots/31-calendar-booking.webp" alt="Facility calendar" width="300" />

- Nav title = `pageTitle` (facility type name) or **Sports Facilities** default; status/nav `#0B3366`.
- Dark blue header with calendar strip (`react-native-calendar-strip`, height 80, white text, selected/highlight date gold `#FAA433`, left/right AntDesign chevrons) → white sheet with top radius 25; date header `dddd, DD MMMM`; loading spinner while fetching.
- On mount / date change (when not viewing existing booking): `GET /app/fbs/facilities?facility_type_id=<id>` then for each facility sequential `GET /app/fbs/facility-timeslots?facility_id=&start_date=date&end_date=date`; builds unique timeslots by `start_time` with matching facility slots. Facility filter (helper `2036`? actually filter component in `2036`? Wait `2036.js` is stub sports payment; timeslot UI components are modules `2034`–? Actually calendar deps include `2038`+ maybe; not crucial) lets user deselect facilities; timeslot cards show time range + facility chips; tapping a chip → shows booking form: **Facility**, **Date** (`DD-MMMM-YYYY (dddd)`), **Location**, **Time** (`start - end`), green **Reserve Timeslot** button.
- Existing booking view (`props.booking`): shows read-only Facility, Date, Location, Time + red **Cancel Booking** button.
- **Reserve Timeslot** → if `hasSubscription` true: `POST /app/fbs/bookings` body `{booking:{facility_id, date, start_time, end_time}}`; on 200 native alert **“Successfully reserved!”** → `Actions.pop()`; failure alert `meta.message`.
- **Cancel Booking** → `POST /app/fbs/bookings/id/cancel?id=<booking.id>`; on 200 alert **“Successfully canceled!”** → `Actions.pop()`.
- **Back** button (blue `#2B6394`) for non-booking form state resets form + refreshes title; if editing existing booking it pops.
- Selecting a new date when not booking re-fetches timeslots; navigating back refreshes page title.

#### 33 — Sports Facilities application (dead scene `2034` + stub `2036`)
<img src="./screenshots/32-sports-apply.webp" alt="Sports apply" width="300" />

- `sportsFacilitiesApplyNowPage` (`2034`) is not linked from anywhere; static content: title **Sport facilities**, intro text, disabled email input `test@gmail.com`, service lines (“Sports Facilities Access”, “User can have physical access to the sport facilities priveleges”, “HK$xxxx for 1 year”), **Terms of Services** text, waiver note, green **Submit** button → Alert personal-data consent Cancel/OK → `sportsFacilitiesPaymentPage()`.
- `sportsFacilitiesPaymentPage` (`2036`) is a stub rendering “Payment here”. For native implementation, prefer real subscription flow (`subscriptionPage` + payment WebView) or implement this flow end-to-end.

#### 34 — First-login Privacy Policy (`privacyPolicyPage`, module `2164`)
<img src="./screenshots/33-privacy-policy.webp" alt="Privacy policy" width="300" />

- Nav **Privacy Policy**; `GET /app/static/privacy` → `data.html` rendered in HTML renderer inside ScrollView (padding 20, bottom 40); links open externally.
- Bottom centered rounded navy `#1E3E71` button (245×40, radius 30) **Agree and Proceed** → 1s wait → store token/id/`@AGREED_PRIVACY_POLICY='done'` → `RNRestart.Restart()`.
- If loading fails → alert ERROR message (spinner while loading).

#### 35 — Upload Profile Image (`uploadProfileImagePage`, module `2157`)
<img src="./screenshots/34-upload-profile.webp" alt="Upload profile" width="300" />

- Nav **My Profile**; `GET /app/users/me`; shows circular photo placeholder or selected photo preview (`data:image/jpg;base64,...`), read-only **Last Name** / **First Name**, full-width **Upload** button (`#999` disabled until image selected, `#0B3366` ready, label “Uploaded” after success), ProgressDialog “Loading...”.
- Screenshot 34 shows initial state (no photo selected). See §5.7 for picker/crop/upload/alert details.

#### 36 — Maintenance (`maintenancePage`, module `2153`)
<img src="./screenshots/35-maintenance.webp" alt="Maintenance" width="300" />

- Hidden nav bar; white screen centered: maintenance illustration (`empty-maintenance`, 290px height), H2 **“Oops...”** (20px weight 600 `#141616`, marginTop 50), gray text (12px `#828282`, width 351) **“Our system is currently under maintenance, please come back later.”**
- If `@ECARD_DETAILS` exists: green `#059A63` rounded button **VISIT ECARD** (140×31) → `studentCardPage()`. Auto-returns to mainPage when system status becomes true (on mount, on `AppState` active, and when `enterTime` changes).

---

## 8. Navigation Map — “Click which button → which page”

### 8.1 High-level flow

```mermaid
flowchart TD
    Splash[splashPage] -->|version/platform not listed| Update[Update alert]
    Splash -->|system_status false| Maint[maintenancePage]
    Splash -->|system_status true + not onboarded + slides exist| Onboard[onboardPage]
    Onboard -->|GET STARTED| Main
    Splash -->|logged in + user.barcode empty| Upload[uploadProfileImagePage]
    Splash -->|logged in + PIN set| Pin[appLockPage enter]
    Splash -->|else| Main
    Upload -->|Upload -> PUT photo -> Alert OK -> Restart| Splash
    Pin -->|correct PIN / biometric| Home
    Main --> Tabs{mainPage tabs}
    Tabs --> Home[homePage]
    Tabs --> Notif{logged in?}
    Tabs --> MeTab{logged in?}
    Notif -->|yes| Notifications[notificationsPage]
    Notif -->|no| LoginRequired[LoginRequired 1987]
    MeTab -->|yes| Me[mePage]
    MeTab -->|no| LoginRequired
    LoginRequired -->|Login| CAS[casLoginPage]
    Home -->|Highlight card| Highlight[highlightDetailPage]
    Home -->|News card| News[newsDetailPage]
    Home -->|Icon: Happenings| Happenings[happeningsPage]
    Home -->|Icon: Job Board / Sports / Library while logged out| CAS
    Home -->|Icon: Job Board| Jobs[jobsPage]
    Home -->|Icon: Sports| Facility[facilityBookingPage]
    Home -->|Icon: Library| Library[libraryPage]
    Home -->|Icon: Savings| Savings[savingsPage]
    Home -->|Icon: USTransit / Give / Parking / Transcript / Souvenir / Path Advisor / Help| WebAndMisc[USTransit / WebView pages / parkingPage]
    Home -->|eCard FAB: logged in| ECard[studentCardPage]
    Home -->|eCard FAB: logged out| CAS
    Happenings -->|event card| EventDetail[happeningDetailPage]
    EventDetail -->|Register: logged out| CAS
    EventDetail -->|Register: external event| ExternalEvent[externalEventPage WebView]
    EventDetail -->|Register: internal event| RegForm[registrationFormPage]
    EventDetail -->|View my registration| Preview[registrationFormPreviewPage]
    RegForm -->|PREVIEW| Preview
    Preview -->|Register -> joinEvent| PaymentChoice{transaction?}
    PaymentChoice -->|none or waiting_list| RegSuccess[registrationSuccessPage]
    PaymentChoice -->|Alipay method| Alipay[RNAlipay SDK]
    PaymentChoice -->|WebView method| Payment[paymentPage WebView]
    Payment -->|callback success| RegSuccess
    Alipay --> RegSuccess
    RegSuccess -->|OK| Happenings
    Jobs -->|job card| JobDetail[jobDetailPage]
    Library -->|card can_subscribe| Subscription[subscriptionPage]
    Me -->|subscription row app method| Subscription
    Subscription -->|SUBMIT -> redirect_url| SubWebView[WebView -> verify?invoiceNumber -> verifySubscription -> pop]
    Savings -->|offer card| OfferDetail[offersDetailPage]
    Savings -->|coupon card| CouponModal[Coupon redeem/QR modal]
    Notifications -->|event/coupon/parking/news item| EventDetail/Savings/Parking/News
    Parking -->|Details| ParkingModal[QR/Barcode modal]
    Facility -->|facility type icon| Calendar[calendarPage]
    Facility -->|booking card| Calendar
    Calendar -->|timeslot + Reserve| Calendar
    Me -->|Edit Profile / Push / App Lock / Terms / Privacy / Logout| SubPages[editProfilePage / pushNotificationPage / appLockPage / termsPage / privacyPage / logout restart]
    ECard -->|card tap| CardImage[cardImagePage]
    ECard -->|info icon (not AAS1)| ECardDesc[card description modal]
```

### 8.2 Home icon grid mapping (`1258.js`)

| Icon `type` | Default label | Requires login? (in `handlePressBtnIcon`) | Destination / action |
|---|---|---|---|
| `happenings` | Happenings | No | `Actions.happeningsPage({ enterTime: new Date })` |
| `job_board` | Job Board | Yes (else `casLoginPage()`) | `Actions.jobsPage()` |
| `savings` | Savings | No (page itself shows Coupons tab only when logged in) | `Actions.savingsPage()` |
| `sports` | Sports | Yes (else `casLoginPage()`) | `Actions.facilityBookingPage()` |
| `library` | Library | Yes (else `casLoginPage()`) | `Actions.libraryPage()` |
| `ust_transit` | USTransit | No | `Actions.USTransitPage()` |
| `give_to_ust` | Give to UST | No | `Actions.giveToUSTPage()` (WebView) |
| `parking` | Parking | No gate in handler, but Home filters out parking icons when logged out (`!(type==='parking' && !isLoggedIn)`) | `Actions.parkingPage()` |
| `transcript` | Transcript | No | `Actions.transcriptPage()` (WebView) |
| `souvenir` | Souvenir | No | `Actions.souvenirPage()` (WebView) |
| `path_advisor` | Path Advisor | No | `Actions.pathAdvisorPage()` (WebView) |
| `help` | Help | No | `Actions.helpPage()` (WebView) |
| any other | default icon | — | No action (`switch` has no default handler) |

- Grid layout: icons from `GET /app/settings/home-screen` filtered `enabled === true` (and parking hidden when logged out). `react-native-swiper` pages of **8 icons** (2 rows × 4 columns); height 180px if >4 facility types/icons else 70px; pagination dots active `#013972`, inactive `#BDBEC0`, dot style 38×4 rounded.
- Live API `settings/home-screen`: order is Happenings, Job Board, Savings, Sports, Library, USTransit, Give to UST, Parking (disabled), Transcript, Souvenir, Path Advisor, Help → page 1 shows first 8 (minus parking if logged out → 7 + padding), page 2 shows remaining 4.

### 8.3 Master interaction table (button/control → destination)

| From screen | Control / gesture | Condition | Destination / action | Params / notes |
|---|---|---|---|---|
| Splash | (auto) system_status false | — | `maintenancePage` (REPLACE) | |
| Splash | (auto) not onboarded + slides | — | `onboardPage` (REPLACE) | |
| Splash | (auto) logged in, `barcode` empty | — | `uploadProfileImagePage` (REPLACE) | |
| Splash | (auto) PIN exists | — | `appLockPage` (REPLACE) | `hasPin, appLockPin, appUseBiometric, hideNavBar, hideTabBar` |
| Splash | (auto) otherwise | — | `mainPage` (REPLACE) | `hideTabBar` |
| Update alert | Update | iOS/Android | Open App Store / Play Store | `Linking.openURL` |
| Update alert | Cancel | Android / iOS | `BackHandler.exitApp()` / no-op | non-cancelable |
| Onboarding | GET STARTED (last slide only) | — | `mainPage` (REPLACE) | sets `@DONE_ONBOARD='done'` |
| CAS login | WebView reaches `hk.ust.alum://...` | — | `POST /app/auth/legacy-cas/auth` | success → privacyPolicyPage or restart |
| CAS login | Back button | — | `Actions.pop()` | |
| CAS error view | Retry | WebView error | Remount WebView | increments `key` |
| Privacy policy page | Agree and Proceed | — | Restart app after storing token/id/agree flag | |
| Privacy policy page | links in HTML | — | `Linking.openURL(url)` | |
| LoginRequired | Login | — | `casLoginPage` | |
| Home | Highlight banner | highlights > 0 | `highlightDetailPage` | `{id, description, highlightTitle, file, display_date}` |
| Home | News card | — | `newsDetailPage` | `{newsId: id}` |
| Home | Icon grid | see §8.2 | see §8.2 | |
| Home | eCard FAB | logged in | `studentCardPage` | |
| Home | eCard FAB | logged out | `casLoginPage` | |
| Home | Popup close ✕ | popups > 0 | `POST /app/pop-ups/id/read?id=id`; show next popup or hide | |
| Home | Pull to refresh | — | Refetch news/icons/popups/login status | |
| Shown when tab gated | Tab bar Home / Notifications / Me | — | Switch tabs | Notifications/Me render LoginRequired if logged out |
| Notifications | Notification item | — | mark read + route by type (§8.4) | |
| Notifications | (empty) | — | shows empty state only | |
| Me | Edit Profile | — | `editProfilePage` | |
| Me | Push Notification | — | `pushNotificationPage` | |
| Me | Passcode App Lock | — | `appLockPage` | `{hasPin, checkHasPin}` |
| Me | Subscription row | `has_subscription` | no action | shows description + Valid thru |
| Me | Subscription row | not subscribed, `application_method==='web'` + URL | `Linking.openURL(application_extenral_url)` | |
| Me | Subscription row | not subscribed, `application_method==='app'` | `subscriptionPage` | `{subscription_id: id}` |
| Me | Terms of Service | — | `termsPage` | WebView dataprivacy URL |
| Me | Privacy Policy | — | `privacyPage` | WebView dataprivacy URL |
| Me | Logout | 200 logout | Clear keys + `RNRestart.Restart()` | progress dialog |
| Happenings | Event card | — | `happeningDetailPage` | `{eventId: id}` |
| Happening Detail | Register | not logged in | `casLoginPage` | `{event: event}` saved to `@EVENT_ID_REDIRECT` after successful login |
| Happening Detail | Register | logged in, `type==='external'` | `externalEventPage` | `{url}` normalized with https:// if missing |
| Happening Detail | Register | logged in, internal | `registrationFormPage` | `{event}` |
| Happening Detail | View my registration | registration exists | `registrationFormPreviewPage` | `{transaction, event_registration_participants, event, tickets, eventId}` |
| Happening Detail | HTML links | — | `Linking.openURL(url)` | |
| Registration Form | PREVIEW | validation passes | `registrationFormPreviewPage` | `{event_price_groups, tickets, eventId, event, totalAmount}` |
| Registration Form | No. of Tickets dropdown | select | Rebuilds `tickets` array, recalculates total | max `max_guest_num + 1` |
| Registration Preview/Success | Register (green) | confirm Alert → OK | `POST /app/events/join/id?id=eventId` | `{event:{tickets, payment_method, update_email}}` |
| Registration Preview/Success | PROCEED TO PAYMENT | confirm Alert | Alipay native or `paymentPage`; retry creates transaction | `{tickets, event, url}` |
| Registration Preview/Success | UPDATE PAYMENT METHOD | pending & changed | `PATCH /app/event-registrations/id?id=regId` then payment | body `{event_registration:{payment_method}}` |
| Registration Preview/Success | CANCEL REGISTRATION | confirm Alert | `PATCH /app/event-registrations/cancel/id?id=regId` → `happeningsPage` | Preview: JUMP + refresh; Success: `mainPage` REPLACE |
| Registration Preview | custom Back (left) | — | `happeningDetailPage` | `{eventId, enterTime, hideTabBar, type:JUMP}` |
| Payment WebView | gateway redirects to success callback | — | verify/status → `registrationSuccessPage` (REPLACE) | `{eventId, tickets, event, enterTime, gesturesEnabled:false, hideTabBar}` |
| Payment WebView | missing url | mount | Alert “No Payment Redirect URL found” → pop with refresh | `{event, enterTime}` |
| Registration Success | OK | — | `happeningsPage` | `{hideTabBar:true, type:JUMP, refresh:{enterTime}, enterTime}` |
| USTransit | none (auto poll every 10s) | — | — | |
| Library | Subscription card | `can_subscribe` true | `subscriptionPage` | `{subscription_id: id}` |
| Subscription | Terms of Services | — | `Linking.openURL(term_condition_url)` | |
| Subscription | SUBMIT | confirm Alert → Submit | PATCH preferred email → POST subscribe → WebView or pop | |
| Subscription WebView | URL contains `verify?invoiceNumber` | — | `POST /app/subscriptions/verify` → toast → pop | |
| Jobs | Search field | text change | local filter by `mTitle` | regex sanitized `[A-Za-z0-9 ]` |
| Jobs | Filter icon | — | Open filter modal (`1415`) → confirm applies filter | filters `mCategory[].mName` / `mIndustry` |
| Jobs | Info icon in nav right | added on revisit | Toggle disclaimer modal (`1414`) | |
| Jobs | Job card | — | `jobDetailPage` | `{id: o_id}` |
| Job Detail | HTML links | — | `Linking.openURL` | |
| News Detail / Highlight Detail | HTML links | — | `Linking.openURL` | |
| eCard | eCard card (tap carousel item) | — | `cardImagePage` | `{selectedEcard: ecard}` |
| eCard | info icon ⓘ | service_code !== 'AAS1' | Description modal (`1980`) → Close | |
| eCard | Back | — | `Actions.pop()`; restores brightness & orientation | |
| eCard (not logged in) | mount | `isLoggedIn()` false | `casLoginPage()` | |
| Savings | Offer card | — | `offersDetailPage` | `{alumniOfferDetail | campusOfferDetail, title}` |
| Savings | Filter button | — | Filter modal → confirm filters offer list | |
| Savings | Offer detail links | — | `Linking.openURL` | |
| Savings | Coupon card | — | Open coupon modal (`1989`) | |
| Coupon modal | Redeem / View QR Code | — | Alert confirm → `POST redeem` → QR modal; or CODE modal (`1991`) | |
| Coupon modal / code modal | close `times-circle` | — | Close modal | |
| Parking | Details button | — | Open privilege modal (`1995`) | |
| Parking modal | close `times-circle` | — | Close modal | |
| Parking modal | links in HTML | — | `Linking.openURL` | |
| Facility Booking | Facility type icon | — | `calendarPage` | `{pageTitle: name, facilityType, hasSubscription}` |
| Facility Booking | Booking card under Coming Reservations | — | `calendarPage` | `{booking}` |
| Facility Booking | Apply modal → Apply Now | `can_subscribe` | `subscriptionPage` then close modal | |
| Facility Booking | Apply modal → Maybe later / Back / close | — | Close modal + `Actions.pop()` | |
| Facility Booking | Renew modal → Renew Now | `can_subscribe` | `subscriptionPage` then close modal | |
| Facility Booking | Renew modal → Maybe later | not expired / expired | `Actions.pop()` if expired else close | |
| Facility Booking | Subscription (nav right button, on revisit) | — | Toggle expiry-info modal (`2032`) → Close | |
| Facility Booking | Pull to refresh | — | Refetch subscriptions/facility types/bookings | |
| Calendar | date select | not existing booking | Update selectedDate → refetch facilities/timeslots | |
| Calendar | timeslot facility chip | — | Show booking form (Facility/Date/Location/Time + Reserve Timeslot) | |
| Calendar | Reserve Timeslot | hasSubscription true | `POST /app/fbs/bookings` → Alert “Successfully reserved!” → pop | |
| Calendar | Cancel Booking | existing booking | `POST /app/fbs/bookings/id/cancel?id=` → Alert “Successfully canceled!” → pop | |
| Calendar | Back | no booking | Hide form, reset title | |
| Edit Profile | Confirm | validation ok | `PATCH /app/users/me` → refetch → toast success | |
| Edit Profile | country picker | select | Open picker modal; changing country clears state | |
| Push Notification | Switch | toggle | `PATCH /app/push-notification-settings/id?id=` then refetch | |
| App Lock settings | Turn Passcode On / Change Passcode | — | PIN choose flow → save PIN → refresh parent | |
| App Lock settings | Turn Passcode Off | PIN exists | Remove PIN + biometric keys; refresh parent | |
| App Lock settings | Unlock with Face ID/Touch ID/Fingerprint switch | — | Toggle `@USER_APPLOCK_ENABLE_BIOMETRIC` (`enabled` or removed) | |
| App Lock enter | PIN correct | — | `homePage` REPLACE `{hasPin:true, unlocked:true}` | |
| App Lock enter | biometric icon | supported & enabled | `TouchID.authenticate(...)` → same success handler | |
| Upload Profile | photo circle | camera permission granted (Android) | Modal Take a photo / Choose a photo → cropper → preview | |
| Upload Profile | Upload | photo exists | Alert 1 → Alert 2 → `PUT /app/users/me/photo` → alert OK → restart | |
| Maintenance | VISIT ECARD | `@ECARD_DETAILS` exists | `studentCardPage()` | |
| Any subpage | Nav back arrow | — | router `pop()` (or JUMP left button as noted) | |
| Any page | Android hardware back | router state index != 0 | `Actions.pop()` else exit app | Root `onBackPress` in `474.js` |

### 8.4 Push / notification routing

| Trigger | Payload key | Destination | Notes |
|---|---|---|---|
| Notification list tap, `type === 'event'` | `data.event_id` | `happeningDetailPage({eventId})` | marks read first |
| Notification list tap, `type === 'coupon'` | `data.coupon_id` | `savingsPage({activeTab: 2})` | opens Coupons tab if available |
| Notification list tap, `type === 'parking'` | `data.parking_id` | `parkingPage()` | |
| Notification list tap, `type === 'news'` | `data.news_id` | `newsDetailPage({newsId})` | |
| Notification list tap, `type === 'highlight'` | `data.highlight_id` | — | no navigation implemented |
| Push opened (notification pressed event) | payload `event_id` / `news_id` | `happeningDetailPage` / `newsDetailPage` | `coupon_id → notificationsPage()`, `parking_id → parkingPage()` |
| Cold-start initial notification (stored) | `@PUSH_NOTIFICATION_ID` JSON `{news_id}` / `{event_id}` / `{coupon_id}` / `{parking_id}` | Home consumes: newsDetail / happeningDetail / notificationsPage / parkingPage | removed after consumption |
| Login redirect after tapping Register when logged out | `@EVENT_ID_REDIRECT` event object | Home: externalEventPage, registrationFormPage, or registrationFormPreviewPage | removed after consumption |
| Home eCard / incoming deep link | URL scheme `hk.ust.alum://login` | CAS WebView intercept → token exchange | only scheme used by app; no Android intent-filter |

---

## 9. Behavioral Details for Swift Recreation

### 9.1 Recommended native architecture

- **SwiftUI app (iOS 17+)** with a `@MainActor final class AppSession: ObservableObject` holding `bootstrapState` (`loading`, `maintenance`, `onboarding`, `needsProfilePhoto`, `locked`, `ready`), `isLoggedIn`, `config`, `user`, `subscriptions`, `pendingEventRedirect`.
- **Navigation coordinator** using `NavigationStack(path:)` + `TabView(selection:)` for Home / Notifications / Me. Replace RN scenes with routes enum; sheets for modals (popups, filters, coupon QR, privilege QR, picker, image source) and `fullScreenCover` for immersive pages (onboarding, CAS WebView, payment WebView, eCard image, PIN lock) per app design guidelines.
- **API layer:** `actor APIClient` with generic `request<T: Decodable>(_ path:, method:, query:, body:) -> APIEnvelope<T>`; decode dates carefully (ISO8601 with/without milliseconds, date-only strings for forms). Centralize `4031`/`4032` handling to clear Keychain/UserDefaults and reset to login/splash state (no process restart needed in Swift).
- **Secure storage:** `KeychainStore` for token, user ID, passcode (if keeping PIN; better rely on device passcode + LocalAuthentication or store salted hash), `UserDefaults` for onboarding/privacy flags, push token, cached eCards/subscriptions, pending redirects. Offer migration from the Android keys only if cross-platform data transfer is needed (not applicable for new iOS installs).
- **Models:** mirror the field lists in §6.3; use custom CodingKeys for snake_case; keep unknown fields tolerant (offer `detail` variants, event dynamic form fields). Store raw JSON for dynamic form fields (`settings` is a JSON **string** inside event form fields!).
- **HTML content:** for News/Highlight/Offer/Job/Privacy/Description content and eCard HTML, `WKWebView` gives the closest rendering (CSS/links/custom HTML). For simple text-only HTML use `AttributedString(html:)` with fallback. Ensure link taps send to `SFSafariViewController`/`openURL`.

### 9.2 Launch bootstrap (Swift pseudocode)

```swift
func bootstrap() async {
  config = .productionCN // https://w5.ab.ust.hk/msalum/api, locale "cn", env "prod"
  // 1. Version / supported host
  if let versions = try? await api.get("/app/settings/supported-versions", as: SupportedVersions.self),
     let entry = versions.data.supportedVersions.first(where: { $0.version == appVersion && $0.platform == "ios" }) {
      config.apiBase = URL(string: entry.host)!
  } else if config.env == "prod" {
      showForcedUpdateAlert() // non-cancelable alert; Update -> App Store URL
      return
  }
  // 2. System status
  let status = try? await api.get("/app/settings/system-status", as: SystemStatus.self)
  guard status?.meta.code == 200 else { showError(status?.meta.message); return }
  guard status?.data.systemStatus == true else { state = .maintenance(allowsECard: cache.ecards != nil); return }
  // 3. Onboarding
  if defaults.string(forKey: "@DONE_ONBOARD") != "done" {
      if let screens = try? await api.get("/app/onboarding-screens", as: OnboardingResponse.self),
         screens.meta.code == 200, !screens.data.onboardingScreens.isEmpty {
          state = .onboarding(screens.data.onboardingScreens); return
      }
  }
  // 4. Logged-in user checks
  if keychain.hasToken {
      guard let me = try? await api.get("/app/users/me", as: MeResponse.self), me.meta.code == 200 else {
          showError(...); return
      }
      // best-effort push token update
      try? await api.put("/app/users/me/push-token", body: PushTokenBody(...))
      if (me.data.user.barcode ?? "").trimmingCharacters(in: .whitespaces).isEmpty {
          state = .needsProfilePhoto; return
      }
  }
  // 5. App lock
  if keychain.hasPin { state = .locked(pin: ..., biometricsEnabled: ...) }
  else { state = .ready }
}
```
- Note `Route` restoration: original app calls `RNRestart.Restart()` after login/privacy/logout/photo upload — in Swift reset state tree/navigation path to root and re-run bootstrap instead.
- Maintenance page should re-check `/app/settings/system-status` when app becomes active and when returning to it; if operational navigate to `.ready`.

### 9.3 Auth implementation notes (iOS)

- **WebView option (closest parity):** `WKWebView` in a full-screen SwiftUI view; fetch authorize URL from `GET /app/auth/legacy-cas/url`; observe `decidePolicyFor navigationAction`; when `url.scheme == "hk.ust.alum"`, cancel navigation and call `POST /app/auth/legacy-cas/auth` with full URL string + push token/device info. Use non-persistent `WKWebsiteDataStore.nonPersistent()` to mimic `incognito: true`; disable caching (`URLCache` empty / `WKWebsiteDataStore` clean). Force viewport with `WKUserScript` injection (`width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0`) after document start/end.
- **Better native option:** `ASWebAuthenticationSession` with callback scheme `hk.ust.alum` and URL `hk.ust.alum://login` can capture the callback directly from Microsoft Entra; verify server accepts the full callback URL string (it expects `url` field containing query code/state). This avoids embedding a login webview and gives system SSO/password manager.
- **Privacy policy gate:** after token exchange, if `@AGREED_PRIVACY_POLICY != "done"`, present privacy page full-screen with fetched HTML; on Agree store token/id/flag and reset to Home (original restarts app). Remember to preserve pending event redirect across this gate (original code loses it; fix in Swift by holding `pendingEvent` in memory/Keychain).
- **Device info parity for API:** `identifierForVendor?.uuidString` for `device_id` (equivalent of `getUniqueId`), `UIDevice.current.name` (or model) for `device_name` (original uses `getDeviceId` e.g. `iPhone13,2`; choose `identifierForVendor`? Keep documented field names; server likely treats them as opaque strings). Platform `"ios"`; on Android parity use `"android"` / `"android-cn"`.
- **Logout:** `POST /app/auth/logout` first; regardless of success? Original stops on failure; on success clear Keychain token/PIN/biometric flags + defaults `DONE_ONBOARD`/`ECARD_DETAILS`, reset navigation and rerun bootstrap (which will show onboarding again since `DONE_ONBOARD` cleared).
- **Session expiry:** central `APIClient` should detect `meta.code` 4031/4032 and call `AppSession.handleSessionExpired()` → clear auth keys, present alert, reset to root (implement equivalently without process restart).

### 9.4 Payments in Swift

- **WebView gateway (`paymentPage` / subscription WebView):** `WKWebView` with `WKNavigationDelegate`; inspect `webView.url` on navigation changes:
  - Event callbacks: if URL contains `callback/jr_upg/success` → parse `transaction_id` query item → `POST /app/transactions/id/status?id=...` → alert message → show registration success state. If contains `callback/jsup/success` → parse `transaction_id` → poll `GET /app/transactions/id?id=...` every 1.5s up to 100 tries until `data.transaction.status` is `paid`/`cancelled`; show alert then success.
  - Subscription callback: if URL contains `verify?invoiceNumber` → stop loading, call `POST /app/subscriptions/verify` with `invoice_number` captured from `subscribe` response (server returns it; original doesn't extract from URL), toast success, pop.
  - Ensure user-facing loading state while waiting; allow cancellation/back.
- **Alipay:** if `transaction.payment_method` is `alipay_cn_app` or `alipay_hk_app`, integrate AlipaySDK-iOS: register URL scheme (`alipayScheme` per original; use your own bundle scheme), call `payOrder` with `jsup_order_str`, handle result in `AppDelegate`/`onOpenURL` and map `resultStatus` codes exactly (§6.4A). If not integrating SDK, use WebView `redirect_url` fallback (confirm backend supports it for these methods).
- **Event payment payloads:** keep exact body/query names; `joinEventById` body has top-level `event` object; `createNewTransaction` has **no body**, id in query; update/cancel registration use PATCH and query id.
- **Free events / waitlist:** if `totalAmount` is `"Free"` (0) or not a number error; for waitlist (`waiting_list`) don't invoke payment; go straight to success screen.
- **Sports facility application:** original has dead info/payment stubs; implement via `subscriptionPage` flow for sports subscription (the live app button leads there via Apply modal) or wire `sportsFacilitiesApplyNowPage` to it.

### 9.5 eCard implementation notes

- On appear: check `isLoggedIn` else route to login; force portrait (`AppDelegate.supportedInterfaceOrientationsFor` / `UIDevice` orientation lock); save `UIScreen.main.brightness`, set to `1.0`, restore on disappear; start timers: QR refresh 30s, eCards reload 15 min.
- Data: `GET /app/users/me/ecards` → cache JSON in UserDefaults (`@ECARD_DETAILS`); `GET /app/users/me/qrcode` → dynamic QR value + expiry Unix. If offline or `/app/settings/system-status` false, use cached eCards (and dynamic QR if last known).
- Render each eCard as a `WKWebView` with `loadHTMLString(ecard_html, baseURL: nil)` sized to card aspect ratio (width = screen − 80, height = width / 1942 * 1225, corner radius 15). Use horizontal `TabView(.page)` or paged `ScrollView` for carousel; card title + custom page dots + info button (hidden when `service_code == "AAS1"`) → sheet with description.
- Tap card → full-screen page with title `service_name` and full-size WebView of `ecard_html`.
- QR: generate with CoreImage `CIFilter.qrCodeGenerator()` from `qrCodeValue ?? ecard.code`; show expiry footer only when `expire_at_unix` available; for `code_type == "barcode"` render CODE39 (CoreImage has no CODE39 generator — implement Code39 encoder or use Code128 if backend can change).
- App icon/brightness note: setting `UIScreen.main.brightness = 1` affects global display; restore carefully on background/disappear.

### 9.6 Other feature notes & edge cases to fix in Swift

- **Home highlights hidden when empty:** original renders nothing if `highlights == []` (no placeholder). Consider keeping a consistent layout or showing fallback.
- **Home icon API-driven:** never hardcode icon list; map known `type` values to SF Symbols/assets, fall back to `default_icon` and ignore unknown types.
- **Popups sequential:** fetch `/app/pop-ups` only if logged in; resolve asset per popup; log close for each; only show after fetch completes.
- **Subscriptions cache bug:** `@USER_SUBSCRIPTIONS` is only written when the stored value is empty/absent; design Swift to refresh cache every time, and schedule renewal reminders on both platforms (original iOS-only due to early `return` in Android path). Reminder: 2 weeks + 10 hours before `subscription_expiry_date` at 00:00 local? Code: `moment(expiry).subtract(2,'week').add(10,'h')`; title “Renew Service”; body; skip expiry year 3000; IDs `SAO01`/`SAO02` use wording “access right to <lowercased name>”. Consider using `UNCalendarNotificationTrigger`/`UNTimeIntervalNotificationTrigger` and cancel stale IDs.
- **Home page enterTime refresh:** router passes a fresh `enterTime: new Date` on scene enter; screens compare `prevProps.enterTime !== this.props.enterTime` to refetch. In Swift use `.onAppear` / `.task(id:)` or scene phase; refresh Home system status + subscriptions when returning to Home.
- **Happenings quota/date math:** all dates rendered with moment default timezone `Asia/Hong_Kong`; compare dates at day granularity (`YYYY-MM-DD` strings). Use Calendar with timezone `Asia/Hong_Kong` and `startOfDay` comparisons.
- **Registration dynamic fields:** implement generic field renderer supporting `text` and dropdown (picker values likely comma-separated string or array — code splits dropdown_values in `1384`; verify with real payload). Respect `settings.is_required`, `is_alumni_only`, user type rules (Guest hides Student ID; Child shows only first/last name and hides graduation/degree fields; alumni fields disabled for Family/First/StudentID for Alumni ticket). Ticket count dropdown max `max_guest_num + 1`, min 1; guest over-limit validation.
- **Jobs filter:** preserve original behavior (multi-select filter modal with search & remove all; search regex sanitization). Note `jobsPage` adds nav right info button only in `componentDidUpdate` when `enterTime` changes; in Swift show it immediately.
- **Savings tabs:** Coupons tab only visible when logged in and coupons non-empty; allow initial tab `.coupons` when opened from coupon push (`activeTab: 2`). Filter components behave as multi-select modal with confirm/cancel/reset.
- **Coupon QR:** after successful redeem, show modal switch to View QR Code; code modal component `1991` displays generated QR/barcode from coupon; replicate with generated QR (original likely uses coupon code/id). If API returns no QR value, check `1991` payload shape during authenticated testing.
- **Facilities booking:** facility type icons are matched by name via module `2001` mapping (`Activity Room`, `Artificial-turf Soccer Pitch`, `Badminton`, `Basketball`, `Soccer Pitch`, `Common Room`, `Conference Room`, `Lobby Area`, `Court`, `Creativity Room`, `Games Room`, `Lawn Area`, `Meeting Room`, `Mini-soccer Pitch`, etc.) → local assets. For strict parity, bundle the extracted PNGs from `docs/assets/src_images_facility_*.png` or use SF Symbols. Facility page requires sports subscription; auto-show Apply/Renew modal based on `subscriptions[0]`: no subscription or `!has_subscription` → apply modal; `has_subscription && can_subscribe && apply_type == "New"` → apply; `apply_type == "Renew"` and expiry within 31 days → renew modal. On return to facility page, refresh everything and add **Subscription** nav button (opens expiry info modal).
- **Calendar booking:** sequential per-facility timeslot fetches (could parallelize in Swift with TaskGroup); consolidate unique timeslots by `start_time`; allow facility chips filter; booking request body `{ booking: { facility_id, date: "YYYY-MM-DD", start_time, end_time } }`; cancel request query id. Show native alerts (map RN `Alert.alert` to SwiftUI `.alert`).
- **Login-required gating:** Notifications and Me tabs show `LoginRequired` placeholder when logged out (not a redirect). Home icon taps for Job Board/Sports/Library go directly to CAS login. eCard FAB does the same. Also guard `Library`/`Facility`/`Me` API calls that assume auth (4031 handling will otherwise kick user to login alert/restart).
- **Deep links:** only `hk.ust.alum://login` matters for auth; if you add universal links later keep `EVENT_ID_REDIRECT` mechanism compatible. Push payload keys: `event_id`, `news_id`, `coupon_id`, `parking_id`; cold-start initial payload stored then consumed by Home after 3s fallback (original uses `getInitialNotification()` + 3000ms delay). In Swift handle `UNUserNotificationCenterDelegate.didReceive` and cold-start launch options.
- **App lock quirks:** original `appLockPage` from Splash passes `hideNavBar/hideTabBar` and `StatusBar default`; background resume Home calls `checkIfHasPin(true)` and replaces with appLockPage RESET when a PIN is stored and user logged in. Swift: scenePhase `.background -> .active` triggers lock overlay/sheet if logged in + PIN enabled. Face ID usage description required in Info.plist; LocalAuthentication should fall back to device passcode or custom PIN sheet.
- **Profile photo requirement:** barcode empty on `/app/users/me` forces upload page; after upload success original restarts app and bootstrap sees updated barcode. Implement check in bootstrap and after upload refresh `/app/users/me`.
- **Version check nuance:** original compares `platform == Platform.OS` (`"ios"` or `"android"`) and never matches `android-cn`; for Swift you may want to match `"ios"` entries and fall back gracefully if absent. Keep the exact update alert behavior unless product decides otherwise.
- **Dead/stub UI:** `alumniMembershipPage`, `alumniWineMembershipPage`, `sportsFacilitiesApplyNowPage`, `sportsFacilitiesPaymentPage`, `loginPage` are not reachable/meaningful in this build; don't spend time recreating them except if product wants them implemented.
- **Security fixes to consider:** don't embed Alibaba app secret; use Keychain instead of plain AsyncStorage for auth token/PIN; pin API host via ATS/TLS; avoid exposing session token in WebView URLs; sanitize HTML/mailto/tel links; validate deep link scheme; rate-limit PIN attempts (original maxAttempts 9999).

### 9.7 QA checklist for native parity

- [ ] Cold launch with operational system → onboarding (if `DONE_ONBOARD != done`) → GET STARTED → Home.
- [ ] Cold launch with `system_status=false` → Maintenance → returns to Home when status recovers; VISIT ECARD visible if eCard cache exists.
- [ ] Version not in `supported_versions` → non-cancelable update alert; matching version uses entry host.
- [ ] CAS login via WebView captures `hk.ust.alum://login` and exchanges token; first login goes to API privacy page; Agree stores token and proceeds; subsequent logins skip privacy page.
- [ ] Event Register while logged out → login → returns directly to registration form/preview for that event.
- [ ] Profile upload forced when `user.barcode` empty; image picker/crop/upload/alert/refresh flow completes.
- [ ] App lock: set PIN, background/foreground locks app; Face ID/Fingerprint unlock; Turn Passcode Off/Change; PIN persists across app relaunch.
- [ ] Home: highlights (if any), API-driven icon grid paging, news cards, eCard FAB login gate, popups sequential with close logging.
- [ ] Event flows: list/detail badges, quota/waitlist logic, dynamic form validation, total price, payment method picker, register/proceed/update/cancel, WebView callbacks both `jr_upg` and `jsup` polling, Alipay result codes.
- [ ] Notifications: list/empty, mark read on tap, route by type.
- [ ] Me: subscription rows web vs app, Terms/Privacy WebViews, logout clears keys and shows onboarding again.
- [ ] Library/Subscription: card states, email update, subscribe redirect/verify callback.
- [ ] Jobs: search, filter modal, disclaimer modal, detail HTML.
- [ ] Savings: tabs gating when logged out, offer filter, offer detail HTML, coupon redeem/QR flow.
- [ ] Parking: privilege list, QR/barcode modal.
- [ ] Facility booking: subscription apply/renew modals, facility types, booking list, calendar timeslots, reserve/cancel, expiry modals.
- [ ] Edit profile validation & update; push settings switches; eCard carousel/QR refresh/expiry/brightness/portrait.
- [ ] Session expiry (simulate 4031/4032) clears session with alert.
- [ ] Pull-to-refresh on Home/Facility; 10s USTransit polling; offline eCard cache fallback.

---

## 10. Appendices

### 10.1 JS module → scene / component quick index

| Module | Screen / component | Module | Screen / component |
|---|---|---|---|
| `474` | Router / scene registry | `534` | CAS login WebView |
| `1243` | Splash boot | `1246` | Legacy Login |
| `1252` | Home | `1253` | Home eCard FAB |
| `1255` | Highlights carousel | `1257`/`1256` | Swiper wrapper |
| `1258` | Home icon grid | `1259` | Home icon item |
| `1273` | News card | `1274` | Home popup modal |
| `1321` | Onboarding | `1322` | Happenings list |
| `1323` | Event card | `1324` | Happening detail |
| `1375` | Notifications list | `1376` | Notification item |
| `1377` | Notification routing helper | `1378` | Notifications empty state |
| `1380` | Me | `1381` | Membership/subscription row |
| `1382` | News detail | `1383` | Highlight detail |
| `1384` | Registration form | `1405` | Registration preview/summary |
| `1411` | Registration success/status | `1412` | USTransit |
| `1413` | Job Board | `1414` | Job disclaimer modal |
| `1415` | Job filter modal | `1417` | Dropdown picker component |
| `1590` | Job detail | `1591` | Library |
| `1592` | Library subscription card | `1593` | Subscription page |
| `1594` | Alum eCard | `1612` | eCard QR/barcode panel |
| `1969` | eCard carousel | `1980` | eCard description modal |
| `1982` | Savings tabs | `1983`/`1985` | Alumni/Campus offers tabs |
| `1986` | Coupons tab | `1989` | Coupon redeem modal |
| `1990` | Coupon card | `1991` | Coupon code modal |
| `1992` | Offer detail | `1993` | Parking |
| `1994` | Parking card | `1995` | Parking details modal |
| `1996` | Give to UST WebView | `1997` | Facility booking |
| `1998` | Facility apply/subscription modal | `2029` | No upcoming bookings |
| `2031` | Booking card | `2032` | Subscription expiry modal |
| `2033` | Renew access modal | `2034` | Sports apply stub |
| `2036` | Sports payment stub | `2037` | Calendar/timeslot/booking |
| `2083` | Edit profile | `2086` | Push notification settings |
| `2087` | App lock settings/enter PIN | `2088` | react-native-pincode wrapper |
| `2141`/`2142` | Alumni Membership / Wine Membership (blank stubs) | `2143`/`2144` | Terms / Privacy WebViews (same URL) |
| `2145`–`2148` | Transcript / Souvenir / Path Advisor / Help WebViews | `2149` | External event WebView |
| `2150` | Payment WebView | `2152` | eCard image WebView |
| `2153` | Maintenance | `2155` | Push notification wrapper |
| `2157` | Upload profile photo | `2164` | First-login privacy policy |
| `1242` | Loading spinner | `1245` | `isLoggedIn()` helper |
| `1247`–`1250` | Dialog/ProgressDialog/ConfirmDialog | `551`/`549`/`552`/`553` | API client / aggregator / storage keys / config |

### 10.2 Live API response samples (15 Dec 2026)

```json
// GET /app/settings/system-status
{"meta":{"code":200,"message":"Success"},"data":{"system_status":true}}

// GET /app/settings/home-screen (data.icons)
{"meta":{"code":200,"message":"Success"},"data":{"icons":[
 {"type":"happenings","name":"Happenings","enabled":true},
 {"type":"job_board","name":"Job Board","enabled":true},
 {"type":"savings","name":"Savings","enabled":true},
 {"type":"sports","name":"Sports","enabled":true},
 {"type":"library","name":"Library","enabled":true},
 {"type":"ust_transit","name":"USTransit","enabled":true},
 {"type":"give_to_ust","name":"Give to UST","enabled":true},
 {"type":"parking","name":"Parking","enabled":false},
 {"type":"transcript","name":"Transcript","enabled":true},
 {"type":"souvenir","name":"Souvenir","enabled":true},
 {"type":"path_advisor","name":"Path Advisor","enabled":true},
 {"type":"help","name":"Help","enabled":true}]}}

// GET /app/onboarding-screens (first item)
{"meta":{"code":200,"message":"Success"},"data":{"total":4,"page":1,"limit":10000,"count":4,
 "onboarding_screens":[{"id":"8627015a-54cb-449c-80af-480803d8dbc8","name":"Alum eCard",
  "publish_date":"2020-12-28T16:00:00.000Z","asset_id":"69d62162-4f26-4b95-9098-e114935b38f2",
  "sort":1,"rnum":1, ...}]}}

// GET /app/assets/id?asset_id=69d62162-4f26-4b95-9098-e114935b38f2
{"meta":{"code":200,"message":"Success"},"data":{"asset":{"file_type":"image",
 "file_name":"ALUM ECARD.jpg","file":"data:image/jpg;base64,/9j/4AAQSkZJRg..."}}}

// GET /app/news (first item, description truncated)
{"meta":{"code":200,"message":"Success"},"data":{"total":2,"page":1,"limit":999999,"count":2,
 "news":[{"id":"340ac146-f1e0-4ddf-ac36-1dd2117f3365",
  "title":"HKUST President and Chinese Academy of Sciences Academician Prof. Nancy Ip Receives UNESCO Honor for a Second Time 2026-11-07",
  "description":"<p><strong>Prof. Nancy IP, President, ...</strong>...</p>",
  "display_date":"2026-11-12T16:00:00.000Z","asset_id":"9667eb14-e8dd-43d7-9605-ed438835370b",
  "created_at":"2026-11-13T09:24:46.893Z", ...}]}}

// GET /app/events
{"meta":{"code":200,"message":"Success"},"data":{"total":0,"page":1,"limit":99999,"count":0,"events":[]}}

// GET /app/transit-schedules (trimmed)
{"meta":{"code":200,"message":"Success"},"data":{"transit_schedules":[
 {"route":"11 Minibus","sequences":[{"seq":1,"lockedToInterval":0,"lockedToIntervalName":"Chui Hung Station","to":"Hang Hau Village","etaInfo":[]},
  {"seq":2,"lockedToInterval":0,"lockedToIntervalName":"Hang Hau Village","to":"Chui Hung Station","etaInfo":[]}]},
 {"route":"11M Minibus","sequences":[{"seq":1,"to":"HKUST (North)","etaInfo":[]},{"seq":2,"to":"Hang Hau Station","etaInfo":[]}]},
 {"route":"12 Minibus","sequences":[{"seq":1,"to":"Sai Kung Pier","etaInfo":[]},{"seq":2,"to":"Metro City Plaza","etaInfo":[]}]},
 {"route":"792M Bus","sequences":[{"seq":1,"to":"Tseung Kwan O","etaInfo":[]},{"seq":2,"to":"Sai Kung","etaInfo":[]}]}]}}

// GET /app/jobs without Bearer token
{"meta":{"code":4031,"message":"Missing Bearer Token."}}
```

### 10.3 Analysis method & limitations

- **Static analysis:** unpacked APK (`apktool` + `pyaxml`) for manifest/resources/assets/native classes; parsed 2,162 unbundled Metro JS modules and traversed dependencies from entry module `1` → `473` → `474`; extracted screens, state, API calls, navigation actions, storage keys and style tokens directly from minified JS. Prettified copies and scripts are scratch-only; all deliverables are under `docs/`.
- **Live checks:** read-only unauthenticated GET requests were made to public production endpoints listed in §4.3 to capture real response shapes, field names and imagery for mockups. No authenticated endpoints were called and no credentials were used.
- **Not captured:** authenticated screens (real user profile, eCards HTML, subscriptions, coupons, jobs/facility data, payment gateways, push delivery) could not be observed live. Fields for these screens are inferred from the app's own JSX/state access and service modules; verify exact response payloads against a test account/API sandbox before finalizing Swift `Codable` models, especially `getEventById`/`joinEventById`, `getFacilityTimeslots`, `getSubscriptionById`, `getCoupons`, and `getUserMe`.
- **Screenshots:** rendered with headless Chrome at 390×844 @2x to `docs/screenshots/` from the code-derived layouts and extracted real assets; remote API-backed images in `docs/assets/` were fetched from the live public API on 15 Dec 2026. Mockups use sample event/registration/job/library/parking/facility data where production API was empty or auth-gated.
- **Secrets:** the APK contains an Alibaba push app secret and Firebase config; these are intentionally only referenced as findings, not to be reused in the iOS app.
