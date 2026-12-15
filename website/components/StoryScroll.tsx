"use client"

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react"
import { ChevronDown, CircleDot, Mail, MessageSquarePlus, SquareTerminal, ShoppingCart, Pause, Play, X, ZoomIn } from "lucide-react"
import { labels, translate, type Lang } from "@/lib/locale"
import { stories, type Story } from "@/lib/stories"
import { AppCaption, ModePicker, ToolbarDropdown, useDevice, appName, previews, isPair, type Mode } from "./Comparison"
import type { Destination } from "./StoryFeedback"
import { useFeedbackCart } from "./FeedbackCart"
import { Walkthrough, useWalkthrough } from "./Walkthrough"
import { stepFrames } from "@/lib/walkthrough"
import { WalletEntry } from "./WalletEntry"
import { Gallery } from "./Media"

const pad = (n: number) => String(n).padStart(2, "0")
const clamp = (n: number) => Math.min(1, Math.max(0, n))

// The introduction keeps its natural height. Move a single visible title block
// from that anchor to the sticky stage, including when scrolling backwards.
function magicMove(section: HTMLElement, stage: HTMLElement, top: number) {
  const distance = stage.getBoundingClientRect().top - top
  if (distance <= 0 || distance >= 300) {
    section.toggleAttribute("data-pinned", distance <= 0)
    stage.style.removeProperty("--expand")
    stage.style.removeProperty("--offset")
    return
  }
  const title = stage.querySelector<HTMLElement>(".stage-title strong")!
  // Narrow screens show the title in the chapter bar. Anchor the goal instead.
  const anchor = getComputedStyle(title).position === "absolute" ? ".goal" : "h2"
  const start = section.querySelector<HTMLElement>(".story-head " + anchor)!.getBoundingClientRect().top
  const expand = distance / 300
  stage.style.setProperty("--offset", (start - top - distance) * expand + "px")
  stage.style.setProperty("--expand", String(expand))
  section.setAttribute("data-pinned", "")
}

type Player = { scrub(progress: number): void }

export function StoryScroll({ lang }: { lang: Lang }) {
  const t = translate(lang)
  const { selected } = useDevice()
  const players = useRef<(Player | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>("compare")
  const feedback = useFeedbackCart(lang, mode)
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
    let frame = 0
    let current = -1

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const i = sections.indexOf(entry.target as HTMLElement)
        if (entry.isIntersecting) near.add(i)
        else near.delete(i)
      }
      schedule()
    }, { rootMargin: "120% 0px" })
    sections.forEach(section => observer.observe(section))

    function schedule() {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    function tick() {
      frame = 0
      const anchor = innerHeight * .5
      let focus = current
      pinned.current = null
      sections.forEach((section, i) => {
        const rect = section.getBoundingClientRect()
        if (rect.top < anchor && rect.bottom > anchor) focus = i
        // A direct jump can reach the destination before the observer reports it.
        if (i !== focus && !near.has(i)) return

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

        players.current[i]?.scrub(progress)
      })
      links.forEach((link, i) => { if (i !== focus && !near.has(i)) link.style.setProperty("--p", i < focus ? "1" : "0") })
      if (focus !== current) {
        current = focus
        setActive(Math.max(0, focus))
      }
    }

    addEventListener("scroll", schedule, { passive: true })
    addEventListener("resize", schedule)
    schedule()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      removeEventListener("scroll", schedule)
      removeEventListener("resize", schedule)
    }
  }, [mode, selected])

  function jump(slug: string) {
    const section = document.getElementById(slug)
    if (!section) return

    // Only scroll through nearby content. Crossing the whole feed would scrub
    // and load every intervening walkthrough, even on a single click.
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0
    const distance = Math.abs(section.getBoundingClientRect().top - inset - margin)
    const nearby = distance < innerHeight * .75
    section.scrollIntoView({ behavior: motion && nearby ? "smooth" : "instant", block: "start" })
    if (motion && !nearby) {
      section.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "ease-out" })
    }
    history.replaceState(null, "", "#" + slug)
  }

  // Capture the visible frame so the reader can inspect it at full size.
  function inspect(event: React.MouseEvent<HTMLButtonElement>) {
    const section = event.currentTarget.closest(".story")!
    const display = event.currentTarget.parentElement!.querySelector<HTMLVideoElement | HTMLCanvasElement | HTMLImageElement>("[data-story]")!
    let src: string
    if (display instanceof HTMLImageElement) {
      src = display.src
    } else if (display instanceof HTMLVideoElement) {
      src = display.poster
      if (display.readyState >= 2) {
        const canvas = document.createElement("canvas")
        canvas.width = display.videoWidth
        canvas.height = display.videoHeight
        canvas.getContext("2d")!.drawImage(display, 0, 0)
        src = canvas.toDataURL("image/jpeg", .94)
      }
    } else {
      src = display.dataset.ready === "true" ? display.toDataURL("image/jpeg", .94) : display.dataset.poster!
    }
    const step = section.querySelector(".step.on")
    setFrame({
      src,
      title: display.getAttribute("aria-label")!,
      step: (step?.querySelector(".step-n")?.textContent ?? "") + " · " + (step?.querySelector("p")?.textContent ?? ""),
    })
    dialog.current!.showModal()
  }

  const story = stories[active]
  return <div className="story-layout" ref={root}>
    <nav className="story-nav" aria-label={labels(lang).stories}>
      <span className="section-label">{t("Contents", "目錄", "目录")}</span>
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
        <select aria-label={t("Jump to a comparison", "跳至比較", "跳至对比")} value={story.slug} onChange={event => jump(event.target.value)}>
          {stories.map(s => <option key={s.id} value={s.slug}>{pad(s.id)}. {t(...s.title)}</option>)}
        </select>
      </label>
      {feedback.cart}
      <i style={{ width: ((active + 1) / stories.length * 100) + "%" }} />
    </div>

    <div className="story-feed">
      {stories.map((s, index) => <section key={s.id} id={s.slug} className="story" aria-labelledby={s.slug + "-title"}>
        <header className="story-head">
          <span className="eyebrow">{labels(lang).stories} {pad(s.id)}</span>
          <h2 id={s.slug + "-title"}>{t(...s.title)}</h2>
          <p className="goal">{t(...s.goal)}</p>
        </header>
        <div className="story-body" style={{ "--n": s.steps.length } as React.CSSProperties}>
          <Stage ref={player => { players.current[index] = player }} story={s} lang={lang}
            mode={mode} setMode={setMode} inspect={inspect} feedback={destination => feedback.open(s, destination)} />
        </div>
        {s.slug === "wallet" && <WalletEntry lang={lang} />}
        <div className="story-screens">
          <span className="section-label">{t("Screens in this comparison", "相關畫面", "相关画面")}</span>
          <Gallery lang={lang} screens={s.screens} mode={mode} />
        </div>
      </section>)}
    </div>

    {feedback.ui}
    <dialog ref={dialog} aria-label={frame?.title} onClose={() => setFrame(null)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current!.close() }}>
      <div className="viewer frame">
        <div className="viewer-nav">
          <div className="frame-title"><strong>{frame?.title}</strong><span>{frame?.step}</span></div>
          <button aria-label={t("Close", "關閉", "关闭")} onClick={() => dialog.current!.close()}><X /></button>
        </div>
        {frame && <img src={frame.src} alt={frame.title + " — " + frame.step} />}
      </div>
    </dialog>
  </div>
}

function Stage({ ref, story: s, lang, mode, setMode, inspect, feedback }: {
  ref: React.Ref<Player>, story: Story, lang: Lang, mode: Mode, setMode: (mode: Mode) => void,
  inspect: React.MouseEventHandler<HTMLButtonElement>, feedback: (destination: Destination | "queue") => void
}) {
  const { selected } = useDevice()
  const t = translate(lang)
  const { frame, end, playing, toggle, seek, setVideo } = useWalkthrough(s)
  const manual = useRef<number | null>(null)
  const transitStep = s.slug === "transit" ? Math.floor(frame / stepFrames) : 0
  useImperativeHandle(ref, () => ({
    scrub(progress) {
      if (manual.current !== null && Math.abs(scrollY - manual.current) < 120) return
      manual.current = null
      seek(Math.round(progress * end))
    },
  }))

  return <div className="stage" style={{ "--p": frame / end } as React.CSSProperties}>
    <div className="stage-title" aria-hidden><strong>{t(...s.title)}</strong><span>{t(...s.goal)}</span></div>
    <ol className="steps">
      {s.steps.map((step, i) => <li key={step[0]} className={i === Math.floor(frame / stepFrames) ? "step on" : "step"}>
        <span className="step-n">{t("Step", "步驟", "步骤")} {i + 1} / {s.steps.length}</span>
        <p>{t(...step)}</p>
      </li>)}
    </ol>
    <div className="stage-toolbar">
      <ModePicker lang={lang} mode={mode} change={setMode} />
      <div className="stage-actions">
        {!(s.originalScreen && mode === "original") && <button className="play-story" onClick={() => { toggle(manual.current === null); manual.current = scrollY }}>
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          {playing ? t("Pause", "暫停", "暂停") : mode === "compare" || isPair(mode) ? t("Play together", "同步播放") : t("Play demo", "播放示範", "播放示范")}
        </button>}
        <ToolbarDropdown className="story-feedback" label={t("Submit feedback", "提交意見", "提交意见")}
          triggerContent={<><MessageSquarePlus size={17} />{t("Submit feedback", "提交意見", "提交意见")}<ChevronDown size={15} /></>}>
          {close => ([
            ["github", CircleDot, t("GitHub issue", "GitHub 議題", "GitHub 议题")],
            ["email", Mail, t("Email", "電郵", "电子邮件")],
            ["flowcy", SquareTerminal, "FlowcyCode"],
            ["queue", ShoppingCart, t("Add to queue", "加入佇列", "加入队列")],
          ] as const).map(([destination, Icon, label]) =>
            <button key={destination} aria-haspopup="dialog" onClick={() => { close(); feedback(destination) }}>
              <Icon size={17} />{label}
            </button>)}
        </ToolbarDropdown>
      </div>
    </div>
    <div className="media-row" data-mode={mode} data-device={selected.ios} data-android={selected.android}>
      {previews(mode, selected).map(({ app, model, device }) => <figure key={isPair(mode) ? model : app} data-display={device}>
        <AppCaption lang={lang} app={app} fixedDevice={isPair(mode) ? model : undefined}
          compare={setMode} />
        <div className="device" data-app={app} data-device={device}>
          <button className="zoom" aria-label={t("View this screen", "查看此畫面", "查看此画面") + " · " + appName(lang, app, device)} onClick={event => { seek(frame); inspect(event) }}><ZoomIn size={18} /></button>
          {transitStep > 0 && device !== "original" && <button
            className={transitStep === 1 ? "transit-route" : "transit-back"}
            aria-label={transitStep === 1 ? t("Show 11M stops", "查看 11M 車站", "查看 11M 车站") : t("All routes", "所有路線", "所有路线")}
            onClick={() => {
              manual.current = scrollY
              seek(transitStep === 1 ? 2 * stepFrames + 14 : 1.5 * stepFrames)
            }} />}
          <Walkthrough key={device} device={device} story={s} frame={frame} setVideo={setVideo}
            label={t(...s.title) + " · " + appName(lang, app, device)} />
        </div>
      </figure>)}
    </div>
  </div>
}
