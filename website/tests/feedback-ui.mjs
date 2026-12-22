import { savePreview } from "../scripts/preview.mjs"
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
    await savePreview(page, path + "/" + name + ".webp", { animations: "disabled" })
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
  const menu = story.getByRole("button", { name: /^(More comparisons|更多比較)$/ })
  const dialog = page.locator("dialog.feedback[open]")
  const trigger = story.locator(".story-feedback")
  await story.locator("canvas[data-ready=true]").first().waitFor()
  async function checkControls() {
    const controls = story.locator(".stage figcaption:has(.device-picker)")
    const [android, ios] = await controls.evaluateAll(els => els.map(el => el.getBoundingClientRect()))
    // Foldable captions size to their device names alongside the layout button.
    if (await controls.locator(".layout-button").count()) {
      assert.equal(await controls.locator(".layout-button:visible").count(), 2)
      assert.ok(await controls.evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth)))
    } else {
      assert.equal(android.width, ios.width)
    }
    assert.equal(android.height, ios.height)
    assert.ok(android.right < ios.left && ios.right <= page.viewportSize().width)
    assert.equal(await controls.locator("button:visible").count(), 2)
  }
  await checkControls()
  await capture("story-feedback-header")
  await trigger.click()
  await page.mouse.move(0, 0)
  await capture("feedback-options")
  await page.keyboard.press("Escape")
  assert.equal(await trigger.getAttribute("aria-expanded"), "false")
  for (const [option, action] of [["Email", "Open email draft"], ["FlowcyCode", "Open in FlowcyCode"]]) {
    await trigger.click()
    await story.getByRole("button", { name: option }).click()
    const open = dialog.getByRole("button", { name: action })
    assert.ok(await open.isDisabled())
    await dialog.locator("textarea").fill("Make the Get Started button easier to find.")
    assert.ok(await open.isEnabled())
    assert.equal(await dialog.getByText(/GitHub/).count(), 0)
    await capture("feedback-" + option.toLowerCase())
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
  }
  assert.equal(submissions.length, 0)
  await story.getByRole("button", { name: "iPhone and iPhone Duo side by side" }).click()
  assert.deepEqual(await story.locator(".stage figcaption").allTextContents(), ["iPhone", "iPhone Duo"])
  await menu.click()
  await story.getByRole("button", { name: "Compare Android devices" }).click()
  await menu.click()
  const [a, b] = await story.locator(".toolbar-options button").evaluateAll(rows => rows.map(row => row.getBoundingClientRect()))
  assert.equal(a.width, b.width)
  assert.ok(b.top - a.bottom >= 5)
  await page.mouse.move(0, 0)
  await capture("story-comparison-menu")
  await page.keyboard.press("Escape")
  await trigger.click()
  await story.locator(".toolbar-options button").filter({ hasText: "GitHub" }).click()
  assert.equal(await dialog.locator("select option:checked").innerText(), "Compare Android devices")
  const submit = dialog.locator("button.primary")
  assert.ok(await submit.isDisabled())
  await dialog.locator("select").selectOption({ label: "iOS · iPhone Duo" })
  const selected = dialog.locator('.feedback-strip button[aria-pressed=true]')
  assert.equal(await selected.locator("img").getAttribute("src"), "/media/swift/iphone-duo/screen3.webp")
  await dialog.locator("textarea").fill("Make the Get Started button easier to find.")
  await selected.click()
  assert.ok(await submit.isDisabled())
  assert.equal(await dialog.locator(".feedback-strip button").count(), 6)
  await dialog.locator(".feedback-strip button").nth(4).click()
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
  await trigger.click()
  await capture("feedback-options-mobile")
  assert.ok(await story.getByRole("button", { name: "FlowcyCode" }).evaluate(button => {
    const rect = button.getBoundingClientRect()
    return rect.bottom <= innerHeight && button.contains(document.elementFromPoint(rect.x + 10, rect.y + 10))
  }))
  await story.getByRole("button", { name: "電郵" }).click()
  await dialog.locator("textarea").fill("希望「Get Started」按鈕更顯眼。")
  await capture("feedback-email-mobile")
  await page.keyboard.press("Escape")
  await dialog.waitFor({ state: "detached" })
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
  await story.locator(".toolbar-options button").filter({ hasText: "GitHub" }).click()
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
  await story.locator(".toolbar-options button").filter({ hasText: "GitHub" }).click()
  await dialog.locator("textarea").fill("放大按钮")
  await dialog.getByRole("button", { name: "在 GitHub 确认" }).waitFor()
  await page.context().route("https://github.com/**", route => route.fulfill({ body: "GitHub" }))
  const popup = page.context().waitForEvent("page")
  await submit.click()
  const draft = new URL((await popup).url())
  assert.equal(draft.pathname, "/sirily11/hkust-new-alumni-app/issues/new")
  assert.match(draft.searchParams.get("body"), /放大按钮/)
  assert.match(draft.searchParams.get("body"), /screen3.webp/)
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
    const lastStep = await stage.evaluate(el => el.parentElement.offsetHeight - el.offsetHeight - innerHeight / 4)
    for (const offset of [height * .6, lastStep]) {
      const state = await scrollToOffset(offset)
      if (offset === lastStep) assert.equal(state.progress, 1)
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

test("feedback queue survives reload, edits one comparison and submits the batch only after review", async t => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] })
  t.after(() => browser.close())
  const page = await browser.newPage({
    baseURL: process.env.BASE_URL || "http://127.0.0.1:3178", reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  })
  page.setDefaultTimeout(10000)
  const submissions = []
  let login = null
  await page.route("**/api/story-feedback/auth", route => {
    if (route.request().method() === "POST") {
      login = "alumni-reader"
      return route.fulfill({ json: { url: "/en/stories?feedback=ready#onboarding" } })
    }
    return route.fulfill({ json: { login, configured: true, site: "https://alumni.example.org" } })
  })
  await page.route("**/api/story-feedback", route => {
    submissions.push(route.request().postDataJSON())
    return submissions.length === 1 ? route.fulfill({ status: 502, json: { error: true } })
      : route.fulfill({ status: 201, json: { number: 43, url: "https://github.com/sirily11/hkust-new-alumni-app/issues/43" } })
  })
  const dialog = page.locator("dialog.feedback[open]")
  const cart = page.locator(".feedback-cart")
  const action = name => dialog.getByRole("button", { name, exact: true })
  async function capture(name) {
    if (!process.env.PREVIEWS) return
    await mkdir(process.env.PREVIEWS, { recursive: true })
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.querySelectorAll("dialog[open] img"), img => img.decode()))
    })
    await page.mouse.move(0, 0)
    await savePreview(page, process.env.PREVIEWS + "/" + name + ".webp", { animations: "disabled" })
  }
  async function add(slug, text) {
    const story = page.locator("#" + slug)
    await story.locator(".story-feedback").click()
    await story.getByRole("button", { name: slug === "onboarding" ? "Email" : "Add to queue", exact: true }).click()
    assert.ok(await action("Add to queue").isDisabled())
    await dialog.locator("textarea").fill(text)
    if (slug === "onboarding") await capture("queue-compose")
    await action("Add to queue").click()
    await dialog.waitFor({ state: "detached" })
  }
  await page.goto("/en/stories#onboarding")
  await page.locator("#onboarding canvas[data-ready=true]").first().waitFor()
  await add("onboarding", "Make the Get Started button easier to find.")
  await add("update", "Show the download size before updating.")
  await add("update", "Remove this item.")
  await cart.click()
  page.once("dialog", confirm => confirm.accept())
  await action("Remove feedback 3").click()
  assert.equal(await cart.textContent(), "2")
  await page.reload()
  // Reload can restore the Update section, leaving the onboarding canvas unmounted.
  await cart.waitFor()
  assert.equal(await cart.textContent(), "2")
  await capture("queue-cart")
  await cart.click()
  await action("Edit feedback 1").click()
  await dialog.locator("select").selectOption({ label: "iOS · iPhone Duo" })
  await dialog.locator(".feedback-strip button").last().click()
  await dialog.locator("textarea").fill("Increase the contrast of the Get Started button.")
  await capture("queue-edit")
  await action("Save changes").click()
  await dialog.getByText(/Increase the contrast/).waitFor()
  await capture("queue-review")
  await page.setViewportSize({ width: 390, height: 844 })
  await capture("queue-mobile")
  await page.keyboard.press("Escape")
  await dialog.waitFor({ state: "detached" })
  await page.locator("#update .stage").evaluate(el => el.scrollIntoView({ block: "center" }))
  await capture("queue-cart-mobile")
  assert.ok(await cart.evaluate(button => {
    const box = button.getBoundingClientRect()
    return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  }))
  await cart.click()
  await page.setViewportSize({ width: 320, height: 568 })
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth))
  await dialog.locator("select").selectOption("flowcy")
  assert.ok(await action("Open in FlowcyCode").isEnabled())
  await dialog.locator("select").selectOption("github")
  await action("Sign in with GitHub").click()
  await dialog.getByText("@alumni-reader").waitFor()
  assert.equal(submissions.length, 0)
  await action("Send all to GitHub").click()
  await action("Back to feedback").click()
  assert.equal(await dialog.locator("li").count(), 2)
  await action("Send all to GitHub").click()
  await dialog.getByText("GitHub issue created").waitFor()
  assert.equal(await cart.count(), 0)
  assert.equal(submissions.length, 2)
  assert.deepEqual(submissions[0], submissions[1])
  assert.equal(submissions[0].login, login)
  assert.deepEqual(submissions[0].items.map(({ storyId, mode, selected, screens, feedback }) =>
    [storyId, mode, selected.ios, screens, feedback]), [
    [1, "ios", "iphone-duo", [3, 6], "Increase the contrast of the Get Started button."],
    [2, "compare", "iphone", [2], "Show the download size before updating."],
  ])
})
