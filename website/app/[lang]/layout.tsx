import { routeParams, type PageProps } from "@/lib/params"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { DeviceProvider } from "@/components/Comparison"
import { Header } from "@/components/Header"
import { brand, labels, languages } from "@/lib/locale"
import "../styles.css"

export const dynamicParams = false
export const generateStaticParams = () => Object.keys(languages).map(lang => ({ lang }))

export default async function Layout({ children, params }: PageProps & { children: React.ReactNode }) {
  const { lang } = await routeParams(params)
  return (
    <html lang={lang} className={GeistSans.variable + " " + GeistMono.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{__html: 'try{document.documentElement.dataset.theme=localStorage.theme||"light"}catch{}'}} />
        <Header lang={lang} />
        <main><DeviceProvider>{children}</DeviceProvider></main>
        <footer className="wrap"><strong>{brand}</strong><span>{labels(lang).tagline}</span></footer>
      </body>
    </html>
  )
}
