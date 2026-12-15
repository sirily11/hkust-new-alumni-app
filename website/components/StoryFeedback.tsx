"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Check, CircleCheck, ExternalLink, Pencil, ShoppingCart, Trash2, X } from "lucide-react"
import { models, media, previews, type Mode, type Selection } from "@/lib/comparison"
import { translate, type Lang } from "@/lib/locale"
import { screenTitles, stories, type Story } from "@/lib/stories"
import { appName, useDevice } from "./Comparison"
import { feedbackDraft, feedbackIssue, repository, type FeedbackItem } from "@/lib/feedback-issue"
import { openFlowcy } from "@/lib/open-flowcy"

const authPath = "/api/story-feedback/auth"
type Account = { configured: boolean, login: string | null, site: string | null }
export type Destination = "github" | "email" | "flowcy"
type Draft = { selected: Selection, platform: number, screens: number[], feedback: string }

export function StoryFeedback({ lang, story, mode, destination, onClose, onSave, editing, queue, queueOnly }: {
  lang: Lang, story: Story, mode: Mode, destination: Destination, onClose: () => void
  onSave: (item: FeedbackItem) => void, editing?: FeedbackItem, queue?: QueueActions, queueOnly?: boolean
}) {
  const t = translate(lang)
  const { selected: current } = useDevice()
  const saveOnly = editing || queueOnly
  const draftKey = "feedback:" + lang + ":" + story.slug
  const [draft] = useState<Draft | null>(() => {
    if (destination !== "github" || saveOnly || queue) return null
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || "null")
    } catch {
      return null
    }
  })
  const selected = editing?.selected ?? draft?.selected ?? current
  const [account, setAccount] = useState<Account | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelFlowcy = useRef<(() => void) | null>(null)
  useEffect(() => () => cancelFlowcy.current?.(), [destination])
  const options = [
    { mode: "compare", selected }, { mode: "original", selected },
    ...models.android.map(android => ({ mode: "android" as const, selected: { ...selected, android } })),
    ...models.ios.map(ios => ({ mode: "ios" as const, selected: { ...selected, ios } })),
    { mode: "iphones", selected }, { mode: "android-pair", selected },
  ] as const
  const [platform, setPlatform] = useState(() => draft?.platform ?? options.findIndex(o =>
    o.mode === (editing?.mode ?? mode) && o.selected.android === selected.android && o.selected.ios === selected.ios))
  const [screens, setScreens] = useState(editing?.screens ?? draft?.screens ?? [story.cover])
  const [feedback, setFeedback] = useState(editing?.feedback ?? draft?.feedback ?? "")
  const [status, setStatus] = useState("")
  const sending = !!status
  const [error, setError] = useState("")
  const [issue, setIssue] = useState<{ number: number, url: string } | null>(null)
  const selection = options[platform]
  const columns = previews(selection.mode, selection.selected)

  useEffect(() => {
    const modal = dialog.current!
    if (!modal.open) modal.showModal()
    if (queue) return
    const strip = modal.querySelector<HTMLElement>(".feedback-strip")!
    const first = strip.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!first) return
    // Intrinsic image widths change as the screenshot thumbnails load.
    const observer = new ResizeObserver(() => {
      strip.scrollLeft += first.getBoundingClientRect().left - strip.getBoundingClientRect().left
        - (strip.clientWidth - first.offsetWidth) / 2
    })
    for (const item of strip.children) observer.observe(item)
    return () => observer.disconnect()
  }, [platform])

  useEffect(() => {
    if (destination !== "github" || saveOnly) {
      setAccount(null)
      return
    }
    const url = new URL(location.href)
    const result = url.searchParams.get("feedback")
    if (result) {
      url.searchParams.delete("feedback")
      history.replaceState(history.state, "", url)
      if (result !== "ready") setError(t("GitHub sign-in didn’t finish. Your draft is here.", "未完成 GitHub 登入，草稿已保留。", "未完成 GitHub 登录，草稿已保留。"))
    }
    if (draft || result) sessionStorage.removeItem(draftKey)
    const controller = new AbortController()
    fetch(authPath, { signal: controller.signal, cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => { if (!controller.signal.aborted) setAccount(data) })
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
  }, [destination, draft, draftKey, lang])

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

  const item = { storyId: story.id, ...selection, screens, feedback: feedback.trim(), lang: editing?.lang ?? lang }
  const items = queue?.items ?? [item]
  const external = destination === "github" || saveOnly || issue ? null : feedbackDraft(location.origin, items)
  const valid = queue ? !!items.length : !!item.feedback && screens.length > 0
  const manual = !external && !saveOnly && !issue && account && !account.configured
    ? feedbackIssue(account.site, items) : null
  const newIssue = "https://github.com/" + repository + "/issues/new?"
  const draftUrl = manual && newIssue + new URLSearchParams(manual)
  const copyFirst = draftUrl && draftUrl.length > 7000

  function rememberDraft() {
    sessionStorage.setItem(draftKey, queue ? "queue" : JSON.stringify({ selected, platform, screens, feedback }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending || !valid) return
    if (saveOnly) return onSave(item)
    dialog.current!.scrollTop = 0
    if (external) {
      if (destination === "email" && external.copyBody) {
        try {
          await navigator.clipboard.writeText(external.body)
        } catch {
          setError(t("Allow clipboard access to copy this long draft.", "請允許剪貼簿權限以複製長草稿。", "请允许剪贴板权限以复制长草稿。"))
          return
        }
      }
      if (destination === "flowcy") {
        cancelFlowcy.current?.()
        cancelFlowcy.current = openFlowcy(external.flowcy)
      } else {
        location.assign(external.email)
      }
      return
    }
    if (!account) return
    if (manual && draftUrl) {
      if (copyFirst) {
        try {
          await navigator.clipboard.writeText(manual.body)
          if (!queue) rememberDraft()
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
        rememberDraft()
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
        body: JSON.stringify(queue ? { login: account.login, items } : { ...item, login: account.login }),
      })
      if (response.status === 401) {
        setAccount({ ...account, login: null })
        setError(t("Please sign in again to confirm your account.", "請重新登入以確認帳戶。", "请重新登录以确认账户。"))
      } else if (response.status === 403) {
        setError(t("GitHub denied access. Check the app’s Issues permission or try another account.", "GitHub 拒絕存取。請檢查應用程式的議題權限或改用其他帳戶。", "GitHub 拒绝访问。请检查应用的议题权限或改用其他账户。"))
      } else if (response.status === 413) {
        setError(t("This issue is too long. Shorten the feedback or select fewer screenshots.", "議題太長，請縮短意見或減少截圖。", "议题太长，请缩短意见或减少截图。"))
      } else if (response.status === 429) {
        setError(t("Too many submissions. Please wait a minute.", "提交次數過多，請稍等一分鐘。", "提交次数过多，请稍等一分钟。"))
      } else if (!response.ok) {
        throw new Error()
      } else {
        setIssue(await response.json())
        queue?.onSent()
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
        {queue ? <>
          <span className="eyebrow">{t("Comparison", "比較", "对比")}</span>
          <h2 id="feedback-title">{t("Queued feedback", "待傳送意見", "待发送意见")}{!issue && " (" + items.length + ")"}</h2>
        </> : <>
          <span className="eyebrow">{t("Comparison", "比較", "对比")} {String(story.id).padStart(2, "0")} · {editing ? t("Edit feedback", "編輯意見", "编辑意见") : t("Feedback", "意見", "意见")}</span>
          <h2 id="feedback-title">{t(...story.title)}</h2>
        </>}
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
      {queue ? <QueueList lang={lang} queue={queue} destination={destination} /> : <>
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
                  <img key={app + device} src={media(device, "screen" + id + ".webp", selection.selected.androidTheme)} alt={appName(lang, app, device)} />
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
      </>}
      {saveOnly ? <div className="feedback-actions">
        <button type="button" className="btn" onClick={onClose}>{t("Cancel", "取消")}</button>
        <button className="btn primary" disabled={!valid}>{editing
          ? t("Save changes", "儲存變更", "保存更改")
          : t("Add to queue", "加入佇列", "加入队列")}</button>
      </div> : <>
        {external ? <div className="feedback-account">
          {destination === "email" ? <>
            <strong>{external.recipient}</strong>
            <small>{external.copyBody
              ? t("Paste the copied feedback into your email before sending.", "傳送前請將複製的意見貼到電郵中。", "发送前请将复制的意见粘贴到邮件中。")
              : t("Review the draft and screenshot links in your mail app before sending.", "傳送前可在郵件應用程式確認草稿和截圖連結。", "发送前可在邮件应用中确认草稿和截图链接。")}</small>
          </> : <>
            <strong>{repository}</strong>
            <small>{t("FlowcyCode will open a draft in this local project on your Mac. Review it and press Send when ready.", "FlowcyCode 會在 Mac 上的本機專案中開啟草稿。確認後再按傳送。", "FlowcyCode 会在 Mac 上的本地项目中打开草稿。确认后再点击发送。")}</small>
          </>}
        </div> : <div className="feedback-account">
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
        </div>}
        <div className="feedback-actions">
          {queue
            ? <button type="button" className="btn" onClick={() => queue.onRemove()}>{t("Clear queue", "清除佇列", "清空队列")}</button>
            : <button type="button" className="btn" disabled={!valid} onClick={() => onSave(item)}>
              <ShoppingCart size={16} />{t("Add to queue", "加入佇列", "加入队列")}
            </button>}
          <button className="btn primary" disabled={!valid || (!external && !account)}>
            {destination === "flowcy" ? t("Open in FlowcyCode", "在 FlowcyCode 開啟", "在 FlowcyCode 打开")
              : destination === "email" ? external?.copyBody
                ? t("Copy and open email", "複製並開啟電郵", "复制并打开邮件")
                : t("Open email draft", "開啟電郵草稿", "打开邮件草稿")
              : copyFirst ? t("Copy and open GitHub", "複製並開啟 GitHub", "复制并打开 GitHub")
              : manual ? t("Review on GitHub", "在 GitHub 確認", "在 GitHub 确认")
              : account?.login && queue ? t("Send all to GitHub", "全部傳送至 GitHub", "全部发送至 GitHub")
              : account?.login ? t("Create GitHub issue", "建立 GitHub 議題", "建立 GitHub 议题")
              : t("Sign in with GitHub", "使用 GitHub 登入", "使用 GitHub 登录")}
            {(external || !account?.login) && <ExternalLink size={15} />}
          </button>
        </div>
      </>}
    </form>}
    {(sending || error) && <div className="feedback-status" role={sending ? "status" : "alert"}>
      <strong>{status || error}</strong>
      {error && <button className="btn" onClick={() => setError("")}>{t("Back to feedback", "返回意見表格", "返回意见表格")}</button>}
    </div>}
  </dialog>
}

type QueueActions = {
  items: FeedbackItem[]
  onChange: (destination: Destination) => void
  onRemove: (index?: number) => void
  onEdit: (index: number) => void
  onSent: () => void
}

function QueueList({ lang, queue, destination }: { lang: Lang, queue: QueueActions, destination: Destination }) {
  const t = translate(lang)
  return <>
    <ol className="feedback-list">
      {queue.items.map(({ storyId, selected, mode, screens, feedback }, i) => {
        const story = stories.find(s => s.id === storyId)!
        const columns = previews(mode, selected)
        const platforms = columns.map(({ app, device }) => appName(lang, app, device)).join(", ")
        return <li key={i}>
          <button type="button" onClick={() => queue.onEdit(i)} aria-label={t("Edit feedback", "編輯意見", "编辑意见") + " " + (i + 1)}>
            <img src={media(columns[0].device, "screen" + screens[0] + ".webp", selected.androidTheme)} alt="" />
            <span>
              <strong>{t(...story.title)}</strong>
              <small>{platforms} · {screens.map(id => "#" + id).join(", ")}</small>
              <span>{feedback}</span>
            </span>
            <Pencil size={17} />
          </button>
          <button type="button" onClick={() => queue.onRemove(i)} aria-label={t("Remove feedback", "移除意見", "移除意见") + " " + (i + 1)}>
            <Trash2 size={17} />
          </button>
        </li>
      })}
    </ol>
    <label>{t("Send all via", "傳送全部意見至", "发送全部意见至")}
      <select value={destination} onChange={event => queue.onChange(event.target.value as Destination)}>
        <option value="email">{t("Email", "電郵", "电子邮件")}</option>
        <option value="flowcy">FlowcyCode</option>
        <option value="github">{t("GitHub issue (public)", "GitHub 議題（公開）", "GitHub 议题（公开）")}</option>
      </select>
    </label>
  </>
}
