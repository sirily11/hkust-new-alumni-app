import { translate, type Lang } from "./locale.ts"

export const apps = ["original", "android", "ios"] as const
export type App = typeof apps[number]
export type Mode = "compare" | "iphones" | "android-pair" | App

export const models = {
  android: ["phone", "foldable"],
  ios: ["iphone", "iphone-duo", "ipad"],
} as const
export type Selection = { [K in keyof typeof models]: typeof models[K][number] }
export type Device = Selection[keyof Selection] | "original"

export function isPair(mode: Mode) {
  return mode === "iphones" || mode === "android-pair"
}

export function previews(mode: Mode, selected: Selection): { app: App, device: Device }[] {
  if (mode === "iphones") return models.ios.slice(0, 2).map(device => ({ app: "ios", device }))
  if (mode === "android-pair") return models.android.map(device => ({ app: "android", device }))
  return (mode === "compare" ? apps : [mode]).map(app => ({ app, device: app === "original" ? app : selected[app] }))
}

export function media(device: Device, file: string) {
  const directory = {
    original: "", phone: "kotlin/", foldable: "kotlin/foldable/",
    iphone: "swift/", "iphone-duo": "swift/iphone-duo/", ipad: "swift/ipad/",
  }
  return "/media/" + directory[device] + file
}

export function deviceName(lang: Lang, device: Device) {
  const t = translate(lang)
  return {
    original: t("Original", "原版"), phone: "Pixel 6", foldable: t("Foldable", "摺疊手機", "折叠屏手机"),
    iphone: "iPhone", "iphone-duo": "iPhone Duo", ipad: "iPad",
  }[device]
}

export function appName(lang: Lang, mode: Mode, device?: Device) {
  const t = translate(lang)
  const name = {
    compare: t("Side by side", "並排比較", "并排比较"),
    iphones: t("Compare iPhones", "比較 iPhone", "比较 iPhone"),
    "android-pair": t("Compare Android devices", "比較 Android 裝置", "比较 Android 设备"),
    original: deviceName(lang, "original"),
    android: "Android",
    ios: "iOS",
  }[mode]
  return device && device !== "original" ? name + " · " + deviceName(lang, device) : name
}
