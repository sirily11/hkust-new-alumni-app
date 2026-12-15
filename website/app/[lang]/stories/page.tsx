import { routeParams, type PageProps } from "@/lib/params"
import { PageHeader } from "@/components/Articles"
import { StoryScroll } from "@/components/StoryScroll"
import { labels, translate } from "@/lib/locale"
import { storiesPage as page } from "@/lib/posts"

export async function generateMetadata({ params }: PageProps) {
  const { lang } = await routeParams(params)
  return { title: labels(lang).stories + " · Alumni Lab", description: translate(lang)(...page.excerpt) }
}

export default async function Stories({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const t = translate(lang)
  return <article className="post stories-post">
    <PageHeader lang={lang} tag={page.tag} title={t(...page.title)} dek={t(...page.excerpt)}>
      <p className="hint">{process.env.NEXT_PUBLIC_KOTLIN_MEDIA !== "true"
        ? t("Compare the original reconstruction with SwiftUI on iPhone Simulator. Android emulator captures are pending.", "對照原版重建畫面及 iPhone 模擬器的 SwiftUI 畫面。Android 模擬器截圖尚待完成。")
        : t("Compare the original reconstruction with Kotlin (Jetpack Compose) and Swift (SwiftUI). Scroll to scrub or select a single design.", "對照原版重建畫面、Kotlin（Jetpack Compose）及 Swift（SwiftUI）設計。捲動即可播放，亦可選擇單一版本。")}</p>
    </PageHeader>
    <StoryScroll lang={lang} />
    <p className="wrap note">{labels(lang).note}</p>
  </article>
}
