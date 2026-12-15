import { savePreview } from "../scripts/preview.mjs"
import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

test("language picker changes the live film, voice and external captions", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178" })
  page.setDefaultTimeout(10000)
  const errors = [], requests = []
  page.on("pageerror", e => errors.push(e.message))
  page.on("request", request => requests.push(request.url()))
  async function capture(name, width, height) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.FILM_PREVIEWS) {
      await mkdir(process.env.FILM_PREVIEWS, { recursive: true })
      await savePreview(page, process.env.FILM_PREVIEWS + "/" + name + ".webp")
    }
  }

  await page.goto("/en", { waitUntil: "domcontentloaded" })
  const canvas = page.locator(".film-picture canvas[data-ready=true], .story-motion canvas[data-ready=true]")
  const firstFrame = () => canvas.evaluate(c => c.toDataURL("image/jpeg", .3))
  for (const [lang, phrase] of [["en", /graduat/i], ["zh-HK", "畢咗業"], ["zh-CN", "毕业"]]) {
    if (lang !== "en") await page.locator(".locale select").selectOption(lang)
    await page.waitForURL("**/" + lang)
    await canvas.waitFor()
    assert.equal(await page.locator("audio").getAttribute("src"), "/film/" + lang + ".m4a")
    assert.equal(await page.locator("track").getAttribute("src"), "/film/" + lang + ".vtt")
    const start = await firstFrame()
    await capture(lang + "-desktop", 1360, 900)
    await capture(lang + "-mobile", 390, 844)
    await page.locator(".film-toggle").click()
    await page.locator(".film-caption").filter({ hasText: phrase }).waitFor()
    assert.ok(start !== await firstFrame())
    await page.locator(".film-controls button").first().click()
    await page.waitForFunction(() => document.querySelector("audio").paused)
    const cc = page.locator(".film-controls button[aria-pressed]")
    await cc.click()
    assert.equal(await page.locator(".film-caption").count(), 0)
    await cc.click()
    const seekToLine = async pattern => {
      const time = await page.locator("audio").evaluate((audio, source) => {
        const cues = Array.from(audio.textTracks[0].cues)
        const cue = cues.find(item => new RegExp(source, "i").test(item.text))
        return (cue.startTime + cue.endTime) / 2
      }, pattern.source)
      await page.locator(".film-controls input").fill(String(Math.round(time * 20) / 20))
      await page.locator(".film-caption").filter({ hasText: pattern }).waitFor()
      await page.waitForFunction(() => !document.querySelector("audio").seeking)
    }
    await seekToLine(/Starbucks|星巴克|買杯咖啡/)
    await capture(lang + "-seek", 1360, 900)
    await seekToLine(/window seat|窗邊|靠窗/)
    await page.locator(".film-toggle").click()
    await page.waitForFunction(() => !document.querySelector("audio").paused)
    await capture(lang + "-ending", 1360, 900)
    await page.waitForFunction(() => document.querySelector("audio").ended)
    await page.locator(".film-toggle").click()
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio")
      return !audio.paused && audio.currentTime > 0 && audio.currentTime < 1
    })
  }
  assert.ok(!requests.some(url => url.endsWith(".mp4")))
  assert.ok(requests.some(url => url.endsWith("/renderer.wasm")))
  await page.goto("/zh-HK/stories", { waitUntil: "domcontentloaded" })
  await canvas.waitFor()
  assert.equal(await page.locator(".story-intro p").count(), 0)
  assert.equal(await page.locator("h1").innerText(), "新舊設計對比")
  assert.deepEqual(await page.locator(".locale option").allTextContents(), ["English", "繁體中文", "简体中文"])
  assert.equal(await page.locator(".locale .name").innerText(), "繁體中文")
  const preview = await firstFrame()
  await page.waitForTimeout(450)
  assert.ok(preview !== await firstFrame())
  await page.locator(".story-motion button").click()
  await capture("stories-desktop", 1360, 900)
  await capture("stories-mobile", 390, 844)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.locator(".locale select").selectOption("zh-CN")
  await page.waitForURL("**/zh-CN/stories")
  await canvas.waitFor()
  assert.equal(await page.locator("h1").innerText(), "新旧设计对比")
  assert.equal(await page.locator(".locale .short").innerText(), "简体")
  assert.equal(await page.locator(".story-motion button").getAttribute("aria-label"), "播放预览")
  assert.equal(await page.locator(".story").count(), 23)
  await capture("stories-cn", 390, 844)
  assert.ok(requests.some(url => url.endsWith("/media/story13.mp4")))
  assert.deepEqual(errors, [])
})
