import { savePreview } from "../scripts/preview.mjs"
import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

test("Ask Alumni shows the voice review, result and event destination in all locales", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178", reducedMotion: "reduce" })
  const errors = []
  page.on("pageerror", e => errors.push(e.message))
  page.on("response", r => { if (r.status() >= 400) errors.push(r.url()) })
  const output = process.env.PREVIEWS
  if (output) await mkdir(output, { recursive: true })
  const section = page.locator("#ask-alumni")
  for (const [locale, width, title] of [["en", 1360, "Ask Alumni"], ["zh-HK", 390, "校友助理"], ["zh-CN", 390, "校友助手"]]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
    await page.goto("/" + locale + "/stories#ask-alumni")
    await section.locator(".stage").waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await section.locator("h2").innerText(), title)
    assert.equal(await section.locator(".step").count(), 7)
    for (const engine of ["Apple Intelligence", "Google AICore", "Gemini Nano"]) {
      assert.ok((await section.locator(".goal").innerText()).includes(engine))
    }
    for (let step = 0; step < 7; step++) {
      await section.locator(".story-body").evaluate((body, step) => {
        const stage = body.querySelector(".stage")
        const offset = (body.offsetHeight - stage.offsetHeight) / 8 * (step + .6)
        scrollTo({ top: scrollY + body.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top) + offset, behavior: "instant" })
      }, step)
      await page.waitForFunction(i => {
        const canvases = [...document.querySelectorAll("#ask-alumni canvas[data-story]")]
        const video = document.querySelector("#ask-alumni video")
        return video.readyState >= 2 && !video.seeking && canvases.length === 2 &&
          canvases.every(c => c.dataset.ready === "true" && Math.floor(+c.dataset.frame / 90) === i)
      }, step, { timeout: 15000 })
      if (output && (step === 5 || ([2, 3, 4].includes(step) && locale === "en"))) {
        await savePreview(page, output + "/ask-" + locale + "-" + step + ".webp")
      }
    }
    assert.match(await section.locator("video").getAttribute("src"), /story23\.mp4$/)
    for (const [i, id] of [55, 56, 66, 67, 57, 58].entries()) {
      await section.locator(".thumbnails button").nth(i).click()
      const paths = await page.locator("dialog[open] .media-row img").evaluateAll(images => images.map(img => img.getAttribute("src")))
      assert.deepEqual(paths.slice(1), ["/media/kotlin/screen" + id + ".webp", "/media/swift/screen" + id + ".webp"])
      await page.keyboard.press("Escape")
    }
    await section.locator(".thumbnails button").last().click()
    const images = page.locator("dialog[open] .media-row img")
    assert.equal(await images.count(), 3)
    for (const img of await images.all()) {
      assert.match(await img.getAttribute("src"), /screen9\.webp$/)
      await img.evaluate(el => el.decode())
    }
    await page.keyboard.press("Escape")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.deepEqual(errors, [])
})
