import { savePreview } from "../scripts/preview.mjs"
import assert from "node:assert/strict"
import { test } from "node:test"
import { chromium } from "playwright"

test("Web Services and Path Advisor have separate chapters, media and galleries", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178", reducedMotion: "reduce" })
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.on("response", response => { if (response.status() >= 400) errors.push(response.url()) })
  const output = process.env.PREVIEWS
  for (const [lang, width, title] of [["en", 1440, "Path Advisor"], ["zh-HK", 390, "校園地圖"], ["zh-CN", 390, "校园地图"]]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
    await page.goto("/" + lang + "/stories#webviews")
    await page.evaluate(() => document.fonts.ready)
    const web = page.locator("#webviews")
    assert.equal(await web.locator(".step").count(), 2)
    assert.equal(await web.locator(".thumbnails button").count(), 4)
    await web.locator('video[src$="story17.mp4"]').waitFor()
    async function scrub(slug, step, count) {
      await page.locator("#" + slug + " .story-body").evaluate((body, [step, count]) => {
        const stage = body.querySelector(".stage")
        const offset = (body.offsetHeight - stage.offsetHeight) * (step + .6) / (count + 1)
        scrollTo({ top: scrollY + body.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top) + offset, behavior: "instant" })
      }, [step, count])
      await page.waitForFunction(([slug, step]) => {
        const canvases = [...document.querySelectorAll("#" + slug + " canvas[data-story]")]
        return canvases.length === 2 && canvases.every(c => c.dataset.ready === "true" && Math.floor(+c.dataset.frame / 90) === step)
      }, [slug, step])
    }
    await scrub("webviews", 0, 2)
    if (output && lang === "en") await savePreview(page, output + "/web-services.webp")
    if (width === 390) await page.locator(".chapter-bar select").selectOption("path-advisor")
    else await page.locator('.story-nav a[href="#path-advisor"]').click()
    await page.waitForURL("**/stories#path-advisor")
    const path = page.locator("#path-advisor")
    assert.equal(await path.locator("h2").innerText(), title)
    await path.locator(".stage img[data-story]").evaluate(img => img.decode())
    assert.equal(await path.locator(".stage img[data-story]").getAttribute("src"), "/media/screen6.webp")
    assert.deepEqual(await path.locator('.thumbnails img[data-display="iphone"]').evaluateAll(imgs => imgs.map(img => img.getAttribute("src"))),
      [61, 64, 62, 63].map(id => "/media/swift/screen" + id + ".webp"))
    for (let step = 0; step < 4; step++) await scrub("path-advisor", step, 4)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (output) await savePreview(page, output + "/story-" + lang + ".webp")
    await path.locator('[data-app="original"] .zoom').click()
    await page.locator("dialog[open] .viewer.frame img").evaluate(img => img.decode())
    await page.keyboard.press("Escape")
  }
  assert.deepEqual(errors, [])
})

test("queued feedback follows the screens when Web Services is split", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178" })
  await page.addInitScript(() => {
    const item = { lang: "en", mode: "ios", selected: { android: "phone", ios: "iphone" }, feedback: "Check contrast" }
    sessionStorage.setItem("story-feedback-queue:v1", JSON.stringify({ destination: "email", items: [
      { ...item, storyId: 17, screens: [37, 61, 64] },
      { ...item, storyId: 22, screens: [58] },
      { ...item, storyId: 22, screens: [63] },
    ] }))
  })
  await page.goto("/en/stories#path-advisor")
  await page.locator(".feedback-cart").click()
  const list = page.locator(".feedback-list")
  await list.waitFor()
  assert.deepEqual(await list.locator("strong").allTextContents(),
    ["University web services", "Path Advisor", "Ask Alumni", "Path Advisor"])
  assert.deepEqual(await list.locator("small").evaluateAll(rows => rows.map(row => row.textContent.split(" · ").at(-1))),
    ["#37", "#61, #64", "#58", "#63"])
})
