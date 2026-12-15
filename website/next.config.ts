import createMDX from "@next/mdx"
import type { NextConfig } from "next"

const config: NextConfig = {
  devIndicators: false,
  async redirects() {
    return [
      { source: "/", destination: "/en", permanent: false },
      // Keep screenshot links in previously submitted feedback working.
      { source: "/media/:file(.*)\\.png", destination: "/media/:file.webp", permanent: true },
      // Stories used to have one page each; they now share a single scrolling page.
      { source: "/:lang(en|zh-HK|zh-CN)/stories/:slug", destination: "/:lang/stories#:slug", permanent: true },
    ]
  },
}
const withMDX = createMDX()
export default withMDX(config)
