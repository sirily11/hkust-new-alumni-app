import { savePreview } from "../scripts/preview.mjs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { chromium } from "playwright"
import { mkdir } from "node:fs/promises"

const baseURL = process.env.BASE_URL || "http://127.0.0.1:3178"
const previews = process.env.PREVIEWS

test("post, story scroll, media and responsive layouts", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL })
  page.setDefaultTimeout(5000)
  const errors = []
  async function playingVideo(container, id) {
    await page.waitForFunction(([container, id]) => {
      const video = document.querySelector(container + " video[data-device=original]")
      return video?.currentSrc.endsWith("/media/story" + id + ".mp4") &&
        video.readyState >= 2 && !video.paused && video.currentTime > .1
    }, [container, id])
  }
  async function synced(container, devices) {
    await page.waitForFunction(([container, devices]) => {
      const canvases = [...document.querySelectorAll(container + " canvas[data-story]")]
      return canvases.length === devices.length && canvases.every((c, i) =>
        c.dataset.device === devices[i] && c.dataset.ready === "true" &&
        +c.dataset.frame > 0 && c.dataset.frame === canvases[0].dataset.frame)
    }, [container, devices])
  }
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
      await savePreview(page, previews + "/" + name + ".webp", { animations: "disabled", fullPage })
    }
    assert.equal(await page.locator("header.site").count(), 1)
    assert.equal(await page.locator("header.site").evaluate(el => getComputedStyle(el).position), "sticky")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  }

  async function checkPost(lang, heading) {
    const article = page.locator("main article")
    assert.equal(await article.locator(".prose h2").first().textContent(), heading)
    assert.equal(await page.title(), await article.locator("h1").textContent() + " · Alumni Rethink")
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
  const selector = page.locator("dialog[open] .viewer-nav select")
  await playingVideo("dialog[open]", 5)
  await page.waitForFunction(() => document.querySelector("dialog[open] video").currentTime > 2)
  await capture("original-demo-desktop", 1280, 900)
  await capture("original-demo-mobile", 390, 844)
  await page.setViewportSize({ width: 1280, height: 900 })
  assert.equal(await selector.locator("option").count(), 23)
  for (let i = 0; i < 20; i++) {
    await selector.selectOption(String(i))
    await playingVideo("dialog[open]", i + 1)
    const title = (await selector.locator("option:checked").innerText()).replace(/^\d+\. /, "")
    assert.ok((await page.locator("dialog[open] video").getAttribute("aria-label")).startsWith(title))
  }
  const viewer = page.locator("dialog[open]")
  const device = viewer.getByRole("combobox", { name: "iOS device" })
  async function comparePhones(container, name = "Compare iPhones") {
    const menu = container.getByRole("button", { name: "More comparisons" })
    const option = container.getByRole("button", { name })
    assert.equal(await option.isVisible(), false)
    await menu.click()
    await option.click()
    assert.equal(await menu.getAttribute("aria-expanded"), "false")
    assert.equal(await menu.getAttribute("aria-pressed"), "true")
  }
  const slider = viewer.getByRole("slider")
  const end = Number(await slider.getAttribute("max"))
  await slider.fill(String(end - 6))
  await viewer.getByRole("button", { name: "Play", exact: true }).click()
  await page.waitForFunction(() => {
    const input = document.querySelector("dialog[open] input")
    return input.value === input.max && document.querySelector("dialog[open] video").paused
  })
  await viewer.getByRole("button", { name: "Play", exact: true }).click()
  await playingVideo("dialog[open]", 20)
  await viewer.getByRole("button", { name: "Side by side", exact: true }).click()
  await playingVideo("dialog[open]", 20)
  await viewer.getByRole("slider").fill("120")
  await page.waitForFunction(() => {
    const video = document.querySelector("dialog[open] video")
    const max = Number(document.querySelector("dialog[open] input").max)
    return video.paused && !video.seeking && Math.abs(video.currentTime / video.duration - 120 / max) < .01 &&
      [...document.querySelectorAll("dialog[open] canvas")].every(c => c.dataset.frame === "120")
  })
  await viewer.getByRole("button", { name: "Play", exact: true }).click()
  await comparePhones(viewer, "Compare Android devices")
  await synced("dialog[open]", ["phone", "foldable"])
  await comparePhones(viewer)
  await synced("dialog[open]", ["iphone", "iphone-duo"])
  await viewer.getByRole("button", { name: "Pause" }).click()
  await viewer.getByRole("slider").fill("120")
  await page.waitForFunction(() => [...document.querySelectorAll("dialog[open] canvas")].every(c => c.dataset.frame === "120"))
  await viewer.getByRole("button", { name: "iOS", exact: true }).click()
  await device.selectOption("iphone-duo")
  await synced("dialog[open]", ["iphone-duo"])
  assert.equal(await viewer.locator("canvas").getAttribute("data-frame"), "120")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Screenshots" }).click()
  assert.equal(await selector.locator("option").count(), 50)
  await viewer.getByRole("button", { name: "iOS", exact: true }).click()
  assert.equal(await device.inputValue(), "iphone-duo")
  assert.deepEqual(await device.locator("option").allTextContents(), ["iPhone", "iPhone Duo", "iPad"])
  await comparePhones(viewer)
  const pair = ["/media/swift/screen6.webp", "/media/swift/iphone-duo/screen6.webp"]
  assert.deepEqual(await viewer.locator("img").evaluateAll(images => images.map(img => img.getAttribute("src"))), pair)
  assert.deepEqual(await viewer.locator("figcaption").allTextContents(), ["iPhone", "iPhone Duo"])
  for (const [width, height] of [[1280, 900], [390, 844], [320, 640]]) {
    await capture("iphones-" + width, width, height)
    assert.ok(await viewer.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight))
    const [left, right] = await viewer.locator("img").evaluateAll(images => images.map(img => img.getBoundingClientRect()))
    assert.ok(left.right < right.left && left.top === right.top && left.height === right.height)
  }
  await viewer.getByRole("button", { name: "iOS", exact: true }).click()
  assert.equal(await device.inputValue(), "iphone-duo")
  for (const model of ["iphone-duo", "ipad", "iphone"]) {
    await device.selectOption(model)
    const image = viewer.locator("img")
    await image.evaluate(img => img.decode())
    assert.equal(await image.getAttribute("src"), "/media/swift/" + (model === "iphone" ? "" : model + "/") + "screen6.webp")
    await capture(model, 1280, 900)
    await capture(model + "-mobile", 390, 844)
    assert.ok(await viewer.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight))
  }
  await viewer.getByRole("button", { name: "Android", exact: true }).click()
  const android = viewer.getByLabel("Android device", { exact: true })
  assert.deepEqual(await android.locator("option").allTextContents(), ["Pixel 6", "Foldable"])
  await android.selectOption("foldable")
  await capture("foldable-mobile", 390, 844)
  assert.equal(await viewer.locator("img").getAttribute("src"), "/media/kotlin/foldable/screen6.webp")
  await comparePhones(viewer, "Compare Android devices")
  const androidPair = ["/media/kotlin/screen6.webp", "/media/kotlin/foldable/screen6.webp"]
  assert.deepEqual(await viewer.locator("img").evaluateAll(images => images.map(img => img.getAttribute("src"))), androidPair)
  assert.deepEqual(await viewer.locator("figcaption").allTextContents(), ["Pixel 6", "Foldable"])
  for (const [width, height] of [[320, 640], [390, 844], [1280, 900]]) {
    await capture("android-pair-" + width, width, height)
    assert.ok(await viewer.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight))
    const [left, right] = await viewer.locator("img").evaluateAll(images => images.map(img => img.getBoundingClientRect()))
    assert.ok(left.right < right.left && left.top === right.top && left.height === right.height)
  }
  await viewer.getByRole("button", { name: "Side by side", exact: true }).click()
  assert.equal(await android.inputValue(), "foldable")
  await device.selectOption("iphone-duo")
  assert.equal(await viewer.locator("img").nth(1).getAttribute("src"), androidPair[1])
  await capture("foldable-comparison", 1280, 900)
  await capture("foldable-comparison-mobile", 390, 844)
  await android.selectOption("phone")
  await device.selectOption("iphone")
  await page.setViewportSize({ width: 1280, height: 900 })
  await selector.selectOption("0")
  await page.getByRole("button", { name: "Previous" }).click()
  assert.equal(await selector.inputValue(), "49")
  await page.getByRole("button", { name: "Close", exact: true }).click()

  // Companion pages
  await page.getByRole("link", { name: "migration guide" }).click()
  await page.waitForURL("**/en/migration")
  await capture("migration", 1280, 1000)
  const old = await page.request.get("/en/stories/events", { maxRedirects: 0 })
  assert.equal(old.headers().location, "/en/stories#events")

  // All stories on one page, scrubbed by scroll
  await page.locator("nav.site-nav a", { hasText: "Comparison" }).click()
  await page.waitForURL("**/en/stories")
  assert.equal(await page.locator(".story").count(), 23)
  assert.equal(await page.locator(".story-nav a").count(), 23)
  await capture("stories", 1280, 900)
  await page.locator('.story-nav a[href="#events"]').click()
  await page.waitForFunction(() => document.querySelector(".story-nav a[aria-current]")?.getAttribute("href") === "#events")
  const body = await page.locator("#events .story-body").evaluate(el => el.getBoundingClientRect().top + scrollY)
  const states = []
  const images = []
  for (const offset of [0, 600, 1200]) {
    await page.evaluate(y => scrollTo({ top: y, behavior: "instant" }), body - 120 + offset)
    await page.waitForFunction(() => document.querySelector("#events canvas")?.dataset.ready === "true")
    await page.waitForTimeout(700)
    states.push(await storyState("events"))
    images.push(await page.locator("#events [data-story]").evaluateAll(displays =>
      displays.map(display => {
        if (display instanceof HTMLCanvasElement) return display.toDataURL("image/jpeg", .3)
        const canvas = document.createElement("canvas")
        canvas.getContext("2d").drawImage(display, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL("image/jpeg", .3)
      })))
  }
  assert.equal(images[0].length, 3)
  for (let i = 0; i < 3; i++) assert.ok(images[0][i] !== images[2][i], "Frozen comparison " + i)
  assert.ok(states[0].time < states[1].time && states[1].time < states[2].time, JSON.stringify(states))
  assert.ok(states[0].step < states[2].step, JSON.stringify(states))
  // The story title has moved into the pinned stage above the step.
  assert.equal(await page.locator("#events .stage-title strong").evaluate(el => getComputedStyle(el).opacity), "1")
  await capture("story-scroll", 1280, 900)
  await page.locator("#events .zoom").first().click()
  const still = page.locator("dialog[open] .frame img")
  assert.match(await still.getAttribute("src"), /^data:image\/jpeg/)
  await still.evaluate(img => img.decode())
  assert.match(await page.locator("dialog[open] .frame-title span").textContent(), /Step \d \/ 5/)
  await capture("story-frame", 1280, 900)
  await page.keyboard.press("Escape")
  // The final frame stays pinned even with a quarter screen left to scroll.
  await page.locator("#events .stage").evaluate(stage => {
    const remaining = stage.parentElement.getBoundingClientRect().bottom - stage.getBoundingClientRect().bottom
    scrollBy({ top: remaining - innerHeight / 4, behavior: "instant" })
  })
  await page.waitForFunction(() => {
    const story = document.getElementById("events")
    const stage = story.querySelector(".stage")
    return Number(story.style.getPropertyValue("--p")) === 1
      && Math.abs(stage.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top)) < 1
      && [...stage.querySelectorAll("canvas")].every(c => c.dataset.frame === "449")
  })

  await page.locator("#events .thumbnails button").first().click()
  await page.locator("dialog[open] img").first().evaluate(img => img.decode())
  assert.equal(await viewer.locator("img").count(), 3)
  await viewer.getByRole("button", { name: "Android", exact: true }).click()
  assert.equal(await viewer.locator("img").getAttribute("src"), "/media/kotlin/screen6.webp")
  await viewer.locator("img").evaluate(img => img.decode())
  await viewer.getByRole("button", { name: "iOS", exact: true }).click()
  assert.match(await viewer.locator("img").getAttribute("src"), /swift\/screen6.webp$/)
  await viewer.getByRole("button", { name: "Side by side", exact: true }).click()
  await viewer.locator("img").evaluateAll(images => Promise.all(images.map(img => img.decode())))
  await capture("comparison", 1440, 1000)
  await capture("comparison-mobile", 390, 844)
  await device.selectOption("iphone-duo")
  const iosImage = viewer.locator("img").last()
  await iosImage.evaluate(img => img.decode())
  assert.equal(await iosImage.getAttribute("src"), "/media/swift/iphone-duo/screen6.webp")
  await capture("comparison-duo-mobile", 390, 844)
  await capture("comparison-duo", 1440, 1000)
  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 1280, height: 900 })
  const stage = page.locator("#events .stage")
  assert.equal(await stage.getByLabel("iOS device").inputValue(), "iphone-duo")
  await stage.getByLabel("Android device").selectOption("foldable")
  assert.equal(await stage.getByLabel("iOS device").inputValue(), "iphone-duo")
  await page.waitForFunction(() => document.querySelector("#events canvas[data-device=foldable][data-ready=true]"))
  await stage.getByRole("button", { name: "Pixel 6 and Foldable side by side" }).click()
  await synced("#events", ["phone", "foldable"])
  const androidThumb = page.locator("#events .thumbnails button").first()
  assert.deepEqual(await androidThumb.locator("img").evaluateAll(images => images.map(img => img.getAttribute("src"))), androidPair)
  await capture("android-pair-story", 1280, 900)
  await stage.getByRole("button", { name: /feedback/i }).click()
  await stage.getByRole("button", { name: "GitHub issue" }).click()
  assert.equal(await viewer.locator("select option:checked").innerText(), "Compare Android devices")
  await page.keyboard.press("Escape")
  await androidThumb.click()
  assert.deepEqual(await viewer.locator("img").evaluateAll(images => images.map(img => img.getAttribute("src"))), androidPair)
  await page.keyboard.press("Escape")
  await comparePhones(stage)
  await synced("#events", ["iphone", "iphone-duo"])
  const thumb = page.locator("#events .thumbnails button").first()
  assert.deepEqual(await thumb.locator("img").evaluateAll(images => images.map(img => img.getAttribute("src"))), pair)
  await capture("iphones-story", 1280, 900)
  await stage.getByRole("button", { name: "Play together" }).click()
  await stage.getByRole("button", { name: "Pause", exact: true }).waitFor()
  await page.waitForFunction(() => [...document.querySelectorAll("#events .stage canvas")].every(c => +c.dataset.frame > 4 && +c.dataset.frame < 440))
  await stage.locator(".play-story").click()
  await thumb.click()
  assert.equal(await viewer.getByRole("button", { name: "More comparisons" }).getAttribute("aria-pressed"), "true")
  await page.keyboard.press("Escape")
  for (const mode of ["Original", "Android", "iOS", "Side by side"]) {
    await stage.getByRole("button", { name: mode, exact: true }).click()
    const count = mode === "Side by side" ? 3 : 1
    assert.equal(await stage.locator("[data-story]").count(), count)
    assert.equal(await stage.locator("video").count(), mode === "Original" || count === 3 ? 1 : 0)
    await page.waitForFunction(() => [...document.querySelectorAll("#events .stage canvas")].every(c => c.dataset.ready === "true"))
    if (count === 1) assert.equal(await stage.locator(".device").getAttribute("data-app"), mode.toLowerCase())
  }
  const stageDevice = stage.getByLabel("iOS device")
  for (const model of ["ipad", "iphone-duo"]) {
    await stageDevice.selectOption(model)
    await stage.locator("canvas[data-device=" + model + "][data-ready=true]").waitFor()
    assert.equal(await thumb.locator("img").last().getAttribute("src"),
      "/media/swift/" + model + "/screen6.webp")
    await capture("events-" + model, 1280, 900)
  }
  await stage.locator(".play-story").click()
  await stage.getByRole("button", { name: "Pause", exact: true }).waitFor()
  await page.waitForFunction(() => [...document.querySelectorAll("#events .stage canvas")].every(c => +c.dataset.frame > 4 && +c.dataset.frame < 440))

  await playingVideo("#events", 6)

  // Mobile: chapter bar jumps between stories
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator(".chapter-bar select").selectOption("ecard")
  await page.waitForFunction(() => {
    // The story lands just below the sticky header and chapter bar.
    const top = document.getElementById("ecard").getBoundingClientRect().top
    return top > 0 && top < 160
  })
  await page.evaluate(() => scrollBy({ top: 500, behavior: "instant" }))
  await page.waitForFunction(() => Number(document.querySelector("#ecard canvas").dataset.frame) > 0)
  assert.equal(await page.locator(".chapter-bar strong").textContent(), "Using the Alumni eCard")
  assert.equal(await page.locator("#ecard .stage").getByLabel("iOS device").inputValue(), "iphone-duo")
  await capture("mobile-stories", 390, 844)
  const mobileStage = page.locator("#ecard .stage")
  assert.equal(await mobileStage.getByLabel("Android device").inputValue(), "foldable")
  await comparePhones(mobileStage, "Compare Android devices")
  await synced("#ecard", ["phone", "foldable"])
  await capture("android-pair-story-mobile", 390, 844)
  assert.ok(await mobileStage.evaluate(el => el.scrollWidth <= el.clientWidth))
  await comparePhones(mobileStage)
  await synced("#ecard", ["iphone", "iphone-duo"])
  await capture("iphones-story-mobile", 390, 844)
  assert.ok(await mobileStage.evaluate(el => el.scrollWidth <= el.clientWidth))
  await mobileStage.getByRole("button", { name: /iPhone Duo/ }).click()
  assert.match(await viewer.getAttribute("aria-label"), /iPhone Duo/)
  await page.keyboard.press("Escape")

  await page.locator(".locale select").selectOption("zh-HK")
  await page.waitForURL("**/zh-HK/stories#ecard")
  assert.equal(await page.locator('.stage .mode-picker button:enabled', { hasText: "Android" }).count(), 23)
  assert.equal(await page.locator(".stage [data-story][data-device=original]").count(), 23)
  assert.equal(await page.locator("#events h2").textContent(), "活動報名")
  assert.equal(await page.locator("#events .stage").getByLabel("iOS 裝置").inputValue(), "iphone")
  assert.equal(await page.locator("#events .stage").getByRole("button", { name: "更多比較" }).count(), 1)
  assert.equal(await page.locator("#events .stage").getByLabel("Android 裝置").inputValue(), "phone")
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

test("sidebar jumps and reloads skip intervening walkthroughs", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 940 } })
  await page.addInitScript(() => {
    window.positions = []
    addEventListener("scroll", () => window.positions.push(scrollY))
  })
  await page.goto("/en/stories#onboarding")
  await page.locator("#onboarding canvas[data-ready=true]").first().waitFor()
  await page.evaluate(() => { window.positions = [] })
  await page.locator('.story-nav a[href="#ask-alumni"]').click()
  await page.locator('.story-nav a[href="#ask-alumni"][aria-current]').waitFor()
  assert.equal(new URL(page.url()).hash, "#ask-alumni")
  const landed = await page.evaluate(() => scrollY)
  assert.ok(await page.evaluate(y => window.positions.every(p => Math.abs(p - y) < innerHeight), landed))
  assert.ok(await page.locator("#ask-alumni .eyebrow").evaluate(el =>
    el.getBoundingClientRect().top >= document.querySelector("header.site").getBoundingClientRect().bottom))

  await page.evaluate(() => scrollBy({ top: innerHeight, behavior: "instant" }))
  await page.waitForFunction(() => Number(document.querySelector("#ask-alumni canvas").dataset.frame) > 0)
  const reading = await page.evaluate(() => scrollY)
  await page.reload()
  await page.waitForFunction(() => Number(document.querySelector("#ask-alumni canvas").dataset.frame) > 0)
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - reading) <= 1)
  assert.ok(await page.evaluate(y => window.positions.every(p => Math.abs(p - y) <= innerHeight), reading))

  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator(".chapter-bar select").selectOption("events")
  assert.ok(await page.locator("#events").evaluate(el => {
    const top = el.querySelector(".eyebrow").getBoundingClientRect().top
    const bar = document.querySelector(".chapter-bar").getBoundingClientRect()
    return top >= bar.bottom && top < bar.bottom + 40 && !el.getAnimations().length
  }))
})
