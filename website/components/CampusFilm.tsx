"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Captions, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react"
import { languages, translate, type Lang } from "@/lib/locale"
import { scene, timings } from "@/lib/film/motion"
import { MotionCanvas } from "./MotionCanvas"

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0")
}

export function CampusFilm({ lang }: { lang: Lang }) {
  const t = translate(lang)
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cc, setCC] = useState(true)
  const [caption, setCaption] = useState("")
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [failed, setFailed] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const [captionError, setCaptionError] = useState(false)
  const src = "/film/" + lang
  const duration = length || timings[lang].at(-1)! / 30
  const label = t("Why I rebuilt the alumni app", "點解我想重寫校友 App", "我为什么重写校友应用")
  const project = useCallback((frame: number) => scene(frame, lang), [lang])
  const fallback = useCallback(() => setFailed(true), [])

  useEffect(() => {
    const player = audio.current!
    const track = player.textTracks[0]
    function update() {
      const cue = track.activeCues?.[0] as VTTCue | undefined
      setCaption(cue?.text ?? "")
    }
    track.mode = "hidden"
    track.addEventListener("cuechange", update)
    return () => {
      player.pause()
      track.removeEventListener("cuechange", update)
    }
  }, [lang])

  async function toggle() {
    const player = audio.current!
    if (!player.paused) return player.pause()
    if (player.ended || ended) player.currentTime = 0
    setAudioError(false)
    try { await player.play() } catch { setAudioError(true) }
  }

  const ended = time >= duration - .05 && !playing
  const playLabel = playing ? t("Pause", "暫停", "暂停") : ended ? t("Replay", "重播") : t("Play", "播放")
  const Icon = playing ? Pause : ended ? RotateCcw : Play
  return <figure className="campus-film" aria-label={label}>
    <audio ref={audio} src={src + ".m4a"} preload="metadata"
      onLoadedMetadata={event => setLength(event.currentTarget.duration)}
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onError={() => setAudioError(true)} muted={muted}>
      <track kind="captions" src={src + ".vtt"} srcLang={lang === "zh-HK" ? "yue-HK" : lang}
        label={languages[lang]} default onError={() => setCaptionError(true)} />
    </audio>
    <div className="film-picture">
      {!failed ? <MotionCanvas project={project} poster={src + ".jpg"} label={label} playing={false}
        audio={audio} onFailure={fallback} /> : <img src={src + ".jpg"} alt={label} />}
      <button className="film-toggle" aria-label={playLabel + " · " + label} onClick={toggle}>
        {!playing && <span><Icon size={23} fill={ended ? "none" : "currentColor"} /></span>}
      </button>
      {cc && caption && <div className="film-caption"><span>{caption}</span></div>}
      {(audioError || (captionError && cc)) && <div role="alert" className="film-caption">
        <span>{audioError ? t("Audio unavailable", "音訊未能載入", "音频未能加载") : t("Captions unavailable", "字幕未能載入", "字幕未能加载")}</span>
      </div>}
    </div>
    <div className="film-controls">
      <button onClick={toggle} aria-label={playLabel}><Icon size={17} /></button>
      <span>{clock(time)} / {clock(duration)}</span>
      <input type="range" aria-label={t("Seek", "播放進度", "播放进度")} min="0" max={duration} step=".05" value={time}
        aria-valuetext={clock(time)} onChange={event => {
          audio.current!.currentTime = event.target.valueAsNumber
          setTime(event.target.valueAsNumber)
        }} />
      <button onClick={() => setCC(!cc)} aria-label={t("Captions", "字幕")} aria-pressed={cc}><Captions size={21} /></button>
      <button onClick={() => setMuted(!muted)} aria-label={muted ? t("Unmute", "取消靜音", "取消静音") : t("Mute", "靜音", "静音")}>
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </div>
  </figure>
}
