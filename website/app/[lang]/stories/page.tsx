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
      <p className="hint">{t("Scroll to play each recording, or use the contents to jump to a story.", "向下捲動即可播放示範，亦可透過目錄跳至任何故事。")}</p>
    </PageHeader>
    <StoryScroll lang={lang} />
    <p className="wrap note">{labels(lang).note}</p>
  </article>
}
