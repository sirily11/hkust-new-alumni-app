## Screenshots

- Save new and refreshed screenshots as WebP at their original dimensions. Use `cwebp -q 92 input.png -o output.webp` and keep temporary PNG captures out of version control.
- For the comparison, use `scripts/capture-android.sh` or `scripts/capture-swift.sh`. Keep the source images in `docs/` and run `node scripts/media.mjs` from `website/` to refresh the generated copies.
