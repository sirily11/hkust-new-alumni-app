import { pageMetadata } from "@/lib/metadata"
import { routeParams, type PageProps } from "@/lib/params"
import { translate } from "@/lib/locale"
import { stories } from "@/lib/stories"
import { articles } from "@/lib/posts"
import { Byline, PageHeader } from "@/components/Articles"
import { CampusFilm } from "@/components/CampusFilm"
import { Demo, Gallery } from "@/components/Media"

export async function generateMetadata({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const { title, description } = articles[lang]
  return pageMetadata(lang, "", title, description)
}

export default async function Post({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const { default: Body, title, description } = articles[lang]
  const t = translate(lang)
  return <article className="post home-post">
    <PageHeader lang={lang} tag={["Case study", "案例研究"]} title={title} dek={description} home>
      <Byline lang={lang} minutes={3} />
      <div className="actions">
        <Demo lang={lang} items={stories.map(s => ({ id: s.id, title: t(...s.title) }))} />
        <Gallery lang={lang} />
      </div>
    </PageHeader>
    <CampusFilm key={lang} lang={lang} />
    <div className="prose"><Body /></div>
  </article>
}
