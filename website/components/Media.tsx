"use client"

import { useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Images, Play, X, ZoomIn } from "lucide-react"
import { labels, translate, type Lang } from "@/lib/locale"
import { AppCaption, ModePicker, useDevice, appName, media, previews, isPair, type Mode } from "./Comparison"
import { screenTitles, stories } from "@/lib/stories"

function Screens({ lang, item, mode, video }: { lang: Lang, item: Item, mode: Mode, video: boolean }) {
  const { selected } = useDevice()
  // The first video supplies playback controls for the group.
  const group = useRef<HTMLDivElement>(null)
  function sync() {
    if (!group.current) return
    const [leader, ...others] = Array.from(group.current.querySelectorAll("video"))
    for (const other of others) {
      if (Math.abs(leader.currentTime - other.currentTime) > .12) other.currentTime = leader.currentTime
      other.playbackRate = leader.playbackRate
      if (leader.paused) other.pause()
      else if (other.paused) other.play().catch(() => {})
    }
  }
  return <div ref={group} className="media-row">
    {previews(mode, selected).map(({ app, device }, i) => <figure key={isPair(mode) ? device : app}>
      <AppCaption lang={lang} app={app} fixedDevice={isPair(mode) ? device : undefined} />
      {video ? <video controls={!i} muted playsInline autoPlay aria-label={item.title + " · " + appName(lang, app, device)}
        onTimeUpdate={i ? undefined : sync} onSeeked={i ? undefined : sync} onPlay={i ? undefined : sync}
        onPause={i ? undefined : sync} onLoadedMetadata={i ? sync : undefined}
        poster={media(device, app === "original" ? "story" + item.id + ".png" : "screen" + stories[item.id - 1].screens[0] + ".png")}
        src={media(device, "story" + item.id + ".mp4")} /> :
        <img src={media(device, "screen" + item.id + ".png")} alt={item.title + " · " + appName(lang, app, device)} />}
    </figure>)}
  </div>
}

type Item = { id: number, title: string }

function Viewer({ lang, items, video = false, thumbnails = false, start = 0, mode = "original" }: {
  lang: Lang, items: Item[], video?: boolean, thumbnails?: boolean, start?: number, mode?: Mode
}) {
  const { selected } = useDevice()
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState<number | null>(null)
  const [view, setView] = useState<Mode>(mode)
  const l = labels(lang)
  const current = items[index ?? start]
  function open(i: number) {
    setView(mode)
    setIndex(i)
    dialog.current?.showModal()
  }
  function move(delta: number) {
    setIndex(i => ((i ?? start) + delta + items.length) % items.length)
  }

  return <>
    {thumbnails ? <div className="thumbnails strip" data-mode={mode} data-device={selected.ios} data-android={selected.android}>
      {items.map(({ id, title }, i) => <button key={id} onClick={() => open(i)}>
        <span className="thumb-images">{previews(mode, selected).map(({ app, device }) =>
          <img key={isPair(mode) ? device : app} src={media(device, "screen" + id + ".png")} alt={appName(lang, app, device)} loading="lazy" />)}</span>
        <span>{title}<ZoomIn size={16} /></span>
      </button>)}
    </div> : <button className={video ? "btn primary" : "btn"} onClick={() => open(start)}>
      {video ? <><Play size={16} fill="currentColor" />{l.walkthrough}</> : <><Images size={18} />{l.screenshots}</>}
    </button>}
    <dialog ref={dialog} aria-label={video ? l.walkthrough : l.screenshots}
      onClose={() => setIndex(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}
      onKeyDown={event => {
        if (event.target instanceof HTMLVideoElement || event.target instanceof HTMLSelectElement) return
        if (event.key === "ArrowLeft") move(-1)
        if (event.key === "ArrowRight") move(1)
      }}>
      <div className="viewer" data-mode={view} data-device={selected.ios} data-android={selected.android}>
        <div className="viewer-nav">
          <button aria-label={l.previous} onClick={() => move(-1)}><ChevronLeft /></button>
          <select aria-label={video ? l.stories : l.screenshots} value={index ?? start} onChange={event => setIndex(Number(event.target.value))}>
            {items.map(({ title, id }, i) => <option key={id} value={i}>{i + 1}. {title}</option>)}
          </select>
          <button aria-label={l.next} onClick={() => move(1)}><ChevronRight /></button>
          <button aria-label={l.close} onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <ModePicker lang={lang} mode={view} change={setView} />
        {index !== null && <Screens key={view + current.id} lang={lang} item={current} mode={view} video={video} />}
        <small>{l.note}</small>
      </div>
    </dialog>
  </>
}

export function Gallery({ lang, screens, mode }: { lang: Lang, screens?: number[], mode?: Mode }) {
  const t = translate(lang)
  const ids = screens ?? screenTitles.map((_, i) => i + 1)
  return <Viewer lang={lang} mode={mode} items={ids.map(id => ({ id, title: t(...screenTitles[id - 1]) }))} thumbnails={!!screens} start={screens ? 0 : ids.indexOf(6)} />
}

export function Demo({ lang, items }: { lang: Lang, items: Item[] }) {
  return <Viewer lang={lang} items={items} video start={items.findIndex(item => item.id === 5)} />
}
