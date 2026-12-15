"use client"

import { useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Images, Pause, Play, X, ZoomIn } from "lucide-react"
import { labels, translate, type Lang } from "@/lib/locale"
import { AppCaption, ModePicker, useDevice, appName, media, previews, isPair, type Mode } from "./Comparison"
import { Walkthrough, useWalkthrough } from "./Walkthrough"
import { screenTitles, stories } from "@/lib/stories"

function DemoPlayer({ lang, item, mode }: { lang: Lang, item: Item, mode: Mode }) {
  const { selected } = useDevice()
  const t = translate(lang)
  const story = stories[item.id - 1]
  const { frame, end, playing, toggle, seek, setVideo } = useWalkthrough(story, true)
  const still = story.originalScreen && mode === "original"
  return <>
    <div className="media-row">
      {previews(mode, selected).map(({ app, model, device }) => <figure key={model} data-display={device}>
        <AppCaption lang={lang} app={app} fixedDevice={isPair(mode) ? model : undefined} />
        <Walkthrough story={story} device={device} frame={frame} setVideo={setVideo} label={item.title + " · " + appName(lang, app, device)} />
      </figure>)}
    </div>
    {!still && <div className="demo-controls">
      <button onClick={() => toggle()} aria-label={playing ? t("Pause", "暫停", "暂停") : t("Play", "播放")}>
        {playing ? <Pause size={17} /> : <Play size={17} />}
      </button>
      <input type="range" aria-label={t("Playback position", "播放進度", "播放进度")} min={0} max={end}
        value={frame} onChange={event => seek(event.target.valueAsNumber)} />
    </div>}
  </>
}

type Item = { id: number, title: string }

function Viewer({ lang, items, demo = false, thumbnails = false, start = 0, mode = "original" }: {
  lang: Lang, items: Item[], demo?: boolean, thumbnails?: boolean, start?: number, mode?: Mode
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
          <img data-display={device} key={isPair(mode) ? device : app} src={media(device, "screen" + id + ".webp", selected.androidTheme)} alt={appName(lang, app, device)} loading="lazy" />)}</span>
        <span>{title}<ZoomIn size={16} /></span>
      </button>)}
    </div> : <button className={demo ? "btn primary" : "btn"} onClick={() => open(start)}>
      {demo ? <><Play size={16} fill="currentColor" />{l.walkthrough}</> : <><Images size={18} />{l.screenshots}</>}
    </button>}
    <dialog ref={dialog} aria-label={demo ? l.walkthrough : l.screenshots}
      onClose={() => setIndex(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}
      onKeyDown={event => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
        if (event.key === "ArrowLeft") move(-1)
        if (event.key === "ArrowRight") move(1)
      }}>
      <div className="viewer" data-mode={view} data-device={selected.ios} data-android={selected.android}>
        <div className="viewer-nav">
          <button aria-label={l.previous} onClick={() => move(-1)}><ChevronLeft /></button>
          <select aria-label={demo ? l.stories : l.screenshots} value={index ?? start} onChange={event => setIndex(Number(event.target.value))}>
            {items.map(({ title, id }, i) => <option key={id} value={i}>{i + 1}. {title}</option>)}
          </select>
          <button aria-label={l.next} onClick={() => move(1)}><ChevronRight /></button>
          <button aria-label={l.close} onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <ModePicker lang={lang} mode={view} change={setView} />
        {index !== null && (demo ? <DemoPlayer key={current.id} lang={lang} item={current} mode={view} /> :
          <div className="media-row">
            {previews(view, selected).map(({ app, model, device }) => <figure key={model} data-display={device}>
              <AppCaption lang={lang} app={app} fixedDevice={isPair(view) ? model : undefined} />
              <img src={media(device, "screen" + current.id + ".webp", selected.androidTheme)} alt={current.title + " · " + appName(lang, app, device)} />
            </figure>)}
          </div>)}
        <small>{l.note}</small>
      </div>
    </dialog>
  </>
}

export function Gallery({ lang, screens, mode }: { lang: Lang, screens?: number[], mode?: Mode }) {
  const t = translate(lang)
  // The early tour slides were added after the original 47 numbered captures.
  const ids = screens ?? [1, 2, 48, 49, 50, ...screenTitles.slice(2, 47).map((_, i) => i + 3)]
  return <Viewer lang={lang} mode={mode} items={ids.map(id => ({ id, title: t(...screenTitles[id - 1]) }))} thumbnails={!!screens} start={screens ? 0 : ids.indexOf(6)} />
}

export function Demo({ lang, items }: { lang: Lang, items: Item[] }) {
  return <Viewer lang={lang} items={items} demo start={items.findIndex(item => item.id === 5)} />
}
