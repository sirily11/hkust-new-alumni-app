"use client"

import { useEffect, useState } from "react"
import { Check, ShoppingCart } from "lucide-react"
import type { Mode } from "@/lib/comparison"
import { validFeedback, type FeedbackItem } from "@/lib/feedback-issue"
import { translate, type Lang } from "@/lib/locale"
import { stories, type Story } from "@/lib/stories"
import { StoryFeedback, type Destination } from "./StoryFeedback"

const storageKey = "story-feedback-queue:v1"
type Queue = { items: FeedbackItem[], destination: Destination }
type View = { story: Story, destination: Destination, review?: boolean, editing?: number, queueOnly?: boolean }

function restore(): Queue {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null")
    if (Array.isArray(saved?.items) && ["email", "flowcy", "github"].includes(saved.destination)) {
      // Older sessions queued Ask Alumni as 22 and map screens under Web Services.
      // Their screen sets are disjoint, so only reassign items valid for the new story.
      const items = saved.items.flatMap((item: FeedbackItem) => {
        if (item?.storyId === 22 && !validFeedback({ ...item })) return [{ ...item, storyId: 23 }]
        if (item?.storyId !== 17 || !Array.isArray(item.screens)) return [item]
        const path = stories.find(story => story.slug === "path-advisor")!
        const map = item.screens.filter(id => path.screens.includes(id))
        if (!map.length) return [item]
        const web = item.screens.filter(id => !path.screens.includes(id))
        return [
          ...(web.length ? [{ ...item, screens: web }] : []),
          { ...item, storyId: path.id, screens: map },
        ]
      })
      if (items.every(validFeedback)) return { items, destination: saved.destination }
    }
  } catch { /* Storage may be blocked. Keep the queue in memory. */ }
  return { items: [], destination: "email" }
}

export function useFeedbackCart(lang: Lang, mode: Mode) {
  const t = translate(lang)
  const [queue, setQueue] = useState<Queue>({ items: [], destination: "email" })
  const [view, setView] = useState<View | null>(null)
  const [notice, setNotice] = useState("")
  const { items, destination } = queue

  useEffect(() => {
    const saved = restore()
    setQueue(saved)
    const url = new URL(location.href)
    const story = stories.find(s => "#" + s.slug === url.hash)
    if (!story || !url.searchParams.has("feedback")) return
    let review = false
    try {
      review = saved.items.length > 0 && sessionStorage.getItem("feedback:" + lang + ":" + story.slug) === "queue"
    } catch { /* No draft to recover. */ }
    setView({ story, destination: "github", review })
  }, [lang])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(""), 1800)
    return () => clearTimeout(timer)
  }, [notice])

  function update(next: Queue) {
    setQueue(next)
    try {
      if (next.items.length) sessionStorage.setItem(storageKey, JSON.stringify(next))
      else sessionStorage.removeItem(storageKey)
    } catch {
      setNotice(t("Changes will be lost on reload.", "重新載入後會遺失變更。", "重新加载后会丢失更改。"))
    }
  }

  function review() {
    setView({ story: stories.find(s => s.id === items[0].storyId)!, destination, review: true })
  }

  function save(item: FeedbackItem) {
    if (!view) return
    if (view.editing === undefined) {
      setNotice(t("Added to queue", "已加入佇列", "已加入队列"))
      update({ items: [...items, item], destination: items.length ? destination : view.destination })
      setView(null)
    } else {
      update({ items: items.map((old, i) => i === view.editing ? item : old), destination })
      review()
    }
  }

  function remove(index?: number) {
    const message = index === undefined
      ? t("Clear all queued feedback?", "清除所有待傳送意見？", "清空所有待发送意见？")
      : t("Remove this feedback from the queue?", "從佇列移除此意見？", "从队列移除此意见？")
    if (!window.confirm(message)) return
    const remaining = index === undefined ? [] : items.filter((_, i) => i !== index)
    update({ items: remaining, destination })
    if (!remaining.length) setView(null)
  }

  const label = t("Queued feedback", "待傳送意見", "待发送意见")
  return {
    open: (story: Story, choice: Destination | "queue") => setView(choice === "queue"
      ? { story, destination, queueOnly: true }
      : { story, destination: choice }),
    cart: items.length > 0 && <button className="feedback-cart" aria-haspopup="dialog"
        aria-label={label + " (" + items.length + ")"} title={label} onClick={review}>
        <ShoppingCart size={22} /><span>{items.length}</span>
      </button>,
    ui: <>
      {notice && !view && <div className="feedback-toast" role="status"><Check size={16} />{notice}</div>}
      {view && <StoryFeedback key={view.editing ?? (view.review ? "review" : "new")}
        lang={lang} story={view.story} mode={mode} destination={view.destination} queueOnly={view.queueOnly}
        editing={view.editing === undefined ? undefined : items[view.editing]}
        onSave={save} onClose={view.editing === undefined ? () => setView(null) : review}
        queue={view.review ? {
          items,
          onChange: destination => {
            setView({ ...view, destination })
            update({ items, destination })
          },
          onRemove: remove,
          onEdit: editing => setView({ story: stories.find(s => s.id === items[editing].storyId)!, destination, editing }),
          onSent: () => update({ items: [], destination }),
        } : undefined} />}
    </>,
  }
}
