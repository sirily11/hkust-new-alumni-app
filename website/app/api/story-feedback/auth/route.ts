import { createHash, randomBytes } from "node:crypto"
import { config, cookie, noStore, publicSite, readCookie, sameOrigin } from "../../../../lib/feedback-auth.ts"
import { languages } from "../../../../lib/locale.ts"
import { stories } from "../../../../lib/stories.ts"

export function GET(request: Request) {
  const app = config(request)
  const login = app && readCookie(request, app, "session")?.login
  return Response.json({ configured: !!app, login: login ?? null, site: publicSite() }, { headers: noStore })
}

export async function POST(request: Request) {
  const app = config(request)
  if (!app) return new Response(null, { status: 503 })
  if (!sameOrigin(request) || request.headers.get("origin") !== app.origin) return new Response(null, { status: 403 })
  const { lang, storyId } = await request.json().catch(() => null) ?? {}
  const story = stories.find(s => s.id === storyId)
  if (!story || typeof lang !== "string" || !Object.hasOwn(languages, lang)) return new Response(null, { status: 400 })

  const state = randomBytes(32).toString("base64url")
  const verifier = randomBytes(32).toString("base64url")
  const params = new URLSearchParams({
    client_id: app.clientId, redirect_uri: app.callback, state, prompt: "select_account",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
  })
  const flow = { state, verifier, path: "/" + lang + "/stories", slug: story.slug }
  return Response.json({ url: "https://github.com/login/oauth/authorize?" + params }, {
    headers: { ...noStore, "Set-Cookie": cookie(app, "flow", flow) },
  })
}

export function DELETE(request: Request) {
  const app = config(request)
  if (!app || !sameOrigin(request) || request.headers.get("origin") !== app.origin) return new Response(null, { status: 403 })
  return new Response(null, { status: 204, headers: { ...noStore, "Set-Cookie": cookie(app, "session", null) } })
}
