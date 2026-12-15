"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ChevronDown, MessageSquarePlus, Play, X, ZoomIn } from "lucide-react"
import { translate, type Lang } from "@/lib/locale"
import { stories, type Story } from "@/lib/stories"
import { AppCaption, ModePicker, useDevice, appName, media, previews, isPair, type Mode } from "./Comparison"
import { StoryFeedback } from "./StoryFeedback"
import { Gallery } from "./Media"

const pad = (n: number) => String(n).padStart(2, "0")
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (n: number) => n < .5 ? 2 * n * n : 1 - (-2 * n + 2) ** 2 / 2

/** Layout box of an element, ignoring any transform applied to it. */
function layoutBox(el: HTMLElement) {
  const parent = el.parentElement!
  const box = parent.getBoundingClientRect()
  return {
    left: box.left + el.offsetLeft - parent.offsetLeft,
    top: box.top + el.offsetTop - parent.offsetTop,
    width: el.offsetWidth,
  }
}

/**
 * Magic move: glide the story's heading and goal into the compact title above
 * the step as the stage pins, then hand over to the compact copy.
 */
function magicMove(section: HTMLElement, stage: HTMLElement, top: number) {
  const t = ease(clamp(1 - (stage.getBoundingClientRect().top - top) / 260))
  const fade = clamp((t - .88) / .12)
  const sources = section.querySelectorAll<HTMLElement>(".story-head .fly")
  const targets = section.querySelectorAll<HTMLElement>(".stage-title > *")
  sources.forEach((source, i) => {
    const target = targets[i]
    const from = layoutBox(source)
    const to = target.getBoundingClientRect()
    const scale = 1 + (parseFloat(getComputedStyle(target).fontSize) / parseFloat(getComputedStyle(source).fontSize) - 1) * t
    const x = (to.left + to.width / 2 - from.left - from.width / 2) * t
    const y = (to.top - from.top) * t
    source.style.transform = t ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${scale.toFixed(4)})` : ""
    source.style.opacity = String(1 - fade)
    target.style.opacity = String(fade)
  })
}

/**
 * All user stories on one page, laid out like a step-by-step tutorial:
 * the story title and current step sit above its pinned recording, and
 * scrolling scrubs the recording. Clicking the recording opens the frame on screen as a still image.
 */
export function StoryScroll({ lang }: { lang: Lang }) {
  const t = translate(lang)
  const { selected } = useDevice()
  const root = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>("compare")
  const [feedback, setFeedback] = useState<Story | null>(null)
  const [active, setActive] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const [frame, setFrame] = useState<{ src: string, title: string, step: string } | null>(null)

  // Changing devices resizes every preceding story. Keep the pinned step in place.
  const pinned = useRef<{ body: HTMLElement, top: number } | null>(null)
  useLayoutEffect(() => {
    const anchor = pinned.current
    if (!anchor) return
    const delta = anchor.body.getBoundingClientRect().top - anchor.top
    if (Math.abs(delta) > 1) scrollBy({ top: delta, behavior: "instant" })
  }, [mode, selected])

  useEffect(() => {
    const sections = Array.from(root.current!.querySelectorAll<HTMLElement>(".story"))
    const links = Array.from(root.current!.querySelectorAll<HTMLElement>(".story-nav a"))
    const near = new Set<number>()
    const shown = new Map<HTMLVideoElement, number>()
    const playing = new Map<HTMLVideoElement, number>()
    let frame = 0
    let current = -1

    // Load recordings shortly before they scroll into view.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const i = sections.indexOf(entry.target as HTMLElement)
        if (entry.isIntersecting) {
          near.add(i)
          entry.target.querySelectorAll(".stage video").forEach(node => {
            const video = node as HTMLVideoElement
            if (video.getAttribute("src")) return
            video.preload = "auto"
            video.src = video.dataset.src!
          })
        } else near.delete(i)
      }
      schedule()
    }, { rootMargin: "120% 0px" })
    sections.forEach(section => observer.observe(section))

    function schedule() {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    function tick() {
      frame = 0
      let again = false
      const anchor = innerHeight * .5
      let focus = current
      pinned.current = null
      sections.forEach((section, i) => {
        const rect = section.getBoundingClientRect()
        if (rect.top < anchor && rect.bottom > anchor) focus = i
        if (!near.has(i)) return

        // Reserve the last step's worth of scroll for the completed frame.
        const body = section.querySelector<HTMLElement>(".story-body")!
        const stage = section.querySelector<HTMLElement>(".stage")!
        const steps = section.querySelectorAll(".step")
        const box = body.getBoundingClientRect()
        const top = parseFloat(getComputedStyle(stage).top) || 0
        if (box.top <= top && box.bottom >= top + stage.offsetHeight) pinned.current = { body, top: box.top }
        const stepDistance = (box.height - stage.offsetHeight) / (steps.length + 1)
        const progress = clamp((top - box.top) / Math.max(1, stepDistance * steps.length))
        section.style.setProperty("--p", progress.toFixed(4))
        if (links[i]) links[i].style.setProperty("--p", progress.toFixed(4))
        magicMove(section, stage, top)

        const step = Math.min(steps.length - 1, Math.floor(progress * steps.length))
        steps.forEach((el, j) => el.classList.toggle("on", j === step))

        section.querySelectorAll<HTMLVideoElement>(".stage video").forEach(video => {
          if (playing.has(video)) {
            if (Math.abs(scrollY - playing.get(video)!) < 120) return
            video.pause()
          }
          if (!video.duration || video.readyState < 1) return
          const target = progress * (video.duration - .05)
          const previous = shown.get(video) ?? target
          const time = Math.abs(target - previous) < .02 ? target : previous + (target - previous) * .3
          shown.set(video, time)
          if (time !== target) again = true
          if (!video.seeking && Math.abs(video.currentTime - time) > .04) video.currentTime = time
        })
      })
      links.forEach((link, i) => { if (!near.has(i)) link.style.setProperty("--p", i < focus ? "1" : "0") })
      if (focus !== current) {
        current = focus
        setActive(Math.max(0, focus))
      }
      if (again) schedule()
    }

    function onPlay(event: Event) {
      const video = event.target as HTMLVideoElement
      if (video.tagName === "VIDEO" && !video.paused) playing.set(video, scrollY)
    }
    function onStop(event: Event) {
      const video = event.target as HTMLVideoElement
      if (video.tagName !== "VIDEO") return
      playing.delete(video)
      shown.set(video, video.currentTime)
      schedule()
    }
    const node = root.current!
    node.addEventListener("play", onPlay, true)
    node.addEventListener("pause", onStop, true)
    node.addEventListener("ended", onStop, true)
    node.addEventListener("loadedmetadata", schedule, true)
    node.addEventListener("seeked", schedule, true)
    addEventListener("scroll", schedule, { passive: true })
    addEventListener("resize", schedule)
    schedule()
    return () => {
      observer.disconnect()
      node.removeEventListener("seeked", schedule, true)
      playing.forEach((_, video) => video.pause())
      cancelAnimationFrame(frame)
      node.removeEventListener("play", onPlay, true)
      node.removeEventListener("pause", onStop, true)
      node.removeEventListener("ended", onStop, true)
      node.removeEventListener("loadedmetadata", schedule, true)
      removeEventListener("scroll", schedule)
      removeEventListener("resize", schedule)
    }
  }, [mode, selected])

  function jump(slug: string) {
    document.getElementById(slug)?.scrollIntoView({ behavior: "smooth" })
    history.replaceState(null, "", "#" + slug)
  }

  function replay(event: React.MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest(".stage")!.querySelectorAll("video").forEach(video => {
      if (!video.getAttribute("src")) video.src = video.dataset.src!
      video.currentTime = 0
      video.play().catch(() => {})
    })
  }

  // Capture the visible frame so the reader can inspect it at full size.
  function inspect(event: React.MouseEvent<HTMLButtonElement>) {
    const section = event.currentTarget.closest(".story")!
    const video = event.currentTarget.parentElement!.querySelector("video")!
    section.querySelectorAll(".stage video").forEach(node => (node as HTMLVideoElement).pause())
    let src = video.poster
    if (video.readyState >= 2 && video.videoWidth) {
      const canvas = document.createElement("canvas")
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext("2d")!.drawImage(video, 0, 0)
      src = canvas.toDataURL("image/jpeg", .92)
    }
    const step = section.querySelector(".step.on")
    setFrame({
      src,
      title: video.getAttribute("aria-label")!,
      step: (step?.querySelector(".step-n")?.textContent ?? "") + " · " + (step?.querySelector("p")?.textContent ?? ""),
    })
    dialog.current!.showModal()
  }

  const story = stories[active]
  return <div className="story-layout" ref={root}>
    <nav className="story-nav" aria-label={t("User stories", "用戶故事")}>
      <span className="section-label">{t("Contents", "目錄")}</span>
      <ol>
        {stories.map((s, i) => <li key={s.id}>
          <a href={"#" + s.slug} aria-current={i === active ? "true" : undefined}
            onClick={event => { event.preventDefault(); jump(s.slug) }}>
            <span>{pad(s.id)}</span>{t(...s.title)}
          </a>
        </li>)}
      </ol>
    </nav>

    <div className="chapter-bar">
      <label>
        <span className="count">{pad(story.id)} / {stories.length}</span>
        <strong>{t(...story.title)}</strong>
        <ChevronDown size={18} />
        <select aria-label={t("Jump to a story", "跳至故事")} value={story.slug} onChange={event => jump(event.target.value)}>
          {stories.map(s => <option key={s.id} value={s.slug}>{pad(s.id)}. {t(...s.title)}</option>)}
        </select>
      </label>
      <i style={{ width: ((active + 1) / stories.length * 100) + "%" }} />
    </div>

    <div className="story-feed">
      {stories.map(s => <section key={s.id} id={s.slug} className="story" aria-labelledby={s.slug + "-title"}>
        <header className="story-head">
          <div className="story-tools">
            <span className="eyebrow">US-{pad(s.id)}</span>
            <button aria-haspopup="dialog" onClick={() => setFeedback(s)}>
              <MessageSquarePlus size={15} />{t("Feedback", "提供意見")}
            </button>
          </div>
          <h2 id={s.slug + "-title"}><span className="fly">{t(...s.title)}</span></h2>
          <p className="goal"><span className="fly">{t(...s.goal)}</span></p>
        </header>
        <div className="story-body" style={{ "--n": s.steps.length } as React.CSSProperties}>
          <div className="stage">
            <div className="stage-title" aria-hidden><strong>{t(...s.title)}</strong><span>{t(...s.goal)}</span></div>
            <ol className="steps">
              {s.steps.map((step, i) => <li key={step[0]} className={i ? "step" : "step on"}>
                <span className="step-n">{t("Step", "步驟")} {i + 1} / {s.steps.length}</span>
                <p>{t(...step)}</p>
              </li>)}
            </ol>
            <ModePicker lang={lang} mode={mode} change={setMode} />
            <div className="media-row" data-mode={mode} data-device={selected.ios} data-android={selected.android}>
              {previews(mode, selected).map(({ app, device }) => <figure key={isPair(mode) ? device : app}>
                <AppCaption lang={lang} app={app} fixedDevice={isPair(mode) ? device : undefined}
                  compare={setMode} />
                <div className="device" data-app={app} data-device={device}>
                  <button className="zoom" aria-label={t("View this screen", "查看此畫面") + " · " + appName(lang, app, device)} onClick={inspect}><ZoomIn size={18} /></button>
                  <video key={device} muted playsInline preload="none" aria-label={t(...s.title) + " · " + appName(lang, app, device)}
                    poster={media(device, app === "original" ? "story" + s.id + ".png" : "screen" + s.screens[0] + ".png")}
                    data-src={media(device, "story" + s.id + ".mp4")} />
                </div>
              </figure>)}
            </div>
            <div className="stage-actions">
              <button className="play-story" onClick={replay}><Play size={13} fill="currentColor" />
                {mode === "compare" || isPair(mode) ? t("Play together", "同步播放") : t("Play recording", "播放示範")}
              </button>
              <button aria-haspopup="dialog" onClick={() => setFeedback(s)}>
                <MessageSquarePlus size={15} />{t("Feedback", "提供意見")}
              </button>
            </div>
            <div className="scrub" aria-hidden><i /></div>
          </div>
        </div>
        <div className="story-screens">
          <span className="section-label">{t("Screens in this story", "相關畫面")}</span>
          <Gallery lang={lang} screens={s.screens} mode={mode} />
        </div>
      </section>)}
    </div>

    {feedback && <StoryFeedback lang={lang} story={feedback} mode={mode} onClose={() => setFeedback(null)} />}
    <dialog ref={dialog} aria-label={frame?.title} onClose={() => setFrame(null)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current!.close() }}>
      <div className="viewer frame">
        <div className="viewer-nav">
          <div className="frame-title"><strong>{frame?.title}</strong><span>{frame?.step}</span></div>
          <button aria-label={t("Close", "關閉")} onClick={() => dialog.current!.close()}><X /></button>
        </div>
        {frame && <img src={frame.src} alt={frame.title + " — " + frame.step} />}
      </div>
    </dialog>
  </div>
}
