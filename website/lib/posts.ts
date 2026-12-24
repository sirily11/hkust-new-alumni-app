import * as english from "@/content/en.mdx"
import * as simplified from "@/content/zh-CN.mdx"
import * as chinese from "@/content/zh-HK.mdx"
import type { Translation } from "./locale"

// The blog has a single post. The comparison and the migration guide are companion pages.
export const articles = { en: english, "zh-HK": chinese, "zh-CN": simplified }

export type Page = {
  tag: Translation
  title: Translation
  excerpt: Translation
}

export const storiesTitle: Translation = [
  "Old vs. new design",
  "新舊設計對比",
  "新旧设计对比",
]

export const migrationPage: Page = {
  tag: ["Migration", "技術遷移", "技术迁移"],
  title: ["From React Native to Swift", "從 React Native 遷移到 Swift", "从 React Native 迁移到 Swift"],
  excerpt: [
    "How should the app resume a registration or refresh an expired QR code? These five SwiftUI proposals for iOS 17+ draw on HKUST Alumni 3.0.20 for Android, built with React Native 0.74.4. The current preview targets iOS 26.",
    "登入後如何繼續報名？二維碼過期後何時更新？我參考以 React Native 0.74.4 開發的 HKUST Alumni Android 版 3.0.20，提出五項適用於 iOS 17 或以上版本的 SwiftUI 設計建議。目前的預覽版以 iOS 26 為目標。",
    "登录后如何继续报名？二维码过期后何时刷新？我参考了用 React Native 0.74.4 开发的 HKUST Alumni Android 版 3.0.20，提出五项适用于 iOS 17 及以上版本的 SwiftUI 设计建议。当前预览版面向 iOS 26。",
  ],
}
