"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Check, CircleCheck, ExternalLink, X } from "lucide-react"
import { models, media, previews, type Mode } from "@/lib/comparison"
import { translate, type Lang } from "@/lib/locale"
import { screenTitles, type Story } from "@/lib/stories"
import { appName, useDevice } from "./Comparison"

export function StoryFeedback({ lang, story, mode, onClose }: {
  lang: Lang, story: Story, mode: Mode, onClose: () => void
}) {
  const t = translate(lang)
  const { selected } = useDevice()
  const dialog = useRef<HTMLDialogElement>(null)
  const options = [
    { mode: "compare", selected }, { mode: "original", selected },
    ...models.android.map(android => ({ mode: "android" as const, selected: { ...selected, android } })),
    ...models.ios.map(ios => ({ mode: "ios" as const, selected: { ...selected, ios } })),
    { mode: "iphones", selected }, { mode: "android-pair", selected },
  ] as const
  const [platform, setPlatform] = useState(() => options.findIndex(o =>
    o.mode === mode && o.selected.android === selected.android && o.selected.ios === selected.ios))
  const [screens, setScreens] = useState([story.cover])
  const [feedback, setFeedback] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [issue, setIssue] = useState<{ number: number, url: string } | null>(null)
  const selection = options[platform]
  const columns = previews(selection.mode, selection.selected)

  useEffect(() => {
    const modal = dialog.current!
    if (!modal.open) modal.showModal()
    const strip = modal.querySelector<HTMLElement>(".feedback-strip")!
    const first = strip.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (first) {
      strip.scrollLeft += first.getBoundingClientRect().left - strip.getBoundingClientRect().left
        - (strip.clientWidth - first.offsetWidth) / 2
    }
  }, [platform])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending || !feedback.trim() || !screens.length) return
    dialog.current!.scrollTop = 0
    setSending(true)
    setError("")
    try {
      const response = await fetch("/api/story-feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId: story.id, ...selection, screens, feedback: feedback.trim(), lang }),
      })
      if (response.status === 503) {
        setError(t("GitHub feedback is not configured yet.", "尚未設定 GitHub 意見回饋功能。"))
      } else if (response.status === 429) {
        setError(t("Too many submissions. Please wait a minute.", "提交次數過多，請稍等一分鐘。"))
      } else if (!response.ok) {
        throw new Error()
      } else {
        setIssue(await response.json())
      }
    } catch {
      setError(t("Couldn’t confirm submission. Check GitHub before trying again.", "未能確認提交結果，請先查看 GitHub 再重試。"))
    } finally {
      setSending(false)
    }
  }

  return <dialog ref={dialog} className="feedback" aria-labelledby="feedback-title" onClose={onClose}
    onCancel={event => { if (sending) event.preventDefault() }}>
    <div className="feedback-heading">
      <div>
        <span className="eyebrow">US-{String(story.id).padStart(2, "0")} · {t("Story feedback", "故事意見")}</span>
        <h2 id="feedback-title">{t(...story.title)}</h2>
      </div>
      <button aria-label={t("Close", "關閉")} disabled={sending} onClick={() => dialog.current?.close()}><X size={20} /></button>
    </div>
    {issue ? <div className="feedback-success" role="status">
      <CircleCheck size={36} />
      <strong>{t("GitHub issue created", "已建立 GitHub 議題")}</strong>
      <a className="btn primary" href={issue.url} target="_blank" rel="noopener noreferrer">
        {t("View issue", "查看議題")} #{issue.number}<ExternalLink size={16} />
      </a>
    </div> : <form onSubmit={submit} inert={sending || !!error}>
      <label>{t("Platform", "平台")}
        <select value={platform} onChange={event => setPlatform(Number(event.target.value))}>
          {options.map(({ mode, selected }, i) => <option key={i} value={i}>
            {appName(lang, mode, mode === "android" || mode === "ios" ? selected[mode] : undefined)}
          </option>)}
        </select>
      </label>
      <div role="group" aria-labelledby="feedback-screens">
        <div className="feedback-label" id="feedback-screens">{t("Screenshots", "畫面截圖")}
          <span>{t(screens.length + " selected", "已選取 " + screens.length + " 個")}</span>
        </div>
        <div className="feedback-strip">
          {story.screens.map(id => {
            const selected = screens.includes(id)
            return <button key={id} type="button" aria-pressed={selected}
              onClick={() => setScreens(selected ? screens.filter(n => n !== id) : [...screens, id])}>
              <span>{columns.map(({ app, device }) =>
                <img key={app + device} src={media(device, "screen" + id + ".png")} alt={appName(lang, app, device)} />
              )}</span>
              {t(...screenTitles[id - 1])}
              {selected && <Check size={18} strokeWidth={3} />}
            </button>
          })}
        </div>
      </div>
      <label>{t("Feedback", "意見")}
        <textarea required maxLength={3000} rows={4} value={feedback} onChange={event => setFeedback(event.target.value)}
          placeholder={t("What would you change on these screens?", "你希望這些畫面有甚麼改動？")} />
      </label>
      <small>{t("Your feedback and selected screenshots will be public on GitHub.", "你的意見和所選截圖將會在 GitHub 公開。")}</small>
      <div className="feedback-actions">
        <button type="button" className="btn" onClick={() => dialog.current?.close()}>{t("Cancel", "取消")}</button>
        <button className="btn primary" disabled={!feedback.trim() || !screens.length}>{t("Create GitHub issue", "建立 GitHub 議題")}</button>
      </div>
    </form>}
    {(sending || error) && <div className="feedback-status" role={sending ? "status" : "alert"}>
      <strong>{sending ? t("Creating GitHub issue…", "正在建立 GitHub 議題…") : error}</strong>
      {error && <button className="btn" onClick={() => setError("")}>{t("Back to feedback", "返回意見表格")}</button>}
    </div>}
  </dialog>
}
