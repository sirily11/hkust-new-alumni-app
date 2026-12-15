"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUpRight, ChevronDown, Globe, Menu, Moon, Sun, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { repository } from "@/lib/feedback-issue"
import { brand, labels, languages, translate, type Lang } from "@/lib/locale"

export function Header({ lang }: { lang: Lang }) {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  const { blog, migration, stories } = labels(lang)
  const t = translate(lang)
  const base = "/" + lang
  const header = useRef<HTMLElement>(null)
  useEffect(() => { setOpen(false) }, [path])

  // Close the mobile menu when tapping outside the header.
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => { if (!header.current!.contains(event.target as Node)) setOpen(false) }
    addEventListener("pointerdown", close)
    return () => removeEventListener("pointerdown", close)
  }, [open])

  // Once the page scrolls, minimize to a floating dock with reading progress.
  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      const el = header.current!
      const max = document.documentElement.scrollHeight - innerHeight
      const mini = scrollY > 24
      if (mini !== el.hasAttribute("data-mini")) {
        el.toggleAttribute("data-mini", mini)
        if (mini) setOpen(false)
      }
      el.style.setProperty("--read", String(max > 0 ? Math.min(1, scrollY / max) : 0))
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update) }
    update()
    addEventListener("scroll", schedule, { passive: true })
    addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener("scroll", schedule)
      removeEventListener("resize", schedule)
    }
  }, [path])

  function toggleTheme() {
    const root = document.documentElement
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"
    try { localStorage.theme = root.dataset.theme } catch {}
  }

  return <header className="site" ref={header} onKeyDown={event => { if (event.key === "Escape") setOpen(false) }}>
    <div className="wrap bar">
      <Link href={base} className="brand"><img src="/icon.png" alt="" width="34" height="34" />{brand}</Link>
      <div className="dock">
        <nav className={open ? "site-nav open" : "site-nav"}>
          {[["", blog], ["/stories", stories], ["/migration", migration]].map(([href, label]) =>
            <Link key={href} href={base + href} onClick={() => setOpen(false)}
              aria-current={(href ? path.startsWith(base + href) : path === base) ? "page" : undefined}>{label}</Link>)}
          <a className="github" href={"https://github.com/" + repository} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>GitHub <ArrowUpRight size={15} aria-hidden /></a>
        </nav>
        <i className="divider" aria-hidden />
        <label className="locale"><Globe size={16} /><span className="name">{languages[lang]}</span><span className="short">{t("EN", "繁體", "简体")}</span><ChevronDown size={14} />
          <select aria-label={t("Language", "語言", "语言")} value={lang}
            onChange={event => location.assign("/" + event.target.value + path.slice(base.length) + location.search + location.hash)}>
            {Object.entries(languages).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="tools">
        <button aria-label={t("Toggle dark mode", "切換深色模式", "切换深色模式")} onClick={toggleTheme}><Moon className="moon" /><Sun className="sun" /></button>
        <button className="menu" aria-label={t("Menu", "選單", "菜单")} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
    </div>
  </header>
}
