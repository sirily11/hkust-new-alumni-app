"use client"

import { translate, type Lang } from "@/lib/locale"

const apps = ["original", "kotlin", "swift"] as const
export type App = typeof apps[number]
export type Mode = "compare" | App
const kotlinReady = process.env.NEXT_PUBLIC_KOTLIN_MEDIA === "true"
const available = apps.filter(app => app !== "kotlin" || kotlinReady)
export const visibleApps = (mode: Mode): readonly App[] => mode === "compare" ? available : [mode]
export const media = (app: App, file: string) => "/media/" + (app === "original" ? "" : app + "/") + file

export function appName(lang: Lang, mode: Mode) {
  const t = translate(lang)
  return {
    compare: t("Side by side", "並排比較"),
    original: t("Original", "原版"),
    kotlin: "Kotlin",
    swift: "Swift",
  }[mode]
}

export function ModePicker({ lang, mode, change }: { lang: Lang, mode: Mode, change: (mode: Mode) => void }) {
  return <div className="mode-picker" role="group" aria-label={translate(lang)("App view", "應用程式檢視")}>
    {(["compare", ...apps] as const).map(value =>
      <button key={value} disabled={value === "kotlin" && !kotlinReady}
        title={value === "kotlin" && !kotlinReady ? translate(lang)("Awaiting Android emulator captures", "等待 Android 模擬器截圖") : undefined}
        aria-pressed={value === mode} onClick={() => change(value)}>{appName(lang, value)}</button>)}
  </div>
}
