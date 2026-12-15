import { execFileSync } from 'node:child_process'
import { mkdir, readdir } from 'node:fs/promises'

// Re-encode walkthroughs for scroll scrubbing: a keyframe every second keeps
// seeks cheap, and 540px wide is enough for the sticky phone frame.
// Requires ffmpeg. Run with `bun run encode`; outputs are picked up by media.mjs.
const source = '../docs/recordings'
const target = source + '/scrub'
await mkdir(target, { recursive: true })
for (const file of await readdir(source)) {
  if (!/^route-\d+-.*\.mp4$/.test(file)) continue
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', source + '/' + file, '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-tune', 'animation',
    '-g', '10', '-keyint_min', '10', '-sc_threshold', '0',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-vf', 'scale=540:-2',
    target + '/' + file,
  ], { stdio: 'inherit' })
  console.log('encoded', file)
}
