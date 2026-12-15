"use client"

import { useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Images, Play, X, ZoomIn } from "lucide-react"
import { labels, translate, type Lang } from "@/lib/locale"
import { screenTitles } from "@/lib/stories"

export function Player({ id, title, play = false }: { id: number, title: string, play?: boolean }) {
  return <video key={id} controls muted playsInline autoPlay={play} preload="none" aria-label={title}
    poster={'/media/story' + id + '.png'} src={'/media/story' + id + '.mp4'} />
}

type Item = { id: number, title: string }

function Viewer({ lang, items, video = false, thumbnails = false, start = 0 }: {
  lang: Lang, items: Item[], video?: boolean, thumbnails?: boolean, start?: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState<number | null>(null)
  const l = labels(lang)
  const current = items[index ?? start]
  function open(i: number) {
    setIndex(i)
    dialog.current?.showModal()
  }
  function move(delta: number) {
    setIndex(i => ((i ?? start) + delta + items.length) % items.length)
  }

  return <>
    {thumbnails ? <div className="thumbnails strip">
      {items.map(({ id, title }, i) => <button key={id} onClick={() => open(i)}>
        <img src={'/media/screen' + id + '.png'} alt="" loading="lazy" />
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
      <div className="viewer">
        <div className="viewer-nav">
          <button aria-label={l.previous} onClick={() => move(-1)}><ChevronLeft /></button>
          <select aria-label={video ? l.stories : l.screenshots} value={index ?? start} onChange={event => setIndex(Number(event.target.value))}>
            {items.map(({ title, id }, i) => <option key={id} value={i}>{i + 1}. {title}</option>)}
          </select>
          <button aria-label={l.next} onClick={() => move(1)}><ChevronRight /></button>
          <button aria-label={l.close} onClick={() => dialog.current?.close()}><X /></button>
        </div>
        {index !== null && (video ? <Player id={current.id} title={current.title} play /> :
          <img src={'/media/screen' + current.id + '.png'} alt={current.title} />)}
        <small>{l.note}</small>
      </div>
    </dialog>
  </>
}

export function Gallery({ lang, screens }: { lang: Lang, screens?: number[] }) {
  const t = translate(lang)
  const ids = screens ?? screenTitles.map((_, i) => i + 1)
  return <Viewer lang={lang} items={ids.map(id => ({ id, title: t(...screenTitles[id - 1]) }))} thumbnails={!!screens} start={screens ? 0 : ids.indexOf(6)} />
}

export function Demo({ lang, items }: { lang: Lang, items: Item[] }) {
  return <Viewer lang={lang} items={items} video start={items.findIndex(item => item.id === 5)} />
}
