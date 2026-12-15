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
