"use client"

import { Check, ChevronDown, Columns2, GripVertical } from "lucide-react"
import { createContext, useContext, useEffect, useRef, useState } from "react"
import { translate, type Lang } from "@/lib/locale"

import { apps, models, deviceName, appName, isPair, type App, type Mode, type Selection, type Device } from "@/lib/comparison"
export { appName, media, previews, isPair, type App, type Mode } from "@/lib/comparison"

const DeviceContext = createContext<{
  selected: Selection
  select: (app: keyof Selection, value: string) => void
} | null>(null)

export function DeviceProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = useState<Selection>({ android: "phone", ios: "iphone" })
  function select(app: keyof Selection, value: string) {
    if (models[app].some(model => model === value)) setSelected(prev => ({ ...prev, [app]: value }))
  }
  return <DeviceContext value={{ selected, select }}>{children}</DeviceContext>
}

export function useDevice() {
  const context = useContext(DeviceContext)
  if (!context) throw new Error("DeviceProvider is required for comparisons")
  return context
}

export function AppCaption({ lang, app, fixedDevice, compare }: {
  lang: Lang, app: App, fixedDevice?: Device, compare?: (mode: "iphones" | "android-pair") => void
}) {
  const { selected, select } = useDevice()
  if (fixedDevice) return <figcaption>{deviceName(lang, fixedDevice)}</figcaption>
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
    {compare &&
      <button className="compare-devices" title={compareLabel} aria-label={compareLabel} onClick={() => compare(app === "android" ? "android-pair" : "iphones")}>
        <Columns2 size={15} />
      </button>}
  </figcaption>
}

export function ModePicker({ lang, mode, change }: { lang: Lang, mode: Mode, change: (mode: Mode) => void }) {
  const t = translate(lang)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (!trigger.current?.parentElement?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", dismiss)
    return () => document.removeEventListener("pointerdown", dismiss)
  }, [open])
  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  return <div className="mode-picker" role="group" aria-label={t("App view", "應用程式檢視", "应用视图")}>
    {(["compare", ...apps] as const).map(value =>
      <button key={value} aria-pressed={value === mode} onClick={() => change(value)}>{appName(lang, value)}</button>)}
    <div className="comparison-menu"
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}>
      <button ref={trigger} aria-label={t("More comparisons", "更多比較", "更多比较")} aria-expanded={open}
        aria-pressed={isPair(mode)} onClick={() => setOpen(!open)}><GripVertical size={18} /></button>
      {open && <div className="comparison-options">
        {(["iphones", "android-pair"] as const).map(value =>
          <button key={value} aria-pressed={value === mode} onClick={() => { change(value); close() }}>
            {appName(lang, value)}<Check size={16} aria-hidden style={{ visibility: mode === value ? "visible" : "hidden" }} />
          </button>)}
      </div>}
    </div>
  </div>
}
