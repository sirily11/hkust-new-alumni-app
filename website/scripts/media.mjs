import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { androidThemes, defaultAndroidTheme } from '../lib/comparison.ts'
import { copyAssets } from '@motionswift/wasm/assets'

await copyAssets('public')

// Only the original uses recordings. Prefer the frequent-keyframe versions for scroll seeking.
const recordings = '../docs/recordings'
const scrub = new Set(await readdir(recordings + '/scrub').catch(() => []))
await mkdir('public/media', { recursive: true })
for (const name of ['user-stories', 'openapi']) {
  await copyFile('../docs/case-study/' + name + '.webp', 'public/media/' + name + '.webp')
}
for (const file of await readdir(recordings)) {
  const match = file.match(/^route-(\d+)-.*\.mp4$/)
  if (!match) continue
  const target = 'public/media/story' + Number(match[1])
  const clip = match[1] === '01' ? '/scrub/onboarding.mp4' : (scrub.has(file) ? '/scrub/' : '/') + file
  await copyFile(recordings + clip, target + '.mp4')
  await copyFile(recordings + '/posters/' + file.replace(/\.mp4$/, '.webp'), target + '.webp')
}

// Stop at Event details, before the registration and payment steps in route 6.
await copyFile(recordings + '/scrub/ask-alumni.mp4', 'public/media/story23.mp4')
await copyFile('../docs/screenshots/06-home.webp', 'public/media/story23.webp')

// MotionSwift uses the same numbered screenshots as the gallery.
for (const file of await readdir('../docs/screenshots')) {
  const match = file.match(/^(\d+)-.*\.webp$/)
  if (match) await copyFile('../docs/screenshots/' + file, 'public/media/screen' + Number(match[1]) + '.webp')
}
for (const app of ['kotlin', 'kotlin/foldable', 'swift', 'swift/ipad', 'swift/iphone-duo']) {
  const target = 'public/media/' + app
  await mkdir(target, { recursive: true })
  if (app.startsWith('kotlin')) {
    for (const theme of androidThemes) {
      if (theme === defaultAndroidTheme) continue
      await mkdir(target + '/' + theme, { recursive: true })
      for (let id = 1; id <= 67; id++) {
        const name = theme + '/screen' + id + '.webp'
        await copyFile('../docs/' + app + '/' + name, target + '/' + name)
      }
    }
  }
  const wallet = { kotlin: 'android', 'kotlin/foldable': 'fold-android', swift: 'iphone',
    'swift/ipad': 'ipad-iphone', 'swift/iphone-duo': 'duo-iphone' }[app]
  for (const [index, suffix] of ['', '-confirm', '-saved', '-management'].entries()) {
    await copyFile('../docs/previews/wallet/' + wallet + suffix + '.webp', target + '/screen' + (51 + index) + '.webp')
  }
  const ask = { kotlin: 'android-', 'kotlin/foldable': 'fold-', swift: '', 'swift/ipad': 'ipad-', 'swift/iphone-duo': 'duo-' }[app]
  for (const [id, state] of Object.entries({ 55: 'home', 56: 'start', 57: 'voice', 58: 'chat', 66: 'bus', 67: 'booking' })) {
    await copyFile(`../docs/previews/ask-alumni/${ask}${state}.webp`, `${target}/screen${id}.webp`)
  }
  for (const id of [59, 60, 61, 62, 63, 64, 65]) {
    await copyFile(`../docs/${app}/screen${id}.webp`, `${target}/screen${id}.webp`)
  }
  for (let id = 1; id <= 50; id++) {
    const name = 'screen' + id + '.webp'
    await copyFile('../docs/' + app + '/' + name, target + '/' + name)
  }
}

// The two additional display layouts use numbered files for every state.
for (const layout of ['iphone-duo-unfolded', 'ipad-landscape']) {
  const target = 'public/media/swift/' + layout
  await mkdir(target, { recursive: true })
  for (let id = 1; id <= 67; id++) {
    const name = 'screen' + id + '.webp'
    await copyFile('../docs/swift/' + layout + '/' + name, target + '/' + name)
  }
}
