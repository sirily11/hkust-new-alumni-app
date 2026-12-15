"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Check, CircleCheck, ExternalLink, X } from "lucide-react"
import { models, media, previews, type Mode, type Selection } from "@/lib/comparison"
import { translate, type Lang } from "@/lib/locale"
import { screenTitles, type Story } from "@/lib/stories"
import { appName, useDevice } from "./Comparison"
import { feedbackIssue, repository } from "@/lib/feedback-issue"

const authPath = "/api/story-feedback/auth"
type Account = { configured: boolean, login: string | null, site: string | null }
type Draft = { selected: Selection, platform: number, screens: number[], feedback: string }

export function StoryFeedback({ lang, story, mode, onClose }: {
  lang: Lang, story: Story, mode: Mode, onClose: () => void
}) {
  const t = translate(lang)
  const { selected: current } = useDevice()
  const draftKey = "feedback:" + lang + ":" + story.slug
  const [draft] = useState<Draft | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || "null")
    } catch {
      return null
    }
  })
  const selected = draft?.selected ?? current
  const [account, setAccount] = useState<Account | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const options = [
    { mode: "compare", selected }, { mode: "original", selected },
    ...models.android.map(android => ({ mode: "android" as const, selected: { ...selected, android } })),
    ...models.ios.map(ios => ({ mode: "ios" as const, selected: { ...selected, ios } })),
    { mode: "iphones", selected }, { mode: "android-pair", selected },
  ] as const
  const [platform, setPlatform] = useState(() => draft?.platform ?? options.findIndex(o =>
    o.mode === mode && o.selected.android === selected.android && o.selected.ios === selected.ios))
  const [screens, setScreens] = useState(draft?.screens ?? [story.cover])
  const [feedback, setFeedback] = useState(draft?.feedback ?? "")
  const [status, setStatus] = useState("")
  const sending = !!status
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

  useEffect(() => {
    const url = new URL(location.href)
    const result = url.searchParams.get("feedback")
    if (result) {
      url.searchParams.delete("feedback")
      history.replaceState(history.state, "", url)
      if (result !== "ready") setError(t("GitHub sign-in didn’t finish. Your draft is here.", "未完成 GitHub 登入，草稿已保留。", "未完成 GitHub 登录，草稿已保留。"))
    }
    if (draft) sessionStorage.removeItem(draftKey)
    const controller = new AbortController()
    fetch(authPath, { signal: controller.signal, cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(setAccount)
      .catch(() => {
        if (!controller.signal.aborted) setAccount({ configured: false, login: null, site: null })
      })
    // A browser Back navigation can restore the pending sign-in overlay from cache.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setStatus("")
        sessionStorage.removeItem(draftKey)
      }
    }
    window.addEventListener("pageshow", restore)
    return () => {
      controller.abort()
      window.removeEventListener("pageshow", restore)
    }
  }, [draft, draftKey, lang])

  async function signOut() {
    if (!account) return
    dialog.current!.scrollTop = 0
    setStatus(t("Signing out…", "正在登出…", "正在退出…"))
    try {
      const response = await fetch(authPath, { method: "DELETE" })
      if (!response.ok) throw new Error()
      setAccount({ ...account, login: null })
    } catch {
      setError(t("Couldn’t sign out. Please try again.", "無法登出，請重試。", "无法退出，请重试。"))
    } finally {
      setStatus("")
    }
  }

  const manual = account && !account.configured
    ? feedbackIssue(account.site, story, lang, selection.mode, selection.selected, screens, feedback) : null
  const newIssue = "https://github.com/" + repository + "/issues/new?"
  const draftUrl = manual && newIssue + new URLSearchParams(manual)
  const copyFirst = draftUrl && draftUrl.length > 7000

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!account || sending || !feedback.trim() || !screens.length) return
    dialog.current!.scrollTop = 0
    if (manual && draftUrl) {
      if (copyFirst) {
        try {
          await navigator.clipboard.writeText(manual.body)
          sessionStorage.setItem(draftKey, JSON.stringify({ selected, platform, screens, feedback }))
          location.assign(newIssue + new URLSearchParams({ title: manual.title }))
        } catch {
          setError(t("Allow clipboard access to copy this long draft.", "請允許剪貼簿權限以複製長草稿。", "请允许剪贴板权限以复制长草稿。"))
        }
      } else {
        window.open(draftUrl, "_blank", "noopener,noreferrer")
      }
      return
    }
    if (!account.login) {
      setStatus(t("Connecting to GitHub…", "正在連接 GitHub…", "正在连接 GitHub…"))
      try {
        const response = await fetch(authPath, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, storyId: story.id }),
        })
        if (!response.ok) throw new Error()
        const { url } = await response.json()
        sessionStorage.setItem(draftKey, JSON.stringify({ selected, platform, screens, feedback }))
        location.assign(url)
      } catch {
        setError(t("Couldn’t start GitHub sign-in. Please try again.", "無法啟動 GitHub 登入，請重試。", "无法启动 GitHub 登录，请重试。"))
        setStatus("")
      }
      return
    }
    setStatus(t("Creating GitHub issue…", "正在建立 GitHub 議題…", "正在建立 GitHub 议题…"))
    setError("")
    try {
      const response = await fetch("/api/story-feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId: story.id, login: account.login, ...selection, screens, feedback: feedback.trim(), lang }),
      })
      if (response.status === 401) {
        setAccount({ ...account, login: null })
        setError(t("Please sign in again to confirm your account.", "請重新登入以確認帳戶。", "请重新登录以确认账户。"))
      } else if (response.status === 403) {
        setError(t("GitHub denied access. Check the app’s Issues permission or try another account.", "GitHub 拒絕存取。請檢查應用程式的議題權限或改用其他帳戶。", "GitHub 拒绝访问。请检查应用的议题权限或改用其他账户。"))
      } else if (response.status === 429) {
        setError(t("Too many submissions. Please wait a minute.", "提交次數過多，請稍等一分鐘。", "提交次数过多，请稍等一分钟。"))
      } else if (!response.ok) {
        throw new Error()
      } else {
        setIssue(await response.json())
      }
    } catch {
      setError(t("Couldn’t confirm submission. Check GitHub before trying again.", "未能確認提交結果，請先查看 GitHub 再重試。", "未能确认提交结果，请先查看 GitHub 再重试。"))
    } finally {
      setStatus("")
    }
  }

  return <dialog ref={dialog} className="feedback" aria-labelledby="feedback-title" onClose={onClose}
    onCancel={event => { if (sending) event.preventDefault() }}>
    <div className="feedback-heading">
      <div>
        <span className="eyebrow">{t("Comparison", "比較", "对比")} {String(story.id).padStart(2, "0")} · {t("Feedback", "意見", "意见")}</span>
        <h2 id="feedback-title">{t(...story.title)}</h2>
      </div>
      <button aria-label={t("Close", "關閉", "关闭")} disabled={sending} onClick={() => dialog.current?.close()}><X size={20} /></button>
    </div>
    {issue ? <div className="feedback-success" role="status">
      <CircleCheck size={36} />
      <strong>{t("GitHub issue created", "已建立 GitHub 議題", "已建立 GitHub 议题")}</strong>
      <a className="btn primary" href={issue.url} target="_blank" rel="noopener noreferrer">
        {t("View issue", "查看議題", "查看议题")} #{issue.number}<ExternalLink size={16} />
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
        <div className="feedback-label" id="feedback-screens">{t("Screenshots", "畫面截圖", "屏幕截图")}
          <span>{t(screens.length + " selected", "已選取 " + screens.length + " 個", "已选择 " + screens.length + " 个")}</span>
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
      <label>{t("Feedback", "意見", "意见")}
        <textarea required maxLength={3000} rows={4} value={feedback} onChange={event => setFeedback(event.target.value)}
          placeholder={t("What would you change on these screens?", "你希望這些畫面有甚麼改動？", "你希望这些画面有什么改动？")} />
      </label>
      <div className="feedback-account">
        {account?.login && <div>
          <strong>@{account.login}</strong>
          <button type="button" onClick={signOut}>{t("Sign out", "登出", "退出登录")}</button>
        </div>}
        <small>{copyFirst
          ? t("Paste the copied draft into GitHub to review and publish it publicly.", "請在 GitHub 貼上草稿，確認後公開發佈。", "请在 GitHub 粘贴草稿，确认后公开发布。")
          : manual
          ? t("Review your draft on GitHub before posting it publicly.", "前往 GitHub 確認草稿後再公開發佈。", "前往 GitHub 确认草稿后再公开发布。")
          : account?.login
          ? t("Your feedback and screenshot details will be public on GitHub.", "你的意見和截圖資料將會在 GitHub 公開。", "你的意见和截图信息将会在 GitHub 公开。")
          : t("Sign in to review your draft before posting it publicly on GitHub.", "登入後可確認草稿，再公開發佈到 GitHub。", "登录后可确认草稿，再公开发布到 GitHub。")}</small>
      </div>
      <div className="feedback-actions">
        <button type="button" className="btn" onClick={() => dialog.current?.close()}>{t("Cancel", "取消")}</button>
        <button className="btn primary" disabled={!account || !feedback.trim() || !screens.length}>
          {copyFirst ? t("Copy and open GitHub", "複製並開啟 GitHub", "复制并打开 GitHub")
            : manual ? t("Review on GitHub", "在 GitHub 確認", "在 GitHub 确认")
            : account?.login ? t("Create GitHub issue", "建立 GitHub 議題", "建立 GitHub 议题")
            : t("Sign in with GitHub", "使用 GitHub 登入", "使用 GitHub 登录")}
          {!account?.login && <ExternalLink size={15} />}
        </button>
      </div>
    </form>}
    {(sending || error) && <div className="feedback-status" role={sending ? "status" : "alert"}>
      <strong>{status || error}</strong>
      {error && <button className="btn" onClick={() => setError("")}>{t("Back to feedback", "返回意見表格", "返回意见表格")}</button>}
    </div>}
  </dialog>
}
