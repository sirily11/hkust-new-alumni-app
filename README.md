# Alumni Rethink

The Next.js site covers the HKUST Alumni app in English, Traditional Chinese and Simplified Chinese. The Comparison page at `/stories` puts the reconstructed original alongside the native designs for 20 original flows, the [Wallet pilot](docs/wallet-pilot.md) at `/stories#wallet`, Path Advisor at `/stories#path-advisor`, and Ask Alumni at `/stories#ask-alumni`. Ask Alumni shows event, bus and court booking questions on both platforms. The original app finds events through Happenings. It uses sample replies and a scripted transcript. The result opens Event details without registering. Scroll or play to advance the screens together. The last frame stays pinned for one extra step. Old `/stories/<slug>` URLs redirect to `/stories#<slug>`. The SwiftUI migration guide is at `/migration`.

## Local development

Use Node.js 22 or newer and Bun.

```sh
cd website
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:3000. Development and production builds copy MotionSwift WASM and numbered WebP screenshots from `docs/screenshots`, `docs/kotlin` and `docs/swift`. The Comparison page and article demo play the original MP4s from `docs/recordings`, preferring the optimized copies in `scrub/`. Android and iOS previews render live using `website/lib/walkthrough.ts` and follow the recording’s progress. Building the site does not require FFmpeg.

## Story feedback

**Submit feedback** offers three destinations for the selected platform, screenshots and comment. Email and FlowcyCode work without GitHub sign-in.

- **Email** opens a draft addressed to `support@rxlab.app` with a subject, feedback and screenshot links. To override the recipient, set `NEXT_PUBLIC_FEEDBACK_EMAIL` before building. For long drafts the visitor pastes the copied body before sending.
- **FlowcyCode** opens `rxcode://chat?git=<encoded GitHub remote>&prompt=<encoded prompt>` on macOS. If the page stays visible and focused for two seconds, it redirects to [flowcy.dev](https://flowcy.dev) for installation. Add the repository as a local project first. FlowcyCode matches the Git origin and opens a new project window with an editable prompt. Only the visitor can send it.
- **GitHub issue** keeps the platform, selected screens and text in the current tab while the reader signs in through GitHub. After returning, the reader checks their GitHub username and chooses **Create GitHub issue** to publish in [sirily11/hkust-new-alumni-app](https://github.com/sirily11/hkust-new-alumni-app/issues). The callback never publishes a draft.

Choose **Add to queue** from the feedback menu or any feedback form to save a comment in this browser tab. The cart shows how many comments are waiting across comparisons. Open it to edit the text, platform or screenshots, remove items, and choose one destination for the whole batch. The queue survives reloads and GitHub sign-in. Creating an issue through the site clears it on success. For email, FlowcyCode and manual GitHub drafts, use **Clear queue** after sending in the other app.

### Enable GitHub sign-in

1. [Register a GitHub App](https://github.com/settings/apps/new). Give it **Issues → Read and write** repository permission and install it on `sirily11/hkust-new-alumni-app`. Webhooks are unnecessary. This uses the [GitHub App OAuth web flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) with user access tokens.
2. Add the exact callback URL for each origin you serve, for example `https://your-domain.example/api/story-feedback/auth/callback` and `http://localhost:3000/api/story-feedback/auth/callback`. For the production preview below use `http://127.0.0.1:3178/api/story-feedback/auth/callback`.
3. Set `GITHUB_CLIENT_ID` (the app's client ID), `GITHUB_CLIENT_SECRET` and `FEEDBACK_SITE_URL` in the deployment or `website/.env.local`, then restart. Keep credentials server-side. Feedback no longer uses `GITHUB_TOKEN`.
4. Set `FEEDBACK_SITE_URL` to the site's canonical public HTTPS origin. It defaults to `https://` followed by `VERCEL_PROJECT_PRODUCTION_URL`. Use the same host for the production callback. Localhost and 127.0.0.1 use their own HTTP callback and can use the public site for links.

Issues embed screenshots from the public site's `/media/` directory. Local development without a public site includes screen names and paths instead. The encrypted HttpOnly session lasts one hour. Signing out clears the local session. The server limits bursts per instance. For public deployments, configure a shared rate limit for `POST /api/story-feedback` at the edge.

When sign-in is unavailable on the current host, **Review on GitHub** opens a prefilled GitHub issue for the reader to submit there. Long drafts use the clipboard to avoid URL length limits.

## Production preview and checks

```sh
bun run build
bun run start --hostname 127.0.0.1 --port 3178
```

In a second terminal, from `website/`, run `bun run test` with Google Chrome installed. Set `BASE_URL` to test another local port. Set `PREVIEWS` to an output directory to save WebP screenshots with `cwebp`.

## Content

Edit the landing page in `website/content/en.mdx`, `website/content/zh-HK.mdx` and `website/content/zh-CN.mdx`. Each file exports the page title and description, followed by the article body. The case study screenshots live in `docs/case-study/`.

The guide draws on `docs/hkust-alumni-android-analysis.md`. The numbered stories in `website/lib/stories.ts` follow `docs/hkust-alumni-user-stories.md`. Translations are ordered English, Traditional Chinese, then Simplified Chinese. The original UI is reconstructed, and the native previews use sample data.

## Native UI previews

Open `ios/Alumni.xcodeproj` in Xcode 26 or newer, or open `android/` in Android Studio with JDK 17 or 21 and Android SDK 35. The iOS project targets iOS 26 for Liquid Glass. Both apps start on Home. Regular-width iPad windows and unfolded Android windows show a sidebar beside the active screen. Home highlights campus news, the next three events and alumni benefits. The sidebar provides access to services, notifications and the main tabs. On Android, flat windows use two columns from 640 × 480 dp. In book posture, the divider follows the hinge. Compare [Home on both platforms](docs/previews/adaptive/home.png) and [Android navigation after resizing](docs/previews/adaptive/resize.png). See [Apple’s split view guidance](https://developer.apple.com/design/human-interface-guidelines/split-views) and [Android’s foldable guidance](https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation).

In compact windows, the bottom bar switches between Home, Ecards and Me. Tap the bell in the toolbar to view notifications. The sparkle button in the sidebar or next to the tabs opens Ask Alumni on devices with Apple Intelligence ready or Gemini Nano supported through Android AICore. Android checks ML Kit availability on resume and offers an on-demand model download inside the sheet when needed. Typed questions use the local event, transit and booking examples. Unsupported devices keep the three tabs and can browse events through Happenings. Use the grid in the toolbar to open a specific screen. The first 47 examples in `design/screens.json` share the original screen numbers. The views use local sample data. Account, payment, upload and booking actions do not contact a server.

Compare [desktop](docs/previews/comparison-duo.webp) and [mobile](docs/previews/comparison-duo-mobile.webp) views of Home. Each device has 50 base screenshots, additional comparison states and 20 scripted walkthroughs. The Android 15 (API 35) previews use a [Pixel 6](docs/kotlin) at 1080 × 2400 and an [unfolded 7.6-inch foldable](docs/kotlin/foldable) at 1768 × 2208. See them together on [desktop](docs/previews/android-pair-1280.webp) or [mobile](docs/previews/android-pair-390.webp). iOS uses the [iPhone](docs/swift), [iPhone Duo](docs/swift/iphone-duo) and [11-inch iPad Pro](docs/swift/ipad) simulators.

### App lock (US-11)

Open **Me → Passcode lock** and confirm a four-digit passcode. Enable Face ID, Touch ID or Android biometric unlock by completing the system prompt. Android requires a strong biometric enrolled on the device. The local app lock is independent of the sample account. Keep the PIN available because the preview has no server-side recovery.

To check the lock, tap **Lock now**, cancel the biometric prompt and verify that the keypad stays visible. Try an incorrect PIN, then the correct one. Background the app and return, then repeat after a cold launch and unlock with an enrolled biometric. Changing or removing the PIN requires the current PIN. Signing out clears the lock.

See the unlock screens for [Face ID](docs/swift/screen25.webp), [Touch ID](docs/previews/app-lock/touch-id-unlock.png) and [Android](docs/kotlin/screen25.webp).

For US-11 phone captures, save screen 24 after enabling biometrics, then tap **Lock now** and capture screen 25. Turn the lock off before running automated capture scripts for other stories. The lock also applies to debug preview launches.

### Path Advisor

Open **Home → Path Advisor** or select it in the sidebar. Tap a landmark on the [campus map](docs/swift/screen61.webp) to [set an endpoint](docs/kotlin/screen64.webp). You can also [search locations](docs/swift/screen62.webp), swap the endpoints and [preview the walk](docs/kotlin/screen63.webp). The five landmarks form one illustrative route. Use **Open live map** to choose locations in HKUST’s service for actual directions. Selections stay local.

Review the [iPhone](docs/previews/path-advisor/swift.jpg) and [Android](docs/previews/path-advisor/kotlin.jpg) screens. [Android interaction examples](docs/previews/path-advisor/route-changes.jpg) show a building search for “Academic”, the reverse walk to North Gate and a shorter walk to Learning Commons.

Capture with `SCREENS="61 62 63 64"` and run `node scripts/media.mjs` from `website/` to refresh story 22. Both apps use `docs/assets/campus.png`, exported with `rsvg-convert design/campus.svg -o docs/assets/campus.png`.

### USTransit

Screen 13 opens the [departures sheet](docs/previews/transit/overview.png). Tap a route to [expand its stops](docs/previews/transit/expanded.png), then select a stop on the map or in the list. The native apps query public [Green Minibus](https://data.etagmb.gov.hk/eta/stop/20012474) and [Citybus](https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/003130/792M) feeds while the screen is active. Requests repeat ten seconds after each refresh. Empty predictions and network errors are displayed separately.

The ordered stops in `docs/assets/transit.json` come from the operators’ route-stop and stop endpoints, split at HKUST. Dashed lines connect stops in order. The web comparison uses captured times. Click 11M in either native preview to expand both. Use `SCREENS="13 59"` with the capture scripts and `bun scripts/walkthroughs.ts "" 7` to regenerate this comparison.

### Wallet comparison

US-21 adds four native preview frames per device from `docs/previews/wallet`. The original column replays US-13. See the [desktop](docs/previews/wallet/comparison-en.webp) and [mobile](docs/previews/wallet/comparison-zh-HK.webp) captures. Run `make wallet-test` for the pilot service tests. See [configuration, compatibility and release checks](docs/wallet-pilot.md) before enabling a method.

### API contract

[API flow and authentication](docs/api-flow.md) includes Mermaid diagrams for launch, Entra ID sign-in, bearer-token use, session expiry and logout.

`openapi.yaml` describes the 64 operations identified in the Android analysis, including transit, plus eight pilot Wallet and reader operations. Some protected response payloads are deliberately open objects until the server shapes can be verified. The contract records the existing service, including its legacy photo body. No upload is implemented in these previews.

Run these commands from the root with Java 17 or 21, curl and shasum. The script downloads OpenAPI Generator 7.14.0 on first use and checks its SHA-256. Set `OPENAPI_JAR` to use an existing copy. Install XcodeGen to refresh project references when changing the set of Swift sources.

```sh
make validate
make generate
# Or regenerate one platform
make generate-swift
make generate-kotlin
```

The generated directories are replaced on each run. Swift uses URLSession and async/await in `ios/Generated`. Kotlin uses Retrofit suspend interfaces and Gson models in `android/generated`. Debug uses localhost on iOS and the emulator host alias on Android, both on port 3100. Release uses the HTTPS service in the spec. No live credentials are included.

### Launch and onboarding

[Compare the redesigned Job Board](docs/previews/onboarding-job-board.png) or view the whole tour on [iOS](docs/previews/onboarding-swift.png) and [Android](docs/previews/onboarding-kotlin.png).

Open preview 1 and tap the splash screen, or open preview 3 to present the full-screen onboarding sheet over Home. Swipe or use the buttons to move through Alum eCard, Library and Sports, Savings and Job Board. The comparison uses capture IDs 48, 49, 50 and 3 in that order to preserve the original Job Board links. Use `SCREENS="1 48 49 50 3"` with either capture script. The first comparison uses three seconds per step and reconstructs the missing original slides from the bundled artwork. Run `bun scripts/walkthroughs.ts "" 1` to rebuild it for all devices.

### Rebuild the comparisons

Use dedicated, booted simulators. These scripts install and relaunch the preview app for each screen. The scripts include the native Path Advisor states on both platforms. All scripted iOS captures simulate Apple Intelligence availability so the Ask Alumni button appears. The Android assistant captures simulate a supported device for screens 55–58 and 66–67. Event checkout uses a local Apple Pay or Google Pay preview (36 → 65 → 12). Neither app requests a payment token or charges a card. To preview the supported Android UI on an emulator, launch the debug activity with `--es agentPreview home`, `start`, `voice`, `chat`, `bus`, `booking` or `download`. Debug previews use sample replies. Omit the extra to check AICore on a real device. Pass a space-separated `SCREENS` list to recapture only selected IDs. Use the same screen size for every capture within a device set. For iPhone Duo, install a compatible simulator runtime first. Check that `xcrun simctl list runtimes -j` includes iPhone Duo in `supportedDeviceTypes`. Leave the Duo folded for capture. The cover uses display 1 (1398 × 2034). The unfolded preview renders the SwiftUI window at 951 × 669 points on that simulator and captures its view hierarchy. Rotate the iPad simulator to match the requested orientation before running each iPad capture.

```sh
./scripts/capture-swift.sh <iPhone-simulator-UDID> <absolute-DerivedData-path>
./scripts/capture-swift.sh <iPhone-Duo-simulator-UDID> <absolute-DerivedData-path> iphone-duo
./scripts/capture-swift.sh <iPhone-Duo-simulator-UDID> <absolute-DerivedData-path> iphone-duo-unfolded
./scripts/capture-swift.sh <iPad-simulator-UDID> <absolute-DerivedData-path> ipad
./scripts/capture-swift.sh <iPad-simulator-UDID> <absolute-DerivedData-path> ipad-landscape
./scripts/capture-android.sh emulator-5554
./scripts/capture-android.sh emulator-5556 foldable
bun scripts/walkthroughs.ts
```

Android and iOS default to UST Blue (`#003366` in light mode and `#A6CCFF` in dark mode). Existing Android theme choices are preserved. On Android, open **Me → Color theme** or use the grid icon in the top bar and select **Color theme**. Device colors follow Android's wallpaper palette where available. Ocean, Jade, Iris and Coral follow the system's light or dark mode. The comparison website has a [palette button](docs/previews/ust-blue-comparison.webp) when Android is visible. It remembers the choice in this browser and uses the same theme for both Android layouts.

Pass `ustblue` (the default), `system`, `ocean`, `jade`, `iris` or `coral` as the third argument to capture a theme without changing the app's saved selection. For example, `SCREENS="6 21" ./scripts/capture-android.sh emulator-5554 phone jade` captures Home and Me. Both capture scripts require `cwebp` (install with `brew install webp`). Themes other than UST Blue write numbered WebP images under `docs/kotlin/<theme>/` or `docs/kotlin/foldable/<theme>/`. Run `node scripts/media.mjs` from `website/` after recapturing to refresh the viewer.

The Android commands require `ANDROID_HOME`. Replace the example serials with your own. Use the 7.6-inch Fold-in profile in the unfolded position for the second capture. The last command requires FFmpeg and ffprobe and takes an optional directory name (`swift`, `swift/iphone-duo`, `swift/ipad`, `kotlin` or `kotlin/foldable`) to rebuild one device. It edits the captured WebP images into silent walkthroughs with transitions, using the length of each original clip. They are scripted sequences, so individual gestures and transitions may differ in timing. The original images are the existing reconstructions. Except for the unfolded Duo window, new iOS images come from `simctl io screenshot` and Android images must come from `adb exec-out screencap`.

Restart the website after rebuilding media. The Comparison page and the article’s demo and screenshot dialogs offer the side-by-side and single-platform views. Use the device pickers above Android and iOS to switch each preview independently. Use Fold or Unfold on the iPhone Duo and Android Foldable, or switch between Portrait and Landscape on iPad. Android uses the compact phone screenshots for its cover. The choices carry over to other screenshots and walkthroughs while browsing. In the six-dot **More comparisons** menu, choose **Compare Android devices** for Pixel 6 and Foldable or **Compare iPhones** for iPhone and iPhone Duo. Both development and production builds require the Android captures in `docs/kotlin` and all five iOS sets in `docs/swift`.
