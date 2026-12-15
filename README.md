# Alumni Lab

A bilingual Next.js blog with a single post about the HKUST Alumni Android app. The English post is at `/en` and the Traditional Chinese edition is at `/zh-HK`. Each edition links to two companion pages. `/stories` shows all 20 user stories on one scrolling page. It has a contents sidebar, and each recording is pinned beside its steps and scrubs as the reader scrolls. `/migration` is the proposed SwiftUI migration guide. Old `/stories/<slug>` URLs redirect to `/stories#<slug>`.

## Local development

Use Node.js 22 or newer and Bun.

```sh
cd website
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:3000. Both development and production builds copy the numbered screenshots, posters and MP4s from `docs/screenshots` and `docs/recordings` into the generated `website/public/media` directory. When `docs/recordings/scrub` exists, recordings are copied from there instead. These are 540px encodes with a keyframe every second, so scroll scrubbing stays smooth. Regenerate them with `bun run encode`, which requires ffmpeg. Keep these source directories with the app. The APK, extracted files and raw analysis are unnecessary for deployment.

## Story feedback

The **Feedback** button beside each story number opens a platform and screenshot picker. Submission creates a public issue in [sirily11/hkust-new-alumni-app](https://github.com/sirily11/hkust-new-alumni-app/issues). The issue embeds the selected images from the website. No files are uploaded.

Set these server variables in the deployment or in `website/.env.local` and restart the server.

- `GITHUB_TOKEN` should be a fine-grained token scoped to this repository with read and write access to Issues.
- `FEEDBACK_SITE_URL` should be the site's public HTTPS origin where the story pages and `/media/` images are accessible. On Vercel it defaults to `https://` followed by `VERCEL_PROJECT_PRODUCTION_URL`.

Without a token and a public origin, the site stays browsable and submissions report that feedback is unavailable. The endpoint accepts anonymous submissions and limits bursts per server instance. For public deployments, configure a shared rate limit for `POST /api/story-feedback` at the edge.

## Production preview and checks

```sh
bun run build
bun run start --hostname 127.0.0.1 --port 3178
```

In a second terminal, from `website/`, run `bun run test` with Google Chrome installed. Set `BASE_URL` to test another local port. Set `PREVIEWS` to an output directory to save screenshots.

## Content

Edit the placeholder article in `website/content/en.mdx` and `website/content/zh-HK.mdx`. Each file exports the page title and description, followed by the article body.

The guide draws on `docs/hkust-alumni-android-analysis.md`. The numbered stories in `website/lib/stories.ts` follow `docs/hkust-alumni-user-stories.md`. Each translation pair is ordered English then Traditional Chinese. Media is reconstructed from the app design and includes sample data. The recordings are scripted walkthroughs with the original English UI.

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

Restart the website after rebuilding media. The story page and the article’s demo and screenshot dialogs offer the side-by-side and single-platform views. Use the device pickers above Android and iOS to switch each preview independently. The choices carry over to other screenshots and walkthroughs while browsing. In the six-dot **More comparisons** menu, choose **Compare Android devices** for Pixel 6 and Foldable or **Compare iPhones** for iPhone and iPhone Duo. Both development and production builds require the Android captures in `docs/kotlin` and all three iOS sets in `docs/swift`.
