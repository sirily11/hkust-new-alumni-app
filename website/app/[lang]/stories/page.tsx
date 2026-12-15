import { ArrowDown } from "lucide-react"
import { stories } from "@/lib/stories"
import { pageMetadata } from "@/lib/metadata"
import { routeParams, type PageProps } from "@/lib/params"
import { StoryMotion } from "@/components/StoryMotion"
import { StoryScroll } from "@/components/StoryScroll"
import { labels, translate } from "@/lib/locale"
import { storiesTitle } from "@/lib/posts"

export async function generateMetadata({ params }: PageProps) {
  const { lang } = await routeParams(params)
  return pageMetadata(lang, "/stories", labels(lang).stories, translate(lang)(
    `Explore ${stories.length} comparisons of the original HKUST Alumni app and the iOS and Android redesigns.`,
    `比較 HKUST Alumni 原版與 iOS 和 Android 新版的 ${stories.length} 個使用流程。`,
    `对比 HKUST Alumni 原版与 iOS 和 Android 新版的 ${stories.length} 个使用流程。`,
  ))
}

export default async function Stories({ params }: PageProps) {
  const { lang } = await routeParams(params)
  const t = translate(lang)
  return <article className="post stories-post">
    <header className="story-intro wrap">
      <div className="comparison-heading">
        <h1>{t(...storiesTitle)}</h1>
        <a className="text-link" href={"#" + stories[0].slug}>
          {t("Explore " + stories.length + " comparisons", "瀏覽 " + stories.length + " 組比較", "浏览 " + stories.length + " 组对比")} <ArrowDown size={16} />
        </a>
      </div>
      <StoryMotion lang={lang} />
    </header>
    <StoryScroll lang={lang} />
    <p className="wrap note">{labels(lang).note}</p>
  </article>
}
