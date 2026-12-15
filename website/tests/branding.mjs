import assert from "node:assert/strict"
import { test } from "node:test"
import { chromium } from "playwright"

const baseURL = process.env.BASE_URL || "http://127.0.0.1:3178"

test("social cards follow the locale and public host", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL, userAgent: "Twitterbot/1.0" })
  for (const [path, locale, host] of [
    ["/en", "en_US", "localhost:4178"],
    ["/zh-HK/stories", "zh_HK", "alumni.example.org"],
    ["/zh-CN/migration", "zh_CN", "preview.example.org"],
  ]) {
    const origin = (host.startsWith("localhost") ? "http://" : "https://") + host
    await page.setExtraHTTPHeaders({ "x-forwarded-host": host })
    await page.goto(path, { waitUntil: "domcontentloaded" })
    const meta = name => page.locator(`head meta[property="${name}"], head meta[name="${name}"]`).getAttribute("content", { timeout: 3000 })
    assert.equal(await meta("og:site_name"), "Alumni Rethink")
    assert.equal(await meta("og:title"), await page.title())
    assert.equal(await meta("og:description"), await meta("description"))
    assert.equal(await meta("og:locale"), locale)
    assert.equal(await meta("og:url"), origin + path)
    assert.equal(await meta("og:image"), origin + "/alumni-rethink.png")
    assert.equal(await meta("twitter:card"), "summary_large_image")
    assert.equal(await meta("twitter:image"), await meta("og:image"))
  }
  await page.setExtraHTTPHeaders({})
  await page.goto("/en")
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), new URL("/en", baseURL).href)
  assert.equal(await page.locator(".brand").textContent(), "Alumni Rethink")
  assert.equal(await page.locator("nav .github").getAttribute("href"), "https://github.com/sirily11/hkust-new-alumni-app")
  for (const path of ["/favicon.ico", "/apple-icon.png", "/icon.png", "/alumni-rethink.png"]) {
    const response = await page.request.get(path)
    assert.equal(response.status(), 200)
    assert.match(response.headers()["content-type"], /^image\//)
  }
})
