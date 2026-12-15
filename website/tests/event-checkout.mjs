import { savePreview } from "../scripts/preview.mjs"
import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

test("Home announcement and event checkout use native screenshots in each language", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178", reducedMotion: "reduce" })
  const output = process.env.PREVIEWS
  if (output) await mkdir(output, { recursive: true })
  for (const locale of ["zh-CN", "zh-HK", "en"]) {
    await page.setViewportSize({ width: locale === "zh-HK" ? 390 : 1360, height: 960 })
    await page.goto("/" + locale + "/stories#events")
    const section = page.locator("#events")
    await section.locator(".stage").waitFor()
    const steps = section.locator(".step")
    assert.equal(await steps.count(), 5)
    assert.match(await steps.nth(2).innerText(), /Apple Pay.*Google Pay/)
    for (const [slug, index, original, native] of [
      ["home", 1, 7, 7], ["events", 5, 36, 36], ["events", 6, 36, 65], ["events", 7, 12, 12],
    ]) {
      await page.locator("#" + slug + " .thumbnails button").nth(index).click()
      const images = page.locator("dialog[open] .media-row img")
      await images.first().waitFor()
      const paths = await images.evaluateAll(async items => Promise.all(items.map(async image => {
        await image.decode()
        return image.getAttribute("src")
      })))
      assert.deepEqual(paths, ["/media/screen" + original + ".webp", "/media/kotlin/screen" + native + ".webp",
        "/media/swift/screen" + native + ".webp"])
      if (output) await savePreview(page, output + "/" + slug + "-" + locale + "-" + native + ".webp")
      await page.keyboard.press("Escape")
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
})
