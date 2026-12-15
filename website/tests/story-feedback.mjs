import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { POST } from "../app/api/story-feedback/route.ts"
import { GET, POST as authorize, DELETE } from "../app/api/story-feedback/auth/route.ts"
import { GET as callback } from "../app/api/story-feedback/auth/callback/route.ts"

const site = "https://alumni.example.org"
const valid = {
  login: "reader", storyId: 6, lang: "zh-HK", mode: "iphones", selected: { ios: "ipad", android: "foldable" },
  screens: [8, 9], feedback: "Improve the title\n@someone",
}

function submit(fields = {}, origin = site, cookie = "") {
  return POST(new Request(site + "/api/story-feedback", {
    method: "POST", headers: { origin, cookie, host: "alumni.example.org", "content-type": "application/json" },
    body: JSON.stringify({ ...valid, ...fields }),
  }))
}

test("rejects cross-site requests, invalid devices and screenshots outside the story", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error() })
  assert.equal((await submit({}, "https://other.example.org")).status, 403)
  for (const fields of [
    { items: [] }, { items: null }, { items: [valid, { ...valid, screens: [2] }] },
    { storyId: 100 }, { mode: "unknown" }, { selected: { ios: "ipad", android: "other" } },
    { screens: [] }, { screens: [2] }, { screens: [9, 9] }, { feedback: "  " }, { feedback: "x".repeat(3001) },
  ]) assert.equal((await submit(fields)).status, 400)
  assert.equal(fetch.mock.callCount(), 0)
})

const auth = site + "/api/story-feedback/auth"
const headers = { origin: site, host: "alumni.example.org" }

function configure(t) {
  const original = process.env
  process.env = { ...original, FEEDBACK_SITE_URL: site, GITHUB_TOKEN: "never-used", GITHUB_CLIENT_ID: "client", GITHUB_CLIENT_SECRET: "secret" }
  t.after(() => { process.env = original })
}

async function start() {
  const response = await authorize(new Request(auth, { headers, method: "POST", body: JSON.stringify(valid) }))
  const url = new URL((await response.json()).url)
  assert.equal(url.origin + url.pathname, "https://github.com/login/oauth/authorize")
  assert.equal(url.searchParams.get("redirect_uri"), auth + "/callback")
  assert.equal(url.searchParams.get("code_challenge_method"), "S256")
  const setCookie = response.headers.get("set-cookie")
  assert.match(setCookie, /HttpOnly; SameSite=Lax; Max-Age=600; Secure/)
  return { cookie: setCookie.split(";")[0], params: url.searchParams }
}

function finish(cookie, state, query = "code=abc") {
  return callback(new Request(auth + "/callback?state=" + state + "&" + query, { headers: { ...headers, cookie } }))
}

test("rejects anonymous submissions, cross-site sign-in, cancelled and forged callbacks", async t => {
  configure(t)
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error() })
  assert.equal((await submit()).status, 401)
  assert.equal((await authorize(new Request(auth, { method: "POST", headers: { ...headers, origin: "https://other.example.org" } }))).status, 403)
  const { cookie, params } = await start()
  assert.equal((await finish(cookie, "invalid")).status, 400)
  assert.equal((await finish("", params.get("state"))).status, 400)
  const denied = await finish(cookie, params.get("state"), "error=access_denied")
  assert.equal(denied.headers.get("location"), site + "/zh-HK/stories?feedback=cancelled#events")
  assert.doesNotMatch(denied.headers.get("set-cookie"), /feedback_session/)
  assert.equal(fetch.mock.callCount(), 0)
  delete process.env.GITHUB_CLIENT_SECRET
  assert.equal((await submit()).status, 503)
  assert.equal((await GET(new Request(auth, { headers })).json()).configured, false)
})

test("OAuth verifies the user and submits only as the confirmed account", async t => {
  configure(t)
  const { cookie, params } = await start()
  const fetch = t.mock.method(globalThis, "fetch", async url => url.endsWith("/access_token")
    ? Response.json({ access_token: "test-only" }) : Response.json({ login: "reader" }))
  const redirect = await finish(cookie, params.get("state"))
  assert.equal(redirect.status, 303)
  assert.equal(redirect.headers.get("location"), site + "/zh-HK/stories?feedback=ready#events")
  const [[exchange, options], [profile, user]] = fetch.mock.calls.map(c => c.arguments)
  assert.equal(exchange, "https://github.com/login/oauth/access_token")
  assert.equal(options.body.get("code"), "abc")
  assert.equal(createHash("sha256").update(options.body.get("code_verifier")).digest("base64url"), params.get("code_challenge"))
  assert.equal(profile, "https://api.github.com/user")
  assert.equal(user.headers.Authorization, "Bearer test-only")
  const session = redirect.headers.getSetCookie().find(c => c.startsWith("feedback_session=")).split(";")[0]
  assert.doesNotMatch(session, /test-only/)
  const signedIn = new Request(auth, { headers: { ...headers, cookie: session } })
  assert.deepEqual(await GET(signedIn).json(), { login: "reader", configured: true, site })
  assert.equal((await submit({ login: "other" }, site, session)).status, 401)
  assert.equal((await submit({}, site, session + "ab")).status, 401)
  assert.equal(fetch.mock.callCount(), 2)
  fetch.mock.resetCalls()
  fetch.mock.mockImplementation(async () => Response.json({ number: 42 }, { status: 201 }))
  const publish = fields => submit(fields, site, session)
  const result = await publish()
  assert.equal(result.status, 201)
  assert.deepEqual(await result.json(), { number: 42, url: "https://github.com/sirily11/hkust-new-alumni-app/issues/42" })
  const [url, request] = fetch.mock.calls[0].arguments
  assert.equal(url, "https://api.github.com/repos/sirily11/hkust-new-alumni-app/issues")
  assert.equal(request.method, "POST")
  assert.equal(request.headers.Authorization, "Bearer test-only")
  const { title, body } = JSON.parse(request.body)
  assert.match(title, /iPhone.*iPhone Duo.*US-06/)
  assert.ok(body.includes(site + "/zh-HK/stories#events"))
  assert.match(body, /    Improve the title\n    @someone/)
  assert.equal(body.match(/<img /g).length, 4)
  for (const screen of [8, 9]) {
    for (const dir of ["swift", "swift/iphone-duo"]) {
      assert.ok(body.includes(site + "/media/" + dir + "/screen" + screen + ".webp"))
    }
  }
  const second = { ...valid, storyId: 1, lang: "en", mode: "compare", screens: [3], feedback: "Improve contrast" }
  assert.equal((await publish({ items: [valid, second] })).status, 201)
  const comparison = JSON.parse(fetch.mock.calls[1].arguments[1].body)
  assert.match(comparison.title, /2 items/)
  assert.match(comparison.body, /US-06[\s\S]*Improve the title[\s\S]*US-01[\s\S]*Improve contrast/)
  assert.match(comparison.body, /Original.*Android · Foldable.*iOS · iPad/)
  assert.ok(comparison.body.includes("/media/kotlin/foldable/screen3.webp"))
  assert.ok(comparison.body.includes("/media/swift/ipad/screen3.webp"))
  fetch.mock.mockImplementation(async () => new Response("private details", { status: 403 }))
  const failure = await publish()
  assert.equal(failure.status, 403)
  assert.doesNotMatch(await failure.text(), /private details/)
  assert.equal((await publish()).status, 429)
  assert.equal(fetch.mock.callCount(), 3)
  assert.match(DELETE(signedIn).headers.get("set-cookie"), /Max-Age=0/)
  const now = Date.now()
  t.mock.method(Date, "now", () => now + 3601000)
  assert.equal((await publish()).status, 401)
})

test("short and long email drafts default to the support inbox", async t => {
  const original = process.env
  process.env = { ...original }
  t.after(() => { process.env = original })
  delete process.env.NEXT_PUBLIC_FEEDBACK_EMAIL
  const { feedbackDraft } = await import("../lib/feedback-issue.ts")
  for (const text of ["Feedback", "好".repeat(3000)]) {
    const draft = feedbackDraft(site, [{ ...valid, storyId: 1, lang: "en", mode: "ios", screens: [3], feedback: text }])
    assert.equal(draft.recipient, "support@rxlab.app")
    assert.equal(new URL(draft.email).pathname, draft.recipient)
  }
})

test("email and FlowcyCode preserve selected screenshots and literal feedback", async t => {
  const original = process.env
  process.env = { ...original, NEXT_PUBLIC_FEEDBACK_EMAIL: "feedback+app@example.org" }
  t.after(() => { process.env = original })
  const { feedbackDraft } = await import("../lib/feedback-issue.ts")
  const text = "C++ & 100% #1?\n意見 + emoji 🙂"
  const draft = feedbackDraft(site, [{ ...valid, storyId: 1, lang: "zh-HK", mode: "ios", screens: [3], feedback: text }])
  const mail = new URL(draft.email)
  assert.equal(mail.protocol, "mailto:")
  assert.equal(mail.pathname, "feedback+app@example.org")
  assert.match(mail.searchParams.get("subject"), /US-01/)
  assert.equal(mail.searchParams.get("body").replaceAll("\r\n", "\n"), draft.body)
  assert.ok(draft.body.includes(text))
  assert.ok(draft.body.includes(site + "/zh-HK/stories#onboarding"))
  assert.ok(draft.body.includes(site + "/media/swift/ipad/screen3.webp"))
  assert.doesNotMatch(draft.body, /screen1.webp|kotlin/)
  const chat = new URL(draft.flowcy)
  assert.equal(chat.protocol + "//" + chat.host, "rxcode://chat")
  assert.equal(chat.searchParams.get("git"), "https://github.com/sirily11/hkust-new-alumni-app.git")
  assert.ok(chat.searchParams.get("prompt").endsWith(draft.body))
  assert.ok(!chat.search.includes("+"))
  const long = feedbackDraft(site, [{ ...valid, storyId: 1, lang: "en", mode: "compare", screens: [3], feedback: "好".repeat(3000) }])
  assert.ok(long.copyBody)
  assert.ok(!new URL(long.email).searchParams.has("body"))
  assert.ok(new URL(long.flowcy).searchParams.get("prompt").includes("好".repeat(3000)))
})


test("email and FlowcyCode combine feedback with each item's own language, platform and screens", async () => {
  const { feedbackDraft } = await import("../lib/feedback-issue.ts")
  const second = { ...valid, storyId: 1, lang: "en", mode: "android", screens: [3], feedback: "Improve contrast" }
  const draft = feedbackDraft(site, [valid, second])
  for (const body of [new URL(draft.email).searchParams.get("body"), new URL(draft.flowcy).searchParams.get("prompt")]) {
    assert.match(body, /zh-HK\/stories#events[\s\S]*Improve the title[\s\S]*iphone-duo\/screen9.webp/)
    assert.match(body, /en\/stories#onboarding[\s\S]*Improve contrast[\s\S]*foldable\/screen3.webp/)
    assert.doesNotMatch(body, /foldable\/screen9.webp|iphone-duo\/screen3.webp/)
  }
})
