# Alumni Rethink

The Next.js site covers the HKUST Alumni app in English, Traditional Chinese and Simplified Chinese. The Comparison page at `/stories` puts the reconstructed original alongside the native designs for 20 flows. Scroll or play to advance the screens together. The last frame stays pinned for one extra step. Old `/stories/<slug>` URLs redirect to `/stories#<slug>`. The SwiftUI migration guide is at `/migration`.

## Local development

Use Node.js 22 or newer and Bun.

```sh
cd website
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:3000. Development and production builds copy MotionSwift WASM and numbered PNG screenshots from `docs/screenshots`, `docs/kotlin` and `docs/swift`. The Comparison page and article demo play the original MP4s from `docs/recordings`, preferring the optimized copies in `scrub/`. Android and iOS previews render live using `website/lib/walkthrough.ts` and follow the recording’s progress. Building the site does not require FFmpeg.

## Story feedback

The **Feedback** dialog keeps the platform, selected screens and text in the current tab while the reader signs in through GitHub. After returning, the reader checks their GitHub username and chooses **Create GitHub issue** to publish in [sirily11/hkust-new-alumni-app](https://github.com/sirily11/hkust-new-alumni-app/issues). The callback never publishes a draft.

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

In a second terminal, from `website/`, run `bun run test` with Google Chrome installed. Set `BASE_URL` to test another local port. Set `PREVIEWS` to an output directory to save screenshots.

## Content

Edit the placeholder article in `website/content/en.mdx` and `website/content/zh-HK.mdx`. Each file exports the page title and description, followed by the article body.

The guide draws on `docs/hkust-alumni-android-analysis.md`. The numbered stories in `website/lib/stories.ts` follow `docs/hkust-alumni-user-stories.md`. Translations are ordered English, Traditional Chinese, then Simplified Chinese. The original UI is reconstructed, and the native previews use sample data.

## Native UI previews

Open `ios/Alumni.xcodeproj` in Xcode 26 or newer, or open `android/` in Android Studio with JDK 17 or 21 and Android SDK 35. The iOS project targets iOS 26 for Liquid Glass. Both apps start on Home. Use the grid in the toolbar to open a specific screen. The 47 examples in `design/screens.json` share the original screen numbers. The views use local sample data. Account, payment, upload and booking actions do not contact a server.

Compare [desktop](docs/previews/comparison-duo.png) and [mobile](docs/previews/comparison-duo-mobile.png) views of Home. Each device has 47 screenshots and 20 scripted walkthroughs. The Android 15 (API 35) previews use a [Pixel 6](docs/kotlin) at 1080 × 2400 and an [unfolded 7.6-inch foldable](docs/kotlin/foldable) at 1768 × 2208. See them together on [desktop](docs/previews/android-pair-1280.png) or [mobile](docs/previews/android-pair-390.png). iOS uses the [iPhone](docs/swift), [iPhone Duo](docs/swift/iphone-duo) and [11-inch iPad Pro](docs/swift/ipad) simulators.

### API contract

`openapi.yaml` describes the 64 operations identified in the Android analysis, including transit. Some protected response payloads are deliberately open objects until the server shapes can be verified. The contract records the existing service, including its legacy photo body. No upload is implemented in these previews.

Run these commands from the root with Java 17 or 21, curl and shasum. The script downloads OpenAPI Generator 7.14.0 on first use and checks its SHA-256. Set `OPENAPI_JAR` to use an existing copy. Install XcodeGen to refresh project references when changing the set of Swift sources.

```sh
make validate
make generate
# Or regenerate one platform
make generate-swift
make generate-kotlin
```

The generated directories are replaced on each run. Swift uses URLSession and async/await in `ios/Generated`. Kotlin uses Retrofit suspend interfaces and Gson models in `android/generated`. Debug uses localhost on iOS and the emulator host alias on Android, both on port 3100. Release uses the HTTPS service in the spec. No live credentials are included.

### Rebuild the comparisons

Use dedicated, booted simulators. These scripts install and relaunch the preview app for each screen. Pass a space-separated `SCREENS` list to recapture only selected IDs. Use the same screen size for every capture within a device set. For iPhone Duo, install a compatible simulator runtime first. Check that `xcrun simctl list runtimes -j` includes iPhone Duo in `supportedDeviceTypes`. Leave the Duo folded for capture. The script records display 1 (1398 × 2034).

```sh
./scripts/capture-swift.sh <iPhone-simulator-UDID> <absolute-DerivedData-path>
./scripts/capture-swift.sh <iPhone-Duo-simulator-UDID> <absolute-DerivedData-path> iphone-duo
./scripts/capture-swift.sh <iPad-simulator-UDID> <absolute-DerivedData-path> ipad
./scripts/capture-android.sh emulator-5554
./scripts/capture-android.sh emulator-5556 foldable
bun scripts/walkthroughs.ts
```

The Android commands require `ANDROID_HOME`. Replace the example serials with your own. Use the 7.6-inch Fold-in profile in the unfolded position for the second capture. The last command requires FFmpeg and ffprobe and takes an optional directory name (`swift`, `swift/iphone-duo`, `swift/ipad`, `kotlin` or `kotlin/foldable`) to rebuild one device. It edits the captured PNGs into silent walkthroughs with transitions, using the length of each original clip. They are scripted sequences, so individual gestures and transitions may differ in timing. The original images are the existing reconstructions. New iOS images come from `simctl io screenshot` and Android images must come from `adb exec-out screencap`.

Restart the website after rebuilding media. The Comparison page and the article’s demo and screenshot dialogs offer the side-by-side and single-platform views. Use the device pickers above Android and iOS to switch each preview independently. The choices carry over to other screenshots and walkthroughs while browsing. In the six-dot **More comparisons** menu, choose **Compare Android devices** for Pixel 6 and Foldable or **Compare iPhones** for iPhone and iPhone Duo. Both development and production builds require the Android captures in `docs/kotlin` and all three iOS sets in `docs/swift`.
