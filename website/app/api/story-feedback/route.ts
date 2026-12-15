import { apps, models, media, previews, appName } from "../../../lib/comparison.ts"
import { screenTitles, stories } from "../../../lib/stories.ts"

const repository = "sirily11/hkust-new-alumni-app"
const recent = new Map<string, number[]>()

// Best-effort burst protection per server instance. Limit shared deployments at the edge too.
function limited(request: Request) {
  const now = Date.now()
  const client = request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-forwarded-for")?.split(",")[0] || "local"
  for (const [key, times] of recent) {
    if (times[times.length - 1] <= now - 60000) recent.delete(key)
  }
  const times = (recent.get(client) ?? []).filter(time => time > now - 60000)
  if (times.length >= 3 || recent.size >= 1000) return true
  recent.set(client, [...times, now])
  return false
}

function error(status: number) {
  return Response.json({ error: true }, { status })
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host") ||
      request.headers.get("sec-fetch-site") === "cross-site") return error(403)
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return error(415)
  if (Number(request.headers.get("content-length")) > 20000) return error(413)

  const data = await request.json().catch(() => null)
  const { storyId, mode, selected, screens, feedback, lang } = data ?? {}
  const story = stories.find(s => s.id === storyId)
  if (!story || ![...apps, "compare", "iphones", "android-pair"].includes(mode) ||
      !models.android.includes(selected?.android) || !models.ios.includes(selected?.ios) ||
      !Array.isArray(screens) || !screens.length || screens.length > story.screens.length ||
      !screens.every(id => story.screens.includes(id)) || new Set(screens).size !== screens.length ||
      typeof feedback !== "string" || !feedback.trim() || feedback.length > 3000 ||
      (lang !== "en" && lang !== "zh-HK")) return error(400)

  const token = process.env.GITHUB_TOKEN
  const site = process.env.FEEDBACK_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL)
  if (!token || !site || !URL.canParse(site) || new URL(site).protocol !== "https:") return error(503)
  if (limited(request)) return error(429)

  const base = new URL(site).origin
  const platforms = previews(mode, selected).map(({ app, device }) => ({
    name: appName("en", app, device), device,
  }))
  const names = platforms.map(p => p.name).join(", ")
  const title = "US-" + String(story.id).padStart(2, "0") + " · " + story.title[0]
  const images = screens.map(id => {
    const heading = "### " + id + " · " + screenTitles[id - 1][0]
    return [heading, ...platforms.map(({ device, name }) => {
      const src = base + media(device, "screen" + id + ".png")
      return name + '\n\n<img src="' + src + '" alt="' + name + ' screenshot ' + id + '" width="300" />'
    })].join("\n\n")
  })
  // Indent every line as literal text so a visitor cannot post Markdown or mentions as the bot.
  const comment = feedback.trim().split(/\r\n?|\n/).map(line => "    " + line).join("\n")
  const body = [
    "[" + title + "](" + base + "/" + lang + "/stories#" + story.slug + ")",
    "**Platform** " + names, "## Feedback", comment, "## Screenshots", ...images,
  ].join("\n\n")

  try {
    const response = await fetch("https://api.github.com/repos/" + repository + "/issues", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ title: "[" + names + "] " + title, body }),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    })
    if (response.status !== 201) return error(response.status === 429 ? 429 : 502)
    const { number } = await response.json()
    if (!Number.isSafeInteger(number) || number <= 0) return error(502)
    return Response.json({ number, url: "https://github.com/" + repository + "/issues/" + number }, { status: 201 })
  } catch {
    return error(502)
  }
}
