import * as english from "@/content/en.mdx"
import * as chinese from "@/content/zh-HK.mdx"
import type { Translation } from "./locale"

// The blog has a single post. User stories and the migration guide are companion pages.
export const articles = { en: english, "zh-HK": chinese }

export type Page = {
  tag: Translation
  title: Translation
  excerpt: Translation
}

export const storiesPage: Page = {
  tag: ["User stories", "用戶故事"],
  title: ["Twenty user stories, one scroll", "二十個用戶故事，一頁看完"],
  excerpt: [
    "Follow the HKUST Alumni app from first launch to booking a court. Each recording plays as you scroll through its steps.",
    "由首次啟動到預訂場地，逐一了解 HKUST Alumni 的操作流程。向下捲動，示範影片便會隨步驟播放。",
  ],
}

export const migrationPage: Page = {
  tag: ["Migration", "技術遷移"],
  title: ["From React Native to Swift", "從 React Native 遷移到 Swift"],
  excerpt: [
    "A proposed SwiftUI architecture for iOS 17+, based on HKUST Alumni 3.0.20 for Android and its React Native 0.74.4 implementation.",
    "根據 HKUST Alumni Android 版 3.0.20 的 React Native 0.74.4 實作，提出適用於 iOS 17 或更新版本的 SwiftUI 架構。",
  ],
}
