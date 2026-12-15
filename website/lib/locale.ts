export const languages = { en: "English", "zh-HK": "繁體中文" }
export type Lang = keyof typeof languages
export type Translation = readonly [string, string]
export const translate = (lang: Lang) => (en: string, zh: string) => lang === "en" ? en : zh

export function labels(lang: Lang) {
  const t = translate(lang)
  return {
    blog: t("Article", "文章"),
    migration: t("Migration", "技術遷移"),
    stories: t("User stories", "用戶故事"),
    guide: t("From React Native to Swift", "從 React Native 遷移到 Swift"),
    screenshots: t("Screenshots", "畫面截圖"),
    walkthrough: t("Watch demo", "觀看示範"),
    note: t("The original is reconstructed. Kotlin and Swift previews use sample data. Videos are scripted UI walkthroughs.", "原版為重建畫面。Kotlin 和 Swift 預覽使用示例資料，影片為模擬操作流程。"),
    close: t("Close", "關閉"),
    next: t("Next", "下一個"),
    previous: t("Previous", "上一個"),
    date: t("Dec 15, 2026", "2026 年 12 月 15 日"),
    author: "Alumni Lab",
    tagline: t("Field notes on taking apart the HKUST Alumni app and rebuilding it in SwiftUI.", "拆解 HKUST Alumni 應用程式，並以 SwiftUI 重建的研究筆記。"),
  }
}
