import { test } from "node:test"
import assert from "node:assert/strict"
import { POST } from "../app/api/story-feedback/route.ts"

const site = "https://alumni.example.org"
const valid = {
  storyId: 6, lang: "zh-HK", mode: "iphones", selected: { ios: "ipad", android: "foldable" },
  screens: [8, 9], feedback: "Improve the title\n@someone",
}

function submit(fields = {}, origin = site) {
  return POST(new Request(site + "/api/story-feedback", {
    method: "POST", headers: { origin, host: "alumni.example.org", "content-type": "application/json" },
    body: JSON.stringify({ ...valid, ...fields }),
  }))
}

test("rejects cross-site requests, invalid devices and screenshots outside the story", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error() })
  assert.equal((await submit({}, "https://other.example.org")).status, 403)
  for (const fields of [
    { storyId: 100 }, { mode: "unknown" }, { selected: { ios: "ipad", android: "other" } },
    { screens: [] }, { screens: [2] }, { screens: [9, 9] }, { feedback: "  " }, { feedback: "x".repeat(3001) },
  ]) assert.equal((await submit(fields)).status, 400)
  assert.equal(fetch.mock.callCount(), 0)
})

test("creates an issue with the selected screenshots and keeps server credentials private", async t => {
  const original = process.env
  process.env = { ...original, FEEDBACK_SITE_URL: site, GITHUB_TOKEN: "" }
  t.after(() => { process.env = original })
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ number: 42 }, { status: 201 }))
  assert.equal((await submit()).status, 503)
  assert.equal(fetch.mock.callCount(), 0)
  process.env.GITHUB_TOKEN = "test-only"
  const result = await submit()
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
      assert.ok(body.includes(site + "/media/" + dir + "/screen" + screen + ".png"))
    }
  }
  await submit({ mode: "compare" })
  const comparison = JSON.parse(fetch.mock.calls[1].arguments[1].body)
  assert.match(comparison.title, /Original.*Android · Foldable.*iOS · iPad/)
  assert.ok(comparison.body.includes("/media/kotlin/foldable/screen8.png"))
  assert.ok(comparison.body.includes("/media/swift/ipad/screen9.png"))
  fetch.mock.mockImplementation(async () => new Response("private details", { status: 403 }))
  const failure = await submit()
  assert.equal(failure.status, 502)
  assert.doesNotMatch(await failure.text(), /private details/)
  assert.equal((await submit()).status, 429)
  assert.equal(fetch.mock.callCount(), 3)
})
