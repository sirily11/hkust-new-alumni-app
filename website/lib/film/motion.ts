import type { Layer, Project } from "@motionswift/wasm"
import type { Lang } from "../locale"

// Scene boundaries in frames, measured from each voice take at 30 fps.
export const timings = {
  en: [0, 115, 252, 348, 438, 562, 647, 784, 851, 981, 1086, 1170, 1270, 1378],
  "zh-HK": [0, 138, 229, 304, 398, 533, 605, 730, 812, 915, 1024, 1128, 1198, 1332],
  "zh-CN": [0, 93, 182, 226, 325, 429, 505, 655, 721, 827, 926, 1021, 1104, 1251],
}

export function scene(frame: number, lang: Lang): Project {
  const times = timings[lang]
  frame = Math.min(frame, times.at(-1)! - 1)
  const layers: Layer[] = [],
    navy = "#102e52",
    sky = "#cde9f6",
    blue = "#215ee7",
    jade = "#00868b",
    gold = "#ffbc55",
    paper = "#fff6de"
  const en = lang === "en",
    hk = lang === "zh-HK"
  const i = times.findIndex((t) => t > frame) - 1,
    t = (frame - times[i]) / 30,
    f = frame / 30,
    p = (frame - times[i]) / (times[i + 1] - times[i])
  const sin = Math.sin,
    ease = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 4
  const put = (kind: Layer["kind"], x: number, y: number, props: Partial<Layer>) =>
    layers.push({
      name: kind,
      id: String(layers.length),
      kind,
      x,
      y,
      from: 0,
      duration: 1,
      expressions: {},
      ...props,
    })
  const r = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    radius = 0,
    props?: Partial<Layer>,
  ) => put("shape", x, y, { width, height, color, radius, ...props })
  const poly = (color: string, points: [number, number][], props?: Partial<Layer>) =>
    put("shape", 0, 0, { points, color, ...props })
  const disk = (x: number, y: number, d: number, c: string) => r(x - d / 2, y - d / 2, d, d, c, d / 2)
  const text = (
    text: string,
    x: number,
    y: number,
    fontSize: number,
    color: string,
    align: Layer["align"] = "left",
    maxWidth = 910,
  ) =>
    put("text", x, y, {
      text,
      fontSize,
      font: "bold " + fontSize + 'px Arial, "PingFang HK", sans-serif',
      color,
      align,
      maxWidth,
    })
  function phone(src: string, cx: number, cy: number, h: number, ratio = 0.46) {
    const w = h * ratio,
      x = cx - w / 2,
      y = cy - h / 2
    r(x - 9, y - 9, w + 18, h + 18, navy, 38)
    put("image", x, y, { src: "/media/" + src + ".webp", width: w, height: h, radius: 30, fit: "fill" })
  }
  function sea() {
    r(0, 0, 1280, 720, sky, 0, { gradient: { angle: 90, colors: [sky, "#ffe6ad"] } })
    disk(962, 202 - 55 * sin(f / 10), 181, gold)
    for (let k = 0; k < 3; k++) {
      const x = ((k * 455 + f * 16) % 1600) - 185,
        y = 100 + k * 40
      r(x, y, 170, 18, "#fffdf5", 9)
      r(x + 48, y - 12, 66, 24, "#fffdf5", 12)
    }
    for (let j = 0; j < 2; j++) {
      const points: [number, number][] = Array.from({ length: 38 }, (_, k) => [
        k * 40 - 50,
        348 + j * 46 + sin(k * 0.36 + j * 3) * 44 + sin(k * 0.87) * 17 + sin(k * 2.4) * 5,
      ])
      poly(["#83bbcd", "#3788a4"][j], [...points, [1400, 460], [-50, 460]])
    }
    r(0, 440, 1280, 320, "#148caa")
    for (let j = 0; j < 38; j++)
      r(
        (j * 223 + sin(f * 1.6 + j) * 23) % 1310,
        ((j * 47) % 207) + 445,
        20 + (j % 6) * 12,
        3,
        j % 3 ? "#54b9ca" : "#a6e2dd",
        2,
      )
    const x = (827 + 19 * f) % 1280
    poly(paper, [
      [x, 484],
      [x + 35, 430],
      [x + 35, 484],
    ])
    poly(gold, [
      [x + 40, 484],
      [x + 40, 443],
      [x + 62, 484],
    ])
    poly(navy, [
      [x - 5, 489],
      [x + 70, 489],
      [x + 57, 500],
      [x + 6, 500],
    ])
  }
  function campus() {
    sea()
    r(0, 568, 1280, 160, paper)
    for (let j = 0; j < 5; j++) r(0, 598 + j * 29, 1280, 6, "#e1b88a")
    for (const side of [0, 1])
      for (let k = 0; k < 5; k++) {
        const h = 112 + k * 41,
          x = side ? 1050 + k * 62 : 158 - k * 62,
          y = 568 - h
        r(x, y, 73, h, "#efbb86")
        r(x + 8, y + 15, 45, h - 15, "#236583", 19)
        r(x + 8, y + 39, 45, h - 39, "#236583")
        r(x - 4, y - 14, 84, 14, "#fff9de")
        r(x - 4, y - 29, 84, 12, paper)
      }
    // Sweeping red sundial on the plaza
    const arc = (radius: number, offset: number): [number, number][] =>
      Array.from({ length: 55 }, (_, j) => {
        let a = -2.9 + j * 0.083
        return [840 + radius * Math.cos(a) + offset, 425 + radius * sin(a) * 0.9 - 65 * Math.cos(a)]
      })
    for (let d = 12; d >= 0; d -= 12)
      poly(d ? "#a53721" : "#ed502e", [...arc(141, d), ...arc(116, d).reverse()])
    poly("#b83727", [
      [821, 582],
      [847, 582],
      [943, 231],
    ])
    poly("#ff6143", [
      [788, 582],
      [826, 582],
      [943, 231],
    ])
    r(726, 580, 186, 15, navy, 6)
  }
  function desk() {
    sea()
    r(0, 505, 1280, 215, "#da8457")
    for (let x of [50, 602, 1200]) r(x, 0, 26, 515, navy)
    r(0, 490, 1280, 24, navy)
    for (let j = 0; j < 3; j++) {
      let x = 192 + 34 * j,
        y = 552 - 58 * j + 210 * (1 - ease(t * 2 - 0.16 * j)),
        c = [navy, gold, blue][j]
      r(x, y, 464, 58, c, 10)
      r(x + 70, y + 8, 394, 42, paper, 4)
      r(x + 70, y + 20, 394, 3, "#e9c697")
    }
    let y = 290 + 110 * (1 - ease(t * 1.6))
    poly(paper, [
      [785, y],
      [1005, y],
      [974, y + 292],
      [817, y + 292],
    ])
    r(768, y - 10, 252, 29, navy, 10)
    r(781, y - 30, 226, 30, navy, 13)
    poly(jade, [
      [794, y + 90],
      [996, y + 90],
      [982, y + 210],
      [807, y + 210],
    ])
    disk(895, y + 150, 70, paper)
    disk(895, y + 150, 45, jade)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 12; k++) disk(848 + j * 48 + sin(f * 4 + k * 0.35) * 8, y - 50 - k * 9, 8, paper)
  }
  function grid(c: string, b: string) {
    r(0, 0, 1280, 720, c)
    for (let k = 0; k < 21; k++) {
      r(k * 64, 0, 1, 720, b)
      r(0, k * 64, 1280, 1, b)
    }
  }
  if (i === 0) {
    campus()
    const y = (en ? 68 : 120) + 16 * (1 - ease(t * 1.5))
    text("HKUST   /   ALUMNI RETHINK", 151, y, 26, navy)
    text(en ? "Back to" : hk ? "返科大" : "回科大", 145, y + 36, en ? 87 : 114, navy)
    if (en) text("HKUST", 145, y + 125, 102, navy)
  } else if (i === 1) desk()
  else if (i <= 4) {
    grid(navy, "#1c4469")
    const offset = (1 - ease(t * 1.7)) * 165
    if (i === 2) {
      phone("screen6", 640, 370 + offset, 590 + p * 80)
    }
    if (i === 3) {
      for (let k = -2; k <= 2; k++)
        phone(
          "screen" + [3, 8, 6, 16, 21][k + 2],
          640 + k * (300 - offset),
          382 + Math.abs(k) * 34 - 58 * p,
          550,
        )
    }
    if (i === 4) {
      phone("screen6", 640, 360 + 160 * p, 610 + 450 * ease(p))
      for (let k of [-1, 1]) r(640 + k * (250 - 72 * sin(p * 3)), 65, 6, 590, gold, 3)
    }
  } else if (i === 5) {
    grid("#d2edf8", "#b5d7e8")
    phone("swift/iphone-duo/screen6", 640, 355, 550, 0.46 + 0.88 * ease(p * 1.6))
    r(638, 87, 4, 534, navy, 2, { opacity: 0.15 })
  } else if (i === 6) {
    grid(navy, "#1d4769")
    r(248, 119, 784, 458, "#092340", 28)
    for (let k = 0; k < 3; k++) disk(293 + k * 28, 158, 14, [gold, "#f26e52", "#62e1bb"][k])
    for (let j = 0; j < 7; j++) {
      let x = 306 + (j % 3) * 37,
        y = 212 + 43 * j
      for (let k = 0; k < 3; k++)
        r(
          x + 170 * k,
          y,
          (85 + ((j * 7 + k * 47) % 75)) * ease((t - 0.19 * j - 0.08 * k) * 3),
          17,
          [gold, sky, "#69e0ca"][(j + k) % 3],
          8,
        )
    }
    text("AI", 869, 385 + 20 * sin(t * 2), 80, paper)
  } else if (i === 7) {
    grid(navy, "#1d4769")
    phone("screen6", 640, 313, 454)
    text("React Native", 640, 574, 45, paper, "center")
  } else if (i === 8) {
    r(0, 0, 640, 720, sky)
    r(640, 0, 640, 720, "#c5eadb")
    for (let j = 0; j < 2; j++) {
      const x = 320 + 640 * j + (j ? -1 : 1) * 305 * (1 - ease(t * 1.35))
      phone((j ? "kotlin" : "swift") + "/screen6", x, 300 - 12 * sin(t * 2 + j), 468)
      text(j ? "Jetpack Compose" : "SwiftUI", x, 565, 43, navy, "center")
    }
  } else if (i === 9) {
    campus()
    phone("swift/screen6", 510, 365 + 655 * (1 - ease(t * 1.5)), 552)
  } else if (i === 10) {
    grid(blue, "#326cef")
    phone("swift/screen26", 640, 360, 530 + 52 * ease(p))
    for (let k of [-1, 1])
      for (let j = 0; j < 3; j++)
        r(637 + k * (205 + j * 56 + 18 * sin(t * 3)), 290 + j * 18, 10, 140 - j * 36, paper, 5)
  } else {
    // Pull back from the bay to reveal the empty chair by the library window.
    sea()
    const pull = ease((frame - times[11]) / (times[12] - times[11] + 40))
    for (const x of [40, 420, 840, 1200]) {
      r(640 + (x - 640) * (1.7 - pull * .7), 0, 24, 550, navy)
    }
    const sill = 720 - 210 * pull
    r(0, sill, 1280, 220, "#da8457")
    r(0, sill - 26, 1280, 28, navy)
    for (let j = 0; j < 3; j++) {
      r(140 + 16 * j, sill + 20 - 34 * j, 265, 34, [navy, gold, blue][j], 7)
      r(182 + 16 * j, sill + 25 - 34 * j, 222, 24, paper, 3)
    }
    const seat = 760 - 343 * pull
    r(481, seat, 375, 360, navy, 64)
    r(498, seat + 16, 341, 290, "#245673", 51)
    r(605, seat + 52, 124, 24, navy, 12)
    if (i === 12) {
      const y = sill - 103 - 130 * (1 - ease(t * 1.5))
      r(953, y, 116, 152, paper, 13)
      r(942, y - 6, 138, 19, navy, 7)
      r(953, y + 41, 116, 63, jade)
      disk(1011, y + 72, 31, paper)
      for (let j = 0; j < 3; j++) for (let k = 0; k < 10; k++)
        disk(988 + j * 22 + sin(f * 3 + k * .4) * 4, y - 21 - k * 6, 5, paper)
    }
  }

  if (i > 0 && i !== 12 && t < 0.32) r(0, 0, 1280 * (1 - ease(t / 0.32)), 720, gold)

  return {
    version: 1,
    id: "alumni",
    revision: frame,
    name: "Alumni",
    fps: 30,
    width: 1280,
    height: 720,
    assets: [],
    playhead: 0,
    scenes: [{ id: "bay", name: "Bay", background: sky, duration: 1, composition: "Blank", layers }],
  }
}
