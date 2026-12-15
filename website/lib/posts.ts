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
    "A proposed SwiftUI architecture for iOS 17+, based on HKUST Alumni 3.0.20 for Android and its React Native 0.74.4 implementation.",
    "根據 HKUST Alumni Android 版 3.0.20 的 React Native 0.74.4 實作，提出適用於 iOS 17 或更新版本的 SwiftUI 架構。",
    "基于 HKUST Alumni Android 版 3.0.20 和 React Native 0.74.4 的实现，为 iOS 17 及以上版本提出 SwiftUI 架构方案。",
  ],
}
