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

Use dedicated, booted simulators. These scripts install and relaunch the preview app for each screen. Pass a space-separated `SCREENS` list to recapture only selected IDs. Keep screenshots within each platform at the same device size.

```sh
./scripts/capture-swift.sh <iPhone-simulator-UDID> <absolute-DerivedData-path>
./scripts/capture-android.sh emulator-5554
bun scripts/walkthroughs.ts
```

The Android command requires `ANDROID_HOME`. The last command requires FFmpeg and ffprobe and can take `swift` or `kotlin` to rebuild one platform. It edits the captured PNGs into silent walkthroughs with transitions, using the length of each original clip. They are scripted sequences, so individual gestures and transitions may differ in timing. The original images are the existing reconstructions. New iOS images come from `simctl io screenshot` and Android images must come from `adb exec-out screencap`.

Restart the website after rebuilding media. The story page and the article’s demo and screenshot dialogs offer the side-by-side and single-platform views. The Kotlin option activates when its media set is present in `docs/kotlin`. The website build also requires `docs/swift`.
