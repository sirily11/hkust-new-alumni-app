import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { chromium } from "playwright"

test("story feedback keeps the chosen platform and sends only selected images", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({
    baseURL: process.env.BASE_URL || "http://127.0.0.1:3178", reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  })
  page.setDefaultTimeout(6000)
  async function capture(name) {
    const path = process.env.PREVIEWS
    if (!path) return
    await mkdir(path, { recursive: true })
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.querySelectorAll("dialog[open] img"), img => img.decode()))
    })
    await page.screenshot({ path: path + "/" + name + ".png", animations: "disabled" })
  }
  const submissions = []
  let login = null
  let configured = true
  let cancelled = false
  await page.route("**/api/story-feedback/auth", route => {
    if (route.request().method() === "POST") {
      assert.deepEqual(route.request().postDataJSON(), { lang: "en", storyId: 1 })
      if (!cancelled) {
        cancelled = true
        return route.fulfill({ json: { url: "/en/stories?feedback=cancelled#onboarding" } })
      }
      login = "alumni-reader"
      return route.fulfill({ json: { url: "/en/stories?feedback=ready#onboarding" } })
    }
    return route.fulfill({ json: { login, configured, site: "https://alumni.example.org" } })
  })
  await page.route("**/api/story-feedback", route => {
    submissions.push(route.request().postDataJSON())
    return submissions.length === 1 ? route.fulfill({ status: 502, json: { error: true } })
      : route.fulfill({ status: 201, json: { number: 42, url: "https://github.com/sirily11/hkust-new-alumni-app/issues/42" } })
  })
  await page.goto("/en/stories#onboarding")
  const story = page.locator("#onboarding")
  const menu = story.locator(".stage .comparison-menu > button")
  const dialog = page.locator("dialog.feedback[open]")
  const trigger = story.locator(".story-feedback")
  await story.locator("canvas[data-ready=true]").first().waitFor()
  async function checkControls() {
    const controls = story.locator(".stage figcaption:has(.device-picker)")
    const [android, ios] = await controls.evaluateAll(els => els.map(el => el.getBoundingClientRect()))
    assert.equal(android.width, ios.width)
    assert.equal(android.height, ios.height)
    assert.ok(android.right < ios.left && ios.right <= page.viewportSize().width)
    assert.equal(await controls.locator("button").count(), 2)
  }
  await checkControls()
  await capture("story-feedback-header")
  await story.getByRole("button", { name: "iPhone and iPhone Duo side by side" }).click()
  assert.deepEqual(await story.locator(".stage figcaption").allTextContents(), ["iPhone", "iPhone Duo"])
  await menu.click()
  await story.getByRole("button", { name: "Compare Android devices" }).click()
  await menu.click()
  const [a, b] = await story.locator(".comparison-options button").evaluateAll(rows => rows.map(row => row.getBoundingClientRect()))
  assert.equal(a.width, b.width)
  assert.ok(b.top - a.bottom >= 5)
  await page.mouse.move(0, 0)
  await capture("story-comparison-menu")
  await page.keyboard.press("Escape")
  await trigger.click()
  assert.equal(await dialog.locator("select option:checked").innerText(), "Compare Android devices")
  const submit = dialog.locator("button.primary")
  assert.ok(await submit.isDisabled())
  await dialog.locator("select").selectOption({ label: "iOS · iPhone Duo" })
  const selected = dialog.locator('.feedback-strip button[aria-pressed=true]')
  assert.equal(await selected.locator("img").getAttribute("src"), "/media/swift/iphone-duo/screen3.png")
  await dialog.locator("textarea").fill("Make the Get Started button easier to find.")
  await selected.click()
  assert.ok(await submit.isDisabled())
  await dialog.locator(".feedback-strip button").nth(1).click()
  await dialog.locator(".feedback-strip button").last().click()
  await capture("story-feedback-signin")
  await dialog.getByRole("button", { name: "Sign in with GitHub" }).click()
  await dialog.getByRole("alert").waitFor()
  await dialog.getByRole("button", { name: "Back to feedback" }).click()
  assert.equal(await selected.count(), 2)
  assert.equal(await dialog.locator("textarea").inputValue(), "Make the Get Started button easier to find.")
  await dialog.getByRole("button", { name: "Sign in with GitHub" }).click()
  await dialog.getByText("@alumni-reader").waitFor()
  assert.equal(submissions.length, 0)
  assert.equal(await selected.count(), 2)
  assert.equal(await dialog.locator("textarea").inputValue(), "Make the Get Started button easier to find.")
  assert.equal(await dialog.locator("select option:checked").innerText(), "iOS · iPhone Duo")
  await capture("story-feedback-desktop")
  await submit.click()
  await dialog.getByRole("button", { name: "Back to feedback" }).click()
  assert.equal(await selected.count(), 2)
  await submit.click()
  assert.equal(await dialog.getByRole("link").getAttribute("href"), "https://github.com/sirily11/hkust-new-alumni-app/issues/42")
  assert.deepEqual(submissions[0], {
    storyId: 1, login: "alumni-reader", mode: "ios", selected: { android: "phone", ios: "iphone-duo" },
    screens: [3, 6], feedback: "Make the Get Started button easier to find.", lang: "en",
  })
  assert.deepEqual(submissions[1], submissions[0])
  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/zh-HK/stories#onboarding")
  await checkControls()
  await capture("story-device-mobile")
  await story.locator(".stage").getByLabel("Android 裝置").selectOption("foldable")
  await story.locator(".stage").getByLabel("iOS 裝置").selectOption("iphone-duo")
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await checkControls()
    await capture("story-narrow-" + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await menu.click()
  await story.getByRole("button", { name: "比較 iPhone", exact: true }).click()
  await menu.click()
  await page.mouse.move(0, 0)
  await capture("story-comparison-mobile")
  await page.keyboard.press("Escape")
  await trigger.click()
  assert.equal(await selected.locator("img").count(), 2)
  await dialog.locator("textarea").fill("希望「Get Started」按鈕更顯眼。")
  await dialog.getByText("@alumni-reader").waitFor()
  await capture("story-feedback-mobile")
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 680 })
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth))
  }
  await page.keyboard.press("Escape")
  await dialog.waitFor({ state: "detached" })
  login = null
  configured = false
  await page.goto("/zh-CN/stories#onboarding")
  await trigger.click()
  await dialog.locator("textarea").fill("放大按钮")
  await dialog.getByRole("button", { name: "在 GitHub 确认" }).waitFor()
  await page.context().route("https://github.com/**", route => route.fulfill({ body: "GitHub" }))
  const popup = page.context().waitForEvent("page")
  await submit.click()
  const draft = new URL((await popup).url())
  assert.equal(draft.pathname, "/sirily11/hkust-new-alumni-app/issues/new")
  assert.match(draft.searchParams.get("body"), /放大按钮/)
  assert.match(draft.searchParams.get("body"), /screen3.png/)
  assert.equal(submissions.length, 2)
})

test("the story heading moves in both directions and feedback stays visible through the final hold", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:3178" })
  await page.goto("/en/stories")
  await page.locator("#onboarding canvas[data-ready=true]").first().waitFor()
  const stage = page.locator("#maintenance .stage")
  const submit = stage.getByRole("button", { name: "Submit feedback" })

  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height })
    async function scrollToOffset(offset) {
      return stage.evaluate(async (stage, offset) => {
        const story = stage.closest(".story")
        const top = parseFloat(getComputedStyle(stage).top)
        scrollBy({ top: stage.parentElement.getBoundingClientRect().top - top + offset, behavior: "instant" })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const goal = story.querySelector(".goal")
        const moving = stage.querySelector(".stage-title")
        const visibleGoal = getComputedStyle(goal).opacity === "1" ? goal : moving.querySelector("span")
        const rect = visibleGoal.getBoundingClientRect()
        return {
          x: rect.left, y: rect.top, origin: stage.getBoundingClientRect().left,
          copies: Number(getComputedStyle(goal).opacity) + Number(getComputedStyle(moving).opacity),
          progress: Number(story.style.getPropertyValue("--p")),
        }
      }, offset)
    }

    const start = await scrollToOffset(-310)
    const middle = await scrollToOffset(-150)
    assert.equal(middle.copies, 1)
    assert.equal(middle.x, middle.origin)
    assert.ok(middle.y < start.y)
    for (const offset of [height * .6, height * 1.4]) {
      const state = await scrollToOffset(offset)
      if (offset > height) assert.equal(state.progress, 1)
      assert.ok(await submit.evaluate(button => {
        const box = button.getBoundingClientRect()
        return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
          && button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      }), `Feedback clipped or covered at ${width} × ${height}`)
    }
    const reverse = await scrollToOffset(-150)
    assert.ok(Math.abs(reverse.y - middle.y) < 1)
    assert.equal(reverse.copies, 1)
  }
})
