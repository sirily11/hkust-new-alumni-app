import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { copyAssets } from '@motionswift/wasm/assets'

await copyAssets('public')

// Only the original uses recordings. Prefer the frequent-keyframe versions for scroll seeking.
const recordings = '../docs/recordings'
const scrub = new Set(await readdir(recordings + '/scrub').catch(() => []))
await mkdir('public/media', { recursive: true })
for (const file of await readdir(recordings)) {
  const match = file.match(/^route-(\d+)-.*\.mp4$/)
  if (!match) continue
  const target = 'public/media/story' + Number(match[1])
  await copyFile(recordings + (scrub.has(file) ? '/scrub/' : '/') + file, target + '.mp4')
  await copyFile(recordings + '/posters/' + file.replace(/\.mp4$/, '.png'), target + '.png')
}

// MotionSwift uses the same numbered screenshots as the gallery.
for (const file of await readdir('../docs/screenshots')) {
  const match = file.match(/^(\d+)-.*\.png$/)
  if (match) await copyFile('../docs/screenshots/' + file, 'public/media/screen' + Number(match[1]) + '.png')
}
for (const app of ['kotlin', 'kotlin/foldable', 'swift', 'swift/ipad', 'swift/iphone-duo']) {
  const target = 'public/media/' + app
  await mkdir(target, { recursive: true })
  for (let id = 1; id <= 47; id++) {
    const name = 'screen' + id + '.png'
    await copyFile('../docs/' + app + '/' + name, target + '/' + name)
  }
}
