"use client"

import { useCallback, useEffect, useState } from "react"
import { Pause, Play } from "lucide-react"
import { translate, type Lang } from "@/lib/locale"
import { MotionCanvas } from "./MotionCanvas"
import type { Layer, Project } from "@motionswift/wasm"

const recording = "/media/story13.mp4"

async function resolveAsset(id: string) {
  const response = await fetch(id)
  if (!response.ok) throw new Error("Cannot load " + id)
  return response.blob()
}

// Follow a single flow in the original and both native prototypes.
function comparison(frame: number, original: string): Project {
  // Match the 8.2 second eCard recording.
  const screens = [6, 26, 41]
  const interval = 82
  const index = Math.floor(frame / interval) % screens.length
  const phase = frame % interval
  const shift = (1 - Math.cos(Math.PI * Math.max(0, phase - (interval - 25)) / 25)) / 2
  const layers: Layer[] = []
  function add(name: string, x: number, y: number, props: Partial<Layer>) {
    layers.push({ id: name, name, kind: "shape", from: 0, duration: 1, expressions: {}, x, y, ...props })
  }
  add("Backdrop", 0, 0, {
    width: 960, height: 520, gradient: { angle: 120, colors: ["#eff4fd", "#d1def7", "#e9eefb"] },
  })
  const columns = [original, "Android", "iOS"]
  for (const [side, platform] of columns.entries()) {
    const directory = ["", "kotlin/", "swift/"][side]
    const x = 224 + side * 256
    const y = 34 + Math.sin(frame / 28 + side) * 3
    for (let i = 5; i > 0; i--) {
      add(platform + " shadow " + i, x - 95 - i * 2, y + 10 - i, {
        width: 190 + i * 4, height: 412 + i * 2, color: "#152945", opacity: .03, radius: 31 + i * 2,
      })
    }
    add(platform, x - 95, y, { width: 190, height: 412, color: "#10192a", radius: 31 })
    if (side === 0) {
      // Each revision renders at local frame zero. Offset the clip to the preview clock.
      add(platform + " recording", x - 89, y + 6, {
        kind: "video", assetId: recording, from: -frame, duration: frame + 1, loop: true,
        width: 178, height: 400, radius: 25, fit: "contain",
      })
    } else {
      for (const offset of shift ? [0, 1] : [0]) {
        const screen = screens[(index + offset) % screens.length]
        add(platform + " screen " + offset, x - 89, y + 6, {
          kind: "image", src: "/media/" + directory + "screen" + screen + ".webp",
          width: 178, height: 400, radius: 25, fit: "cover", opacity: offset ? shift : 1,
        })
      }
    }
    add(platform + " label", x, 466, {
      kind: "text", text: platform, font: "600 28px sans-serif", align: "center", color: "#253954",
    })
  }
  return {
    version: 1, id: "native", name: "Native apps", width: 960, height: 520, fps: 30, revision: frame,
    playhead: 0, assets: [{ id: recording, name: "Alumni eCard", type: "video/mp4" }], scenes: [{ id: "compare", name: "Compare", composition: "Blank", background: "#fff", duration: 1, layers }],
  }
}

export function StoryMotion({ lang }: { lang: Lang }) {
  const t = translate(lang)
  const original = t("Original", "原版")
  const project = useCallback((frame: number) => comparison(frame, original), [original])
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setPlaying(!query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  const failPreview = useCallback(() => setFailed(true), [])
  return <div className="story-motion">
    {!failed && <MotionCanvas project={project} playing={playing} resolveAsset={resolveAsset} poster="/media/swift/screen6.webp"
      label={t("Compare the original with iOS and Android", "對照原版、iOS 和 Android 的操作步驟", "对照原版、iOS 和 Android 的操作步骤")} onFailure={failPreview} />}
    {failed ? <div className="still-pair">{["", "kotlin/", "swift/"].map((app, i) =>
      <img key={app} src={"/media/" + app + "screen6.webp"} alt={[original, "Android", "iOS"][i]} />)}</div>
    : <button onClick={() => setPlaying(!playing)} aria-label={playing ? t("Pause preview", "暫停預覽", "暂停预览") : t("Play preview", "播放預覽", "播放预览")}>
      {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
    </button>}
  </div>
}
