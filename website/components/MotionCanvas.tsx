"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import type { Project, Renderer } from "@motionswift/wasm"

type Props = {
  project: (frame: number) => Project
  poster: string
  label: string
  playing: boolean
  audio?: RefObject<HTMLAudioElement | null>
  resolveAsset?: (id: string) => Promise<Blob>
  onFailure: () => void
}

// The film follows the audio clock, including seeks. Silent previews only count time in view.
export function MotionCanvas({ project, poster, label, playing, audio, resolveAsset, onFailure }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const frame = useRef(0)

  useEffect(() => {
    const canvas = ref.current!
    const media = audio?.current
    const controller = new AbortController()
    const { signal } = controller
    let renderer: Renderer | undefined
    let visible = false, drawing = false, request = 0, previous = 0, last = -1, revision = 0

    function schedule() {
      if (visible && !signal.aborted && !request && !drawing && !document.hidden) {
        request = requestAnimationFrame(draw)
      }
    }

    async function draw(now: number) {
      request = 0
      drawing = true
      if (media) frame.current = media.currentTime * 30
      else if (playing && previous) frame.current += (now - previous) * .03
      previous = now
      const current = Math.floor(frame.current)
      try {
        if (current !== last) {
          const next = project(current)
          next.revision = ++revision
          if (!renderer) {
            const { loadProject } = await import("@motionswift/wasm")
            if (signal.aborted) return
            renderer = await loadProject(next, { signal, resolveAsset })
          } else renderer.applyRevision(next)
          if (await renderer.renderFrame(canvas, 0) && !signal.aborted) {
            if (last < 0) setReady(true)
            last = current
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          console.error(error)
          setReady(false)
          onFailure()
          controller.abort()
        }
      } finally {
        drawing = false
      }
      if (media ? !media.paused || Math.floor(media.currentTime * 30) !== last : playing) schedule()
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      previous = 0
      schedule()
    })
    observer.observe(canvas)
    document.addEventListener("visibilitychange", () => { previous = 0; schedule() }, { signal })
    for (const event of ["play", "seeked", "pause", "ended"]) media?.addEventListener(event, schedule, { signal })
    return () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(request)
    }
  }, [project, playing, audio, resolveAsset, onFailure])
  return <canvas ref={ref} role="img" aria-label={label} data-ready={ready}
    style={{ backgroundImage: ready ? undefined : 'url("' + poster + '")' }} />
}
