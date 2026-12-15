import { existsSync } from "node:fs"
import createMDX from "@next/mdx"
import type { NextConfig } from "next"

const config: NextConfig = {
  devIndicators: false,
  env: { NEXT_PUBLIC_KOTLIN_MEDIA: String(existsSync("../docs/kotlin/story20.mp4")) },
  async redirects() {
    return [
      { source: "/", destination: "/en", permanent: false },
      // Stories used to have one page each; they now share a single scrolling page.
      { source: "/:lang(en|zh-HK)/stories/:slug", destination: "/:lang/stories#:slug", permanent: true },
    ]
  },
}
const withMDX = createMDX()
export default withMDX(config)
