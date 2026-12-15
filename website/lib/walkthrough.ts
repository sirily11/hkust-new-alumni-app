import type { Project } from "@motionswift/wasm"
import { media, type AndroidTheme, type Device } from "./comparison.ts"
import type { Story } from "./stories.ts"

// Each group takes one step. Some actions visit several screens or return to a parent.
const routes: Record<string, number[][]> = {
  maintenance: [[1], [35, 60], [6]],
  "sign-in": [[6, 5], [4], [33]],
  home: [[6], [7, 6], [19, 6, 18]],
  events: [[6, 8, 9], [10, 11], [36], [65], [12]],
  library: [[6, 14], [15], [14]],
  jobs: [[6, 16], [16], [17, 16]],
  notifications: [[6, 20], [9]],
  settings: [[6, 21, 22], [21, 23], [21, 24, 25]],
  logout: [[21, 33], [21, 3]],
  ecard: [[6, 26], [41], [26]],
  savings: [[6, 27, 28], [42], [43, 47]],
  webviews: [[6, 37], [6, 39, 6, 38]],
  photo: [[1, 34], [46], [6]],
  "sports-access": [[6, 30, 45], [32, 15], [30]],
}

export const fps = 30
export const stepFrames = 3 * fps
const widths = { phone: 450, foldable: 801, iphone: 460, "iphone-duo": 687, ipad: 689,
  "ipad-landscape": 1451, "iphone-duo-unfolded": 1422, "foldable-folded": 450 }

export function walkthrough(story: Story, device: Exclude<Device, "original">, theme?: AndroidTheme): Project {
  const width = widths[device], height = 1000
  const steps = routes[story.slug] ?? story.screens.map(id => [id])
  return {
    version: 1, id: story.slug + "-" + device, name: story.title[0], width, height, fps,
    revision: 1, playhead: 0, assets: [],
    scenes: steps.flatMap((screens, step) => screens.map((screen, i) => {
      const id = step + "-" + i
      // Round boundaries so the final screen still ends exactly on the step boundary.
      const interval = stepFrames / screens.length
      const duration = Math.round((i + 1) * interval) - Math.round(i * interval)
      const overlay = [7, 29, 43, 45, 47, 59].includes(screen)
      // Open sheets vertically and keep Home stationary between sheet pages.
      const transition = [2, 48, 56, 60, 62, 64, 65].includes(screen) ? "slide-up"
        : overlay || story.slug === "maintenance" || [57, 58, 66, 67].includes(screen) || story.slug === "onboarding" || screen === 3 ? "crossfade" : "slide-left"
      const repeat = !i && steps[step - 1]?.at(-1) === screen
      return {
        id, name: "Screen " + screen, composition: "Blank", duration, background: "#ffffff",
        transition: repeat ? undefined : { type: transition, duration: 12 },
        layers: [{
          id, name: "Screen " + screen, kind: "image", src: media(device, "screen" + screen + ".webp", theme),
          from: 0, duration, x: 0, y: 0, width, height, fit: "contain", expressions: {},
        }],
      }
    })),
  }
}
