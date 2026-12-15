import { savePreview } from "../scripts/preview.mjs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile, mkdir } from "node:fs/promises"
import { chromium } from "playwright"
import { media } from "../lib/comparison.ts"

test("transit routes provide ordered stops in both campus directions", async () => {
  const routes = JSON.parse(await readFile(new URL("../../docs/assets/transit.json", import.meta.url)))
  for (const inbound of [false, true]) {
    const lines = routes.filter(line => line.inbound === inbound)
    assert.deepEqual(new Set(lines.map(line => line.code)), new Set(["11", "11M", "12", "792M"]))
    for (const line of lines) {
      assert.ok(line.stops.length > 1)
      assert.match(line.stops.at(inbound ? -1 : 0).name, /^HKUST /)
      assert.ok([1, 2].includes(line.direction))
      for (const stop of line.stops) {
        assert.match(stop.id, line.route === 0 ? /^0\d{5}$/ : /^\d{8}$/)
        assert.ok(stop.lat > 22 && stop.lat < 23 && stop.lng > 114 && stop.lng < 115)
      }
    }
  }
  assert.equal(media("original", "screen59.webp"), "/media/screen13.webp")
})

test("tapping 11M expands both native previews and the back button restores the list", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 },
    baseURL: process.env.BASE_URL || "http://127.0.0.1:3178" })
  page.setDefaultTimeout(15000)
  await page.goto("/zh-CN/stories#transit")
  await page.locator("#transit .stage canvas[data-ready=true]").first().waitFor()
  const stage = page.locator("#transit .stage")
  await stage.evaluate(stage => {
    const body = stage.closest(".story-body")
    scrollBy({ top: body.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top)
      + (body.offsetHeight - stage.offsetHeight) * 1.5 / 4, behavior: "instant" })
  })
  async function check(frame, name) {
    await page.waitForFunction(frame => {
      const canvases = [...document.querySelectorAll("#transit .stage canvas")]
      return canvases.length === 2 && canvases.every(canvas => Math.abs(Number(canvas.dataset.frame) - frame) <= 2)
    }, frame)
    if (process.env.PREVIEWS) {
      await mkdir(process.env.PREVIEWS, { recursive: true })
      await page.mouse.move(0, 0)
      await savePreview(stage, process.env.PREVIEWS + "/transit-" + name + ".webp", { animations: "disabled" })
    }
  }
  await check(135, "overview")
  await stage.locator('[data-app="android"] .transit-route').click()
  await check(194, "expanded")
  await stage.locator('[data-app="ios"] .transit-back').click()
  await check(135, "returned")
})
