import { config, cookie, noStore, readCookie } from "../../../../../lib/feedback-auth.ts"

export async function GET(request: Request) {
  const app = config(request)
  const flow = app && readCookie(request, app, "flow")
  const params = new URL(request.url).searchParams
  if (!app || !flow || params.get("state") !== flow.state) {
    return new Response("GitHub sign-in expired. Go back to the story and try again.", { status: 400, headers: noStore })
  }

  const headers = new Headers(noStore)
  headers.append("Set-Cookie", cookie(app, "flow", null))
  const finish = (result: "ready" | "cancelled" | "failed") => {
    headers.set("Location", app.origin + flow.path + "?feedback=" + result + "#" + flow.slug)
    return new Response(null, { status: 303, headers })
  }

  const code = params.get("code")
  if (!code || params.has("error")) return finish("cancelled")
  try {
    const options = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000) } as const
    const exchange = await fetch("https://github.com/login/oauth/access_token", {
      ...options, method: "POST", headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id: app.clientId, client_secret: app.secret, code, redirect_uri: app.callback, code_verifier: flow.verifier,
      }),
    })
    if (!exchange.ok) return finish("failed")
    const { access_token: token } = await exchange.json()
    if (!token || typeof token !== "string") return finish("failed")
    const user = await fetch("https://api.github.com/user", {
      ...options, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    })
    if (!user.ok) return finish("failed")
    const { login } = await user.json()
    if (!login || typeof login !== "string") return finish("failed")
    headers.append("Set-Cookie", cookie(app, "session", { login, token }))
    return finish("ready")
  } catch {
    return finish("failed")
  }
}
