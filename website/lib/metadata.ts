import type { Metadata } from "next"
import { headers } from "next/headers"
import { brand, translate, type Lang } from "./locale"

async function siteOrigin() {
  const request = await headers()
  const host = request.get("x-forwarded-host")?.split(",")[0].trim() || request.get("host")
  if (!host || !/^(?:[a-z0-9.-]+|\[::1\])(:\d+)?$/i.test(host)) {
    throw new Error("Invalid site host")
  }
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)
  return new URL((local ? "http://" : "https://") + host)
}

export async function pageMetadata(lang: Lang, path: string, heading: string, description: string): Promise<Metadata> {
  const origin = await siteOrigin()
  const title = heading + " · " + brand
  const url = new URL("/" + lang + path, origin)
  const image = {
    url: new URL("/alumni-rethink.png", origin),
    width: 1200,
    height: 630,
    alt: translate(lang)(
      "Alumni Rethink with the iOS and Android home screens",
      "Alumni Rethink 的 iOS 和 Android 主畫面",
      "Alumni Rethink 的 iOS 和 Android 主屏幕",
    ),
  }
  return {
    title, description, applicationName: brand,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: brand, title, description, url,
      locale: lang === "en" ? "en_US" : lang.replace("-", "_"),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
}
