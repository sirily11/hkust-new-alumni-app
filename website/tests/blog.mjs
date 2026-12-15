import { test } from "node:test"
import assert from "node:assert/strict"
import { chromium } from "playwright"
import { existsSync } from "node:fs"
import { mkdir } from "node:fs/promises"

const baseURL = process.env.BASE_URL || "http://127.0.0.1:3178"
const previews = process.env.PREVIEWS

test("post, story scroll, media and responsive layouts", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", e => errors.push(e.message))
  page.on("response", response => { if (response.status() >= 400) errors.push(response.url()) })
  async function capture(name, width, height, fullPage = false) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await Promise.all(Array.from(document.images, image => image.loading === "lazy" ? null : image.decode()))
    })
    if (previews) {
      await mkdir(previews, { recursive: true })
      await page.screenshot({ path: previews + "/" + name + ".png", animations: "disabled", fullPage })
    }
    assert.equal(await page.locator("header.site").count(), 1)
    assert.equal(await page.locator("header.site").evaluate(el => getComputedStyle(el).position), "sticky")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  }

  async function checkPost(lang, heading) {
    const article = page.locator("main article")
    assert.equal(await article.locator(".prose h2").first().textContent(), heading)
    assert.equal(await page.title(), await article.locator("h1").textContent() + " · Alumni Lab")
    assert.equal(await page.locator('meta[name="description"]').getAttribute("content"), await article.locator(".dek").textContent())
    for (const path of ["migration", "stories", "stories#ecard"]) {
      assert.equal(await article.locator(`.prose a[href="/${lang}/${path}"]`).count(), 1)
    }
  }

  async function storyState(slug) {
    return page.evaluate(slug => {
      const section = document.getElementById(slug)
      return {
        time: section.querySelector("video").currentTime,
        step: [...section.querySelectorAll(".step")].findIndex(step => step.classList.contains("on")),
      }
    }, slug)
  }

  // The single post
  await page.goto("/")
  await page.waitForURL("**/en")
  await checkPost("en", "At the campus gate")
  await capture("desktop", 1440, 1000, true)
  await capture("mobile", 390, 844, true)
  await capture("tablet", 768, 900, true)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole("button", { name: "Watch demo" }).click()
  const selector = page.locator("dialog[open] select")
  await page.waitForFunction(() => document.querySelector("dialog[open] video")?.currentTime > .15)
  assert.equal(await selector.locator("option").count(), 20)
  for (let i = 0; i < 20; i++) {
    await selector.selectOption(String(i))
    await page.waitForFunction(id => {
      const v = document.querySelector("dialog[open] video")
      return v.src.endsWith("story" + id + ".mp4") && v.currentTime > 0
    }, i + 1)
  }
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Screenshots" }).click()
  assert.equal(await selector.locator("option").count(), 47)
  await selector.selectOption("0")
  await page.getByRole("button", { name: "Previous" }).click()
  assert.equal(await selector.inputValue(), "46")
  await page.getByRole("button", { name: "Close", exact: true }).click()

  // Companion pages
  await page.getByRole("link", { name: "migration guide" }).click()
  await page.waitForURL("**/en/migration")
  await capture("migration", 1280, 1000)
  const old = await page.request.get("/en/stories/events", { maxRedirects: 0 })
  assert.equal(old.headers().location, "/en/stories#events")

  // All stories on one page, scrubbed by scroll
  await page.locator("nav.site-nav a", { hasText: "User stories" }).click()
  await page.waitForURL("**/en/stories")
  assert.equal(await page.locator(".story").count(), 20)
  assert.equal(await page.locator(".story-nav a").count(), 20)
  await capture("stories", 1280, 900)
  await page.locator('.story-nav a[href="#events"]').click()
  await page.waitForFunction(() => document.querySelector(".story-nav a[aria-current]")?.getAttribute("href") === "#events")
  const body = await page.locator("#events .story-body").evaluate(el => el.getBoundingClientRect().top + scrollY)
  const states = []
  for (const offset of [0, 600, 1200]) {
    await page.evaluate(y => scrollTo({ top: y, behavior: "instant" }), body - 120 + offset)
    await page.waitForFunction(() => document.querySelector("#events video").readyState >= 2)
    await page.waitForTimeout(700)
    states.push(await storyState("events"))
  }
  assert.ok(states[0].time < states[1].time && states[1].time < states[2].time, JSON.stringify(states))
  assert.ok(states[0].step < states[2].step, JSON.stringify(states))
  // The story title has moved into the pinned stage above the step.
  assert.equal(await page.locator("#events .stage-title strong").evaluate(el => getComputedStyle(el).opacity), "1")
  await capture("story-scroll", 1280, 900)
  await page.locator("#events .zoom").first().click()
  const still = page.locator("dialog[open] .frame img")
  assert.match(await still.getAttribute("src"), /^data:image\/jpeg/)
  await still.evaluate(img => img.decode())
  assert.match(await page.locator("dialog[open] .frame-title span").textContent(), /Step \d \/ 4/)
  await capture("story-frame", 1280, 900)
  await page.keyboard.press("Escape")
  await page.locator("#events .thumbnails button").first().click()
  await page.locator("dialog[open] img").first().evaluate(img => img.decode())
  const gallery = page.locator("dialog[open]")
  const kotlin = existsSync("../docs/kotlin/story20.mp4")
  const appCount = kotlin ? 3 : 2
  assert.equal(await gallery.locator("img").count(), appCount)
  if (kotlin) {
    await gallery.getByRole("button", { name: "Kotlin" }).click()
    assert.match(await gallery.locator("img").getAttribute("src"), /kotlin\/screen6.png$/)
  } else {
    assert.ok(await gallery.getByRole("button", { name: "Kotlin" }).isDisabled())
  }
  await gallery.getByRole("button", { name: "Swift" }).click()
  assert.match(await gallery.locator("img").getAttribute("src"), /swift\/screen6.png$/)
  await gallery.getByRole("button", { name: "Side by side" }).click()
  await gallery.locator("img").evaluateAll(images => Promise.all(images.map(img => img.decode())))
  await capture("comparison", 1440, 1000)
  await capture("comparison-mobile", 390, 844)
  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 1280, height: 900 })
  const stage = page.locator("#events .stage")
  for (const mode of ["Original", ...(kotlin ? ["Kotlin"] : []), "Swift", "Side by side"]) {
    await stage.getByRole("button", { name: mode, exact: true }).click()
    const count = mode === "Side by side" ? appCount : 1
    assert.equal(await stage.locator("video").count(), count)
    await page.waitForFunction(() => [...document.querySelectorAll("#events .stage video")].every(v => v.readyState >= 2))
    if (count === 1) assert.equal(await stage.locator(".device").getAttribute("data-app"), mode.toLowerCase())
  }
  await stage.locator(".play-story").click()
  await page.waitForFunction(() => [...document.querySelectorAll("#events .stage video")].every(v => !v.paused && v.currentTime > .15))

  // Mobile: chapter bar jumps between stories
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator(".chapter-bar select").selectOption("ecard")
  await page.waitForFunction(() => {
    // The story lands just below the sticky header and chapter bar.
    const top = document.getElementById("ecard").getBoundingClientRect().top
    return top > 0 && top < 160
  })
  await page.evaluate(() => scrollBy({ top: 500, behavior: "instant" }))
  await page.waitForFunction(() => document.querySelector("#ecard video").currentTime > 0)
  assert.equal(await page.locator(".chapter-bar strong").textContent(), "Using the Alumni eCard")
  await capture("mobile-stories", 390, 844)

  await page.locator(".locale select").selectOption("zh-HK")
  await page.waitForURL("**/zh-HK/stories#ecard")
  assert.equal(await page.locator("#events h2").textContent(), "活動報名")
  // Scrolled: the header minimizes to tabs and language only.
  await page.waitForSelector("header.site[data-mini]")
  await page.locator(".brand").waitFor({ state: "hidden" })
  assert.equal(await page.locator(".brand").isVisible(), false)
  assert.equal(await page.locator(".menu").isVisible(), false)
  await page.locator("nav.site-nav a").first().click()
  await page.waitForURL("**/zh-HK")
  await checkPost("zh-HK", "在校門前")
  await capture("chinese", 1280, 960)
  await page.locator(".tools button").first().click()
  await page.waitForSelector("html[data-theme=dark]")
  await capture("dark", 390, 844)
  assert.deepEqual(errors, [])
})
