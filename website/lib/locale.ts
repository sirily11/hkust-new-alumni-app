export const brand = "Alumni Rethink"
export const languages = { en: "English", "zh-HK": "繁體中文", "zh-CN": "简体中文" }
export type Lang = keyof typeof languages
export type Translation = readonly [en: string, hk: string, cn?: string]
export const translate = (lang: Lang) => (en: string, hk: string, cn = hk) =>
  lang === "en" ? en : lang === "zh-CN" ? cn : hk

export function labels(lang: Lang) {
  const t = translate(lang)
  return {
    blog: t("Article", "文章"),
    migration: t("Migration", "技術遷移", "技术迁移"),
    stories: t("Comparison", "比較", "对比"),
    guide: t("From React Native to Swift", "從 React Native 遷移到 Swift", "从 React Native 迁移到 Swift"),
    screenshots: t("Screenshots", "畫面截圖", "屏幕截图"),
    walkthrough: t("Watch demo", "觀看示範", "观看示范"),
    note: t("Original demos play recordings of the reconstructed app. MotionSwift renders Android and iOS previews live with sample data.", "原版示範播放重建應用程式的錄影。Android 和 iOS 預覽由 MotionSwift 使用示例資料即時呈現。", "原版演示播放重建应用的录像。Android 和 iOS 预览由 MotionSwift 使用示例数据实时呈现。"),
    close: t("Close", "關閉", "关闭"),
    next: t("Next", "下一個", "下一个"),
    previous: t("Previous", "上一個", "上一个"),
    date: t("Dec 15, 2026", "2026 年 12 月 15 日"),
    author: brand,
    tagline: t("Field notes on taking apart the HKUST Alumni app and rebuilding it in SwiftUI.", "拆解 HKUST Alumni 應用程式，並以 SwiftUI 重建的研究筆記。", "拆解 HKUST Alumni 应用，并以 SwiftUI 重建的研究笔记。"),
  }
}
