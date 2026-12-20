"use client"

import { Check, ChevronDown, Columns2, FoldHorizontal, GripVertical, Palette, RotateCw, UnfoldHorizontal } from "lucide-react"
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react"
import { animateFold } from "./animateFold"
import { translate, type Lang } from "@/lib/locale"

import { androidThemes, defaultAndroidTheme, type AndroidTheme, apps, models, adjustable, deviceName, appName, isPair, type Adjustable, type App, type Mode, type Selection, type Model } from "@/lib/comparison"
export { appName, media, previews, isPair, type App, type Mode } from "@/lib/comparison"

const DeviceContext = createContext<{
  selected: Selection
  chooseTheme: (theme: AndroidTheme) => void
  toggleLayout: (model: Adjustable) => void
  select: (app: keyof typeof models, value: string) => void
} | null>(null)

export function DeviceProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = useState<Selection>({ android: "phone", ios: "iphone" })
  useEffect(() => {
    try {
      const saved = localStorage.getItem("androidTheme")
      const theme = androidThemes.find(name => name === saved)
      if (theme) setSelected(prev => ({ ...prev, androidTheme: theme }))
    } catch {}
  }, [])
  function chooseTheme(theme: AndroidTheme) {
    setSelected(prev => ({ ...prev, androidTheme: theme }))
    try { localStorage.setItem("androidTheme", theme) } catch {}
  }
  function select(app: keyof typeof models, value: string) {
    if (models[app].some(model => model === value)) setSelected(prev => ({ ...prev, [app]: value }))
  }
  function toggleLayout(model: Adjustable) {
    setSelected(prev => ({ ...prev, layouts: { ...prev.layouts, [model]: !prev.layouts?.[model] } }))
  }
  return <DeviceContext value={{ selected, select, toggleLayout, chooseTheme }}>{children}</DeviceContext>
}

export function useDevice() {
  const context = useContext(DeviceContext)
  if (!context) throw new Error("DeviceProvider is required for comparisons")
  return context
}

function LayoutButton({ model, lang, compact }: { model: Model, lang: Lang, compact?: boolean }) {
  const { selected, toggleLayout } = useDevice()
  const t = translate(lang)
  if (!adjustable(model)) return null
  const alternate = selected.layouts?.[model]
  const tablet = model === "ipad"
  const folded = model === "iphone-duo" ? !alternate : alternate
  const Icon = tablet ? RotateCw : folded ? UnfoldHorizontal : FoldHorizontal
  const action = tablet
    ? alternate ? t("Portrait", "直向", "竖屏") : t("Landscape", "橫向", "横屏")
    : folded ? t("Unfold", "展開", "展开") : t("Fold", "摺疊", "折叠")
  const label = action + " · " + deviceName(lang, model)
  return <button className="layout-button" aria-label={compact ? action : label} title={label}
    onClick={event => {
      const figure = event.currentTarget.closest("figure")!
      if (!tablet) animateFold(figure, !!folded, selected.androidTheme)
      toggleLayout(model)
    }}>
    <Icon size={16} />{!compact && <span>{action}</span>}
  </button>
}

export function AppCaption({ lang, app, fixedDevice, compare }: {
  lang: Lang, app: App, fixedDevice?: Model, compare?: (mode: "iphones" | "android-pair") => void
}) {
  const { selected, select } = useDevice()
  if (fixedDevice) return <figcaption>{deviceName(lang, fixedDevice)}<LayoutButton compact model={fixedDevice} lang={lang} /></figcaption>
  if (app === "original") return <figcaption>{appName(lang, app)}</figcaption>
  const name = appName(lang, app)
  const t = translate(lang)
  const compareLabel = app === "android"
    ? t("Pixel 6 and Foldable side by side", "並排比較 Pixel 6 和摺疊手機", "并排比较 Pixel 6 和折叠屏手机")
    : t("iPhone and iPhone Duo side by side", "並排比較 iPhone 和 iPhone Duo", "并排比较 iPhone 和 iPhone Duo")
  return <figcaption>
    <label className="device-picker">
      <span>{name} · </span>
      <b>{selected[app] === "iphone-duo" ? <><span>iPhone </span>Duo</> : deviceName(lang, selected[app])}</b>
      <ChevronDown size={14} />
      <select aria-label={name + translate(lang)(" device", " 裝置", " 设备")} value={selected[app]}
        onChange={event => select(app, event.target.value)}>
        {models[app].map(key => <option key={key} value={key}>{deviceName(lang, key)}</option>)}
      </select>
    </label>
    <LayoutButton model={selected[app]} lang={lang} />
    {compare &&
      <button className="compare-devices" title={compareLabel} aria-label={compareLabel} onClick={() => compare(app === "android" ? "android-pair" : "iphones")}>
        <Columns2 size={15} />
      </button>}
  </figcaption>
}

export function ToolbarDropdown({ label, className, pressed, triggerContent, children }: {
  label: string, className?: string, pressed?: boolean, triggerContent: React.ReactNode,
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open) return
    const menu = options.current!
    const button = trigger.current!
    function position() {
      const rect = button.getBoundingClientRect()
      const below = innerHeight - rect.bottom
      menu.toggleAttribute("data-above", below < menu.offsetHeight + 12 && rect.top > below)
    }
    position()
    function dismiss(event: PointerEvent) {
      if (!trigger.current?.parentElement?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", dismiss)
    window.addEventListener("resize", position)
    window.addEventListener("scroll", position)
    return () => {
      document.removeEventListener("pointerdown", dismiss)
      window.removeEventListener("resize", position)
      window.removeEventListener("scroll", position)
    }
  }, [open])
  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  return <div className="toolbar-dropdown"
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (open && event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        close()
      }
    }}>
    <button ref={trigger} className={className} aria-label={label} aria-expanded={open}
      aria-pressed={pressed} onClick={() => setOpen(!open)}>{triggerContent}</button>
    {open && <div ref={options} className="toolbar-options">{children(close)}</div>}
  </div>
}

function AndroidThemePicker({ lang }: { lang: Lang }) {
  const t = translate(lang)
  const { selected, chooseTheme } = useDevice()
  const current = selected.androidTheme ?? defaultAndroidTheme
  const names = {
    ustblue: t("UST Blue", "科大藍", "科大蓝"),
    system: t("Device colors", "裝置色彩", "设备颜色"), ocean: t("Ocean", "海洋藍", "海洋蓝"),
    jade: t("Jade", "翡翠綠", "翡翠绿"), iris: t("Iris", "鳶尾紫", "鸢尾紫"), coral: t("Coral", "珊瑚紅", "珊瑚红"),
  }
  const label = t("Android color theme", "Android 色彩主題", "Android 颜色主题")
  return <ToolbarDropdown label={label} className="palette-trigger"
    triggerContent={<span title={label + " · " + names[current]} data-palette={current}><Palette size={18} /></span>}>
    {close => <>
      <strong>{label}</strong>
      {androidThemes.map(theme =>
        <button key={theme} aria-pressed={theme === current} onClick={() => { chooseTheme(theme); close() }}>
          <span className="palette-swatch" data-palette={theme} />{names[theme]}
          <Check size={16} aria-hidden style={{ marginLeft: "auto", visibility: theme === current ? "visible" : "hidden" }} />
        </button>)}
    </>}
  </ToolbarDropdown>
}

export function ModePicker({ lang, mode, change }: { lang: Lang, mode: Mode, change: (mode: Mode) => void }) {
  const t = translate(lang)
  return <div className="mode-picker" role="group" aria-label={t("App view", "應用程式檢視", "应用视图")}>
    {(["compare", ...apps] as const).map(value =>
      <button key={value} aria-pressed={value === mode} onClick={() => change(value)}>{appName(lang, value)}</button>)}
    {(mode === "compare" || mode === "android" || mode === "android-pair") && <AndroidThemePicker lang={lang} />}
    <ToolbarDropdown label={t("More comparisons", "更多比較", "更多比较")} pressed={isPair(mode)}
      triggerContent={<GripVertical size={18} />}>
      {close => (["iphones", "android-pair"] as const).map(value =>
        <button key={value} aria-pressed={value === mode} onClick={() => { change(value); close() }}>
          {appName(lang, value)}<Check size={16} aria-hidden style={{ visibility: mode === value ? "visible" : "hidden" }} />
        </button>)}
    </ToolbarDropdown>
  </div>
}
