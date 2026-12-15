import { translate, type Lang } from "./locale.ts"

export const apps = ["original", "android", "ios"] as const
export type App = typeof apps[number]
export type Mode = "compare" | "iphones" | "android-pair" | App

export const models = {
  android: ["phone", "foldable"],
  ios: ["iphone", "iphone-duo", "ipad"],
} as const
type Models = { [K in keyof typeof models]: typeof models[K][number] }
export type Model = Models[keyof Models] | "original"
export const alternate = {
  "iphone-duo": "iphone-duo-unfolded", foldable: "foldable-folded", ipad: "ipad-landscape",
} as const
export type Adjustable = keyof typeof alternate
export const androidThemes = ["system", "ocean", "jade", "iris", "coral"] as const
export type AndroidTheme = typeof androidThemes[number]
export type Selection = Models & { androidTheme?: AndroidTheme, layouts?: Partial<Record<Adjustable, boolean>> }
export type Device = Model | typeof alternate[Adjustable]

export function adjustable(model: Model): model is Adjustable {
  return Object.hasOwn(alternate, model)
}

export function display(model: Model, selected: Selection): Device {
  return adjustable(model) && selected.layouts?.[model] ? alternate[model] : model
}

export function isPair(mode: Mode) {
  return mode === "iphones" || mode === "android-pair"
}

export function previews(mode: Mode, selected: Selection) {
  const preview = (app: App, model: Model) => ({ app, model, device: display(model, selected) })
  if (mode === "iphones") return models.ios.slice(0, 2).map(model => preview("ios", model))
  if (mode === "android-pair") return models.android.map(model => preview("android", model))
  return (mode === "compare" ? apps : [mode]).map(app => preview(app, app === "original" ? app : selected[app]))
}

export function media(device: Device, file: string, theme: AndroidTheme = "system") {
  // The folded Android cover uses the compact Android layout.
  if (device === "foldable-folded") device = "phone"
  // The original walkthrough returns Home without showing Path Advisor.
  if (device === "original" && /^screen6[1-4]\.png$/.test(file)) file = "screen6.png"
  // Wallet is a proposal. The original column only has the in-app eCard.
  if (device === "original" && /^screen5[1-4]\.png$/.test(file)) file = "screen26.png"
  // Maintenance reuses the original eCard, with a dedicated sheet in the native apps.
  if (device === "original" && file === "screen60.png") file = "screen26.png"
  // Compare each native proposal with its equivalent in the original app.
  if (device === "original") {
    if (file === "screen65.png") file = "screen36.png"
    if (file === "screen66.png") file = "screen13.png"
    if (file === "screen67.png") file = "screen30.png"
    if (file === "screen55.png") file = "screen6.png"
    if (/^screen5[67]\.png$/.test(file)) file = "screen8.png"
    if (file === "screen58.png") file = "screen9.png"
    if (file === "screen59.png") file = "screen13.png"
  }
  const directory = {
    original: "", phone: "kotlin/", foldable: "kotlin/foldable/",
    "iphone-duo-unfolded": "swift/iphone-duo-unfolded/", "ipad-landscape": "swift/ipad-landscape/",
    iphone: "swift/", "iphone-duo": "swift/iphone-duo/", ipad: "swift/ipad/",
  }
  if ((device === "phone" || device === "foldable") && theme !== "system" && androidThemes.includes(theme)) {
    return "/media/" + directory[device] + theme + "/" + file.replace(/\.png$/, ".webp")
  }
  return "/media/" + directory[device] + file
}

export function deviceName(lang: Lang, device: Device) {
  const t = translate(lang)
  return {
    original: t("Original", "原版"), phone: "Pixel 6", foldable: t("Foldable", "摺疊手機", "折叠屏手机"),
    "iphone-duo-unfolded": t("iPhone Duo (unfolded)", "iPhone Duo（展開）", "iPhone Duo（展开）"),
    "foldable-folded": t("Foldable (folded)", "摺疊手機（摺疊）", "折叠屏手机（折叠）"),
    "ipad-landscape": t("iPad (landscape)", "iPad（橫向）", "iPad（横向）"),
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
