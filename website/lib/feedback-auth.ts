import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

export const authPath = "/api/story-feedback/auth"
export const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }

export function publicSite() {
  const site = process.env.FEEDBACK_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL)
  return site && URL.canParse(site) && new URL(site).protocol === "https:" ? new URL(site).origin : null
}

export function config(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID
  const secret = process.env.GITHUB_CLIENT_SECRET
  const host = request.headers.get("host")
  const local = host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
  const origin = local ? "http://" + host : publicSite()
  if (!clientId || !secret || !origin || new URL(origin).host !== host) return null
  return { clientId, secret, origin, callback: origin + authPath + "/callback" }
}

type Config = NonNullable<ReturnType<typeof config>>
type Cookies = {
  flow: { state: string, verifier: string, path: string, slug: string }
  session: { token: string, login: string }
}

// Bind each encrypted cookie to its purpose, app and origin. Check expiry server-side too.
function key(app: Config, name: keyof Cookies) {
  return createHash("sha256").update(JSON.stringify([app.secret, app.clientId, app.origin, name])).digest()
}

export function cookie<K extends keyof Cookies>(app: Config, name: K, data: Cookies[K] | null) {
  const seconds = data ? (name === "flow" ? 600 : 3600) : 0
  let value = ""
  if (data) {
    const iv = randomBytes(12)
    const cipher = createCipheriv("aes-256-gcm", key(app, name), iv)
    const payload = JSON.stringify({ data, expires: Date.now() + seconds * 1000 })
    value = Buffer.concat([iv, cipher.update(payload), cipher.final(), cipher.getAuthTag()]).toString("base64url")
  }
  const secure = app.origin.startsWith("https:") ? "; Secure" : ""
  return "feedback_" + name + "=" + value + "; Path=/api/story-feedback; HttpOnly; SameSite=Lax; Max-Age=" + seconds + secure
}

export function readCookie<K extends keyof Cookies>(request: Request, app: Config, name: K): Cookies[K] | null {
  const value = request.headers.get("cookie")?.split(/;\s*/).find(c => c.startsWith("feedback_" + name + "="))?.split("=")[1]
  if (!value) return null
  try {
    const bytes = Buffer.from(value, "base64url")
    const decipher = createDecipheriv("aes-256-gcm", key(app, name), bytes.subarray(0, 12))
    decipher.setAuthTag(bytes.subarray(-16))
    const payload = Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()])
    const { data, expires } = JSON.parse(payload.toString())
    return expires > Date.now() ? data : null
  } catch {
    return null
  }
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  return origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host") &&
    request.headers.get("sec-fetch-site") !== "cross-site"
}
