import { languages, type Lang } from "../../../lib/locale.ts"
import { apps, models } from "../../../lib/comparison.ts"
import { stories } from "../../../lib/stories.ts"
import { config, cookie, publicSite, readCookie, sameOrigin } from "../../../lib/feedback-auth.ts"
import { feedbackIssue, repository } from "../../../lib/feedback-issue.ts"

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
  if (!sameOrigin(request)) return error(403)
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
      typeof lang !== "string" || !Object.hasOwn(languages, lang)) return error(400)

  const app = config(request)
  if (!app) return error(503)
  if (request.headers.get("origin") !== app.origin) return error(403)
  const session = readCookie(request, app, "session")
  if (!session || session.login !== data.login) return error(401)
  if (limited(request)) return error(429)

  const issue = feedbackIssue(publicSite(), story, lang as Lang, mode, selected, screens, feedback)
  try {
    const response = await fetch("https://api.github.com/repos/" + repository + "/issues", {
      method: "POST",
      headers: { Authorization: "Bearer " + session.token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify(issue),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    })
    if (response.status === 401) {
      return Response.json({ error: true }, { status: 401, headers: { "Set-Cookie": cookie(app, "session", null) } })
    }
    if (response.status === 403 || response.status === 404) return error(403)
    if (response.status !== 201) return error(response.status === 429 ? 429 : 502)
    const { number } = await response.json()
    if (!Number.isSafeInteger(number) || number <= 0) return error(502)
    return Response.json({ number, url: "https://github.com/" + repository + "/issues/" + number }, { status: 201 })
  } catch {
    return error(502)
  }
}
