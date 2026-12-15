import { existsSync } from "node:fs"
import { copyFile, mkdir, readdir } from 'node:fs/promises'

// Only expose walkthrough assets, never the APK or raw analysis.
// Recordings prefer the scrub-friendly encodes from scripts/encode.mjs.
const scrub = new Set(await readdir('../docs/recordings/scrub').catch(() => []))
await mkdir('public/media', { recursive: true })
for (const [directory, prefix, extension] of [
  ['screenshots', 'screen', 'png'],
  ['recordings', 'story', 'mp4'],
  ['recordings/posters', 'story', 'png'],
]) {
  const source = '../docs/' + directory
  for (const file of await readdir(source)) {
    const match = file.match(/^(?:route-)?(\d+)-.*\.(png|mp4)$/)
    if (match?.[2] === extension) {
      const from = extension === 'mp4' && scrub.has(file) ? source + '/scrub/' + file : source + '/' + file
      await copyFile(from, 'public/media/' + prefix + Number(match[1]) + '.' + extension)
    }
  }
}

for (const app of ['kotlin', 'swift']) {
  if (app === 'kotlin' && !existsSync('../docs/kotlin/story20.mp4')) continue
  const target = 'public/media/' + app
  await mkdir(target, { recursive: true })
  for (const [prefix, count, ext] of [['screen', 47, 'png'], ['story', 20, 'mp4']]) {
    for (let id = 1; id <= count; id++) {
      const name = prefix + id + '.' + ext
      await copyFile('../docs/' + app + '/' + name, target + '/' + name)
    }
  }
}
