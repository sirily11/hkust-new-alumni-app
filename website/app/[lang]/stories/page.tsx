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
      <p className="hint">{t("Pick a device above the Android or iOS preview. Open the six-dot menu to compare Pixel 6 with the unfolded phone, or iPhone with iPhone Duo. Scroll to scrub through each story.", "在 Android 或 iOS 預覽上方選擇裝置。打開六點選單，即可並排比較 Pixel 6 和展開的摺疊手機，或 iPhone 和 iPhone Duo。捲動即可播放各個故事。")}</p>
    </PageHeader>
    <StoryScroll lang={lang} />
    <p className="wrap note">{labels(lang).note}</p>
  </article>
}
