"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { useDevice } from "./Comparison"
import { media, type Device } from "@/lib/comparison"
import type { Story } from "@/lib/stories"
import { fps, stepFrames, walkthrough } from "@/lib/walkthrough"

// All devices in a row sample one playhead, including while switching models.
export function useWalkthrough(story: Story, autoplay = false) {
  const end = story.steps.length * stepFrames - 1
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(autoplay)
  const [video, setVideo] = useState<HTMLVideoElement | null>(null)
  const currentFrame = useEffectEvent(() => frame)

  useEffect(() => {
    if (!video) return
    // Avoid fetching every clip and poster on the long comparison page.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      video.poster = media("original", "story" + (story.originalId ?? story.id) + ".webp")
      video.src = media("original", "story" + (story.originalId ?? story.id) + ".mp4")
      observer.disconnect()
    }, { rootMargin: "180px 0px" })
    observer.observe(video)
    return () => observer.disconnect()
  }, [story, video])

  // Scrub a paused recording, including after a lazy load or device change.
  useEffect(() => {
    if (!video || playing) return
    const sync = () => {
      if (video.duration && (frame || video.currentTime)) video.currentTime = Math.min(video.duration - .01, video.duration * frame / end)
    }
    sync()
    video.addEventListener("loadedmetadata", sync)
    return () => video.removeEventListener("loadedmetadata", sync)
  }, [video, playing, frame, end])

  // Use the recording as the clock at its natural speed. Native-only views
  // start their animation clock at the same position when switching modes.
  useEffect(() => {
    if (!playing) return
    const start = currentFrame()
    let request = 0
    const controller = new AbortController()
    const { signal } = controller
    const origin = performance.now()
    function tick(now: number) {
      const next = video
        ? Math.floor(video.currentTime / video.duration * end)
        : start + Math.floor(Math.max(0, now - origin) * fps / 1000)
      setFrame(Math.min(end, next))
      if (next >= end || video?.ended) setPlaying(false)
      else request = requestAnimationFrame(tick)
    }
    if (video) {
      const play = () => {
        video.currentTime = video.duration * start / end
        video.play().then(() => {
          if (!signal.aborted) request = requestAnimationFrame(tick)
        }).catch(() => { if (!signal.aborted) setPlaying(false) })
      }
      if (video.readyState >= 1) play()
      else video.addEventListener("loadedmetadata", play, { signal })
      video.addEventListener("error", () => setPlaying(false), { signal })
    } else request = requestAnimationFrame(tick)
    return () => {
      controller.abort()
      cancelAnimationFrame(request)
      video?.pause()
    }
  }, [playing, end, video])

  function toggle(restart = false) {
    if (!playing && (restart || frame === end)) setFrame(0)
    setPlaying(!playing)
  }
  function seek(value: number) {
    setPlaying(false)
    setFrame(value)
  }
  return { frame, end, playing, toggle, seek, setVideo }
}

type Props = { story: Story, device: Device, label: string, frame: number }

export function Walkthrough({ story, device, label, frame, setVideo }: Props & {
  setVideo: (video: HTMLVideoElement | null) => void
}) {
  if (device !== "original") return <NativeWalkthrough story={story} device={device} label={label} frame={frame} />
  // No recording of the original web map exists. Let the native timeline drive playback.
  if (story.originalScreen) return <img src={media(device, "screen" + story.originalScreen + ".webp")}
    alt={label} aria-label={label} data-device={device} data-story={story.slug} loading="lazy" />
  return <video ref={setVideo} muted playsInline preload="auto" aria-label={label} data-device={device} data-story={story.slug} />
}

function NativeWalkthrough({ story, device, label, frame }: Props & { device: Exclude<Device, "original"> }) {
  const { selected } = useDevice()
  const theme = device === "phone" || device === "foldable" || device === "foldable-folded"
    ? selected.androidTheme ?? "system" : "system"
  const ref = useRef<HTMLCanvasElement>(null)
  const requestFrame = useRef<(frame: number) => void>(null)

  useEffect(() => {
    const canvas = ref.current!
    const project = walkthrough(story, device, theme)
    let controller: AbortController | undefined
    let target = 0
    let draw: (() => void) | undefined

    function showStill() {
      let local = target
      const scene = project.scenes.find(scene => (local -= scene.duration) < 0)!
      const src = scene.layers[0].src!
      if (canvas.dataset.ready === "false" && canvas.dataset.poster === src) return
      canvas.width = project.width
      canvas.height = project.height
      canvas.dataset.poster = src
      canvas.style.backgroundImage = 'url("' + src + '")'
      canvas.dataset.ready = "false"
    }

    async function mount(signal: AbortSignal) {
      try {
        const { loadProject, sceneAt } = await import("@motionswift/wasm")
        if (signal.aborted) return
        const renderer = await loadProject(project, { signal })
        let last = -1
        // Coalesce seeks while MotionSwift decodes an image. A held still needs only one draw.
        async function render() {
          draw = undefined
          do {
            const frame = target
            const { scene, local, start, index } = sceneAt(project, frame)
            const transition = index ? scene.transition?.duration ?? 0 : 0
            const sample = start + Math.min(local, transition)
            if (sample !== last && !await renderer.renderFrame(canvas, sample)) return
            if (signal.aborted) return
            last = sample
            canvas.dataset.poster = scene.layers[0].src!
            canvas.dataset.frame = String(frame)
            canvas.dataset.ready = "true"
            if (frame === target) break
          } while (!signal.aborted)
          draw = schedule
        }
        function schedule() { render().catch(fallback) }
        schedule()
      } catch (error) {
        fallback(error)
      }

      function fallback(error: unknown) {
        if (signal.aborted) return
        console.error(error)
        draw = showStill
        showStill()
      }
    }

    // Release WASM surfaces, decoded images and canvas memory outside the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !controller) {
        controller = new AbortController()
        showStill()
        mount(controller.signal)
      } else if (!entry.isIntersecting && controller) {
        controller.abort()
        controller = undefined
        draw = undefined
        canvas.width = 0
        canvas.height = 0
        canvas.style.backgroundImage = ""
        delete canvas.dataset.ready
        delete canvas.dataset.frame
      }
    }, { rootMargin: "180px 0px" })
    requestFrame.current = value => { target = value; draw?.() }
    observer.observe(canvas)
    return () => {
      requestFrame.current = null
      observer.disconnect()
      controller?.abort()
    }
  }, [device, story, theme])

  useEffect(() => { requestFrame.current?.(frame) }, [frame, device, story, theme])
  return <canvas key={device + theme} ref={ref} role="img" aria-label={label} data-poster={media(device, "screen" + story.screens[0] + ".webp", theme)} data-device={device} data-story={story.slug} />
}
