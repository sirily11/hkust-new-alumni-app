import { savePreview } from "../scripts/preview.mjs"
import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

test("Wallet comparison uses the original eCard and four native preview steps", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178",
    viewport: { width: 1360, height: 960 }, reducedMotion: "reduce" })
  const errors = []
  page.on("pageerror", e => errors.push(e.message))
  page.on("response", r => { if (r.status() >= 400) errors.push(r.url()) })
  const previews = process.env.PREVIEWS
  if (previews) await mkdir(previews, { recursive: true })
  const section = page.locator("#wallet")
  for (const [locale, width] of [["en", 1360], ["zh-HK", 390], ["zh-CN", 390]]) {
    await page.setViewportSize({ width, height: 960 })
    await page.goto("/" + locale + "/stories#wallet")
    await section.locator(".stage").waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await section.locator(".step").count(), 4)
    for (const step of [0, 1, 2, 3]) {
      await section.locator(".story-body").evaluate((el, i) => {
        const stage = el.querySelector(".stage")
        const offset = (el.offsetHeight - stage.offsetHeight) / 5 * (i + .6)
        scrollTo({ top: scrollY + el.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top) + offset, behavior: "instant" })
      }, step)
      await page.waitForFunction(i => {
        const list = [...document.querySelectorAll("#wallet canvas[data-story]")]
        return list.length === 2 && list.every(c => c.dataset.ready === "true" && Math.floor(+c.dataset.frame / 90) === i)
      }, step, { timeout: 12000 })
      if (previews && step === 2) await savePreview(page, previews + "/comparison-" + locale + ".webp")
    }
    assert.match(await section.locator("video").getAttribute("src"), /story13\.mp4$/)
    await section.locator(".zoom").last().click()
    await page.locator("dialog[open] .frame img").waitFor()
    await page.keyboard.press("Escape")
    await section.locator(".wallet-example img").evaluate(img => img.decode())
    if (previews && locale === "en") await savePreview(section.locator(".wallet-entry"), previews + "/entry.webp")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.deepEqual(errors, [])
})
