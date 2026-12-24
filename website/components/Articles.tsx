import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { labels, translate, type Lang, type Translation } from "@/lib/locale"

export function StudyFigure({ name, alt, children }: {
  name: "user-stories" | "openapi", alt: string, children: React.ReactNode
}) {
  const src = "/media/" + name + ".webp"
  const [width, height] = name === "user-stories" ? [2422, 2048] : [1356, 1358]
  return <figure className={`study-figure ${name}`}>
    <a href={src}><img src={src} width={width} height={height} loading="lazy" alt={alt} /></a>
    <figcaption>{children}</figcaption>
  </figure>
}

export function Diagram() {
  return <div className="diagram" aria-hidden>
    <div className="tile">
      <svg viewBox="-60 -60 120 120" fill="none" stroke="#00b9ee" strokeWidth="5">
        {[0,60,120].map(a => <ellipse key={a} rx="54" ry="20" transform={'rotate(' + a + ')'} />)}
        <circle r="8" fill="#00b9ee" />
      </svg>
    </div>
    <div className="flow"><ArrowRight /></div>
    <div className="tile swift">
      <svg viewBox="0 0 100 100" fill="white">
        <path d="M72 10C91 24 97 46 89 65Q100 78 96 93C89 82 81 81 72 86C51 98 21 89 5 64C20 76 40 80 56 72C43 63 20 38 11 24Q36 45 51 53L24 18Q46 38 71 53C77 39 76 24 72 10Z" />
      </svg>
    </div>
  </div>
}

export function Byline({ lang, minutes }: { lang: Lang, minutes: number }) {
  const l = labels(lang)
  return <div className="byline">
    <img src="/icon.png" alt="" width="36" height="36" />
    <div>
      <strong>{l.author}</strong>
      <span><time dateTime="2026-12-15">{l.date}</time> · {translate(lang)(minutes + " min read", "閱讀時間 " + minutes + " 分鐘", "阅读时间 " + minutes + " 分钟")}</span>
    </div>
  </div>
}

/** Header shared by the post and its companion pages. The tag links back to the post. */
export function PageHeader({ lang, tag, title, dek, children, home = false }: {
  lang: Lang, tag: Translation, title: string, dek: string, children?: React.ReactNode, home?: boolean
}) {
  const label = translate(lang)(...tag)
  return <header className="post-header">
    {home ? <span className="tag">{label}</span> : <Link className="tag" href={'/' + lang}>{label}</Link>}
    <h1>{title}</h1>
    <p className="dek">{dek}</p>
    {children}
  </header>
}
