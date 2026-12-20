import assert from "node:assert/strict"
import { test } from "node:test"
import { models, media, previews, alternate } from "../lib/comparison.ts"
import { stories } from "../lib/stories.ts"
import { stepFrames, walkthrough } from "../lib/walkthrough.ts"

test("native comparison timelines use each flow's screenshots and match the step clock", () => {
  for (const story of stories) {
    for (const device of [...models.android, ...models.ios, ...Object.values(alternate)]) {
      const { scenes, id } = walkthrough(story, device)
      const screens = scenes.flatMap(scene => scene.layers.map(layer => {
        assert.equal(layer.kind, "image", id)
        assert.equal(layer.duration, scene.duration, id)
        return layer.src
      }))
      assert.deepEqual(new Set(screens), new Set(story.screens.map(n => media(device, "screen" + n + ".webp"))), id)
      const boundaries = new Set()
      let frame = 0
      for (const scene of scenes) {
        assert.ok(Number.isInteger(scene.duration) && scene.duration > 0, id)
        boundaries.add(frame += scene.duration)
      }
      assert.equal(frame, stepFrames * story.steps.length, id)
      story.steps.forEach((_, i) => assert.ok(boundaries.has((i + 1) * stepFrames), id))
    }
  }
})

test("maintenance opens saved cards in a sheet and only shows Home after recovery", () => {
  const story = stories.find(s => s.slug === "maintenance")
  assert.equal(media("original", "screen60.webp"), "/media/screen26.webp")
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.map(scene => scene.layers[0].src),
      [1, 35, 60, 6].map(id => media(device, "screen" + id + ".webp")))
    assert.equal(scenes[2].transition.type, "slide-up")
    assert.equal(scenes[3].transition.type, "crossfade")
  }
})

test("onboarding opens a four-page sheet and dismisses it to Home", () => {
  const story = stories.find(s => s.slug === "onboarding")
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.map(scene => scene.layers[0].src),
      [1, 48, 49, 50, 3, 6].map(id => media(device, "screen" + id + ".webp")))
    assert.equal(scenes[1].transition.type, "slide-up")
    assert.ok(scenes.slice(2).every(scene => scene.transition.type === "crossfade"))
  }
})

test("required updates open a sheet over the splash screen before Home", () => {
  const story = stories.find(s => s.slug === "update")
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.map(scene => scene.layers[0].src),
      [1, 2].map(id => media(device, "screen" + id + ".webp")))
    assert.equal(scenes[1].transition.type, "slide-up")
  }
})

test("Ask Alumni and Happenings both end at Event details before registration", () => {
  const story = stories.find(s => s.slug === "ask-alumni")
  assert.deepEqual(story.screens.map(id => media("original", "screen" + id + ".webp")),
    [6, 8, 13, 30, 8, 9, 9].map(id => "/media/screen" + id + ".webp"))
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.map(scene => scene.layers[0].src),
      [55, 56, 66, 67, 57, 58, 9].map(id => media(device, "screen" + id + ".webp")))
    assert.deepEqual(scenes.slice(1).map(scene => scene.transition.type),
      ["slide-up", "crossfade", "crossfade", "crossfade", "crossfade", "slide-left"])
  }
})

test("native wallet review comes between payment and the event pass", () => {
  const story = stories.find(s => s.slug === "events")
  assert.equal(media("original", "screen65.webp"), "/media/screen36.webp")
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.slice(-3).map(scene => scene.layers[0].src),
      [36, 65, 12].map(id => media(device, "screen" + id + ".webp")))
    assert.equal(scenes.at(-2).transition.type, "slide-up")
  }
})

test("University web services stays focused on Give to UST, Transcript and Help", () => {
  const story = stories[16]
  assert.equal(story.slug, "webviews")
  assert.deepEqual(story.screens, [6, 37, 39, 38])
  assert.equal(story.steps.length, 2)
  assert.deepEqual(walkthrough(story, "iphone").scenes.map(scene => scene.name),
    [6, 37, 6, 39, 6, 38].map(id => "Screen " + id))
})

test("Path Advisor follows Wallet and shows landmark details, search and directions", () => {
  assert.deepEqual(stories.slice(20, 23).map(s => [s.id, s.slug]),
    [[21, "wallet"], [22, "path-advisor"], [23, "ask-alumni"]])
  const story = stories[21]
  assert.equal(story.originalScreen, 6)
  const route = [61, 64, 62, 63]
  for (const device of [...models.android, ...models.ios]) {
    const { scenes } = walkthrough(story, device)
    assert.deepEqual(scenes.map(scene => scene.layers[0].src),
      route.map(id => media(device, "screen" + id + ".webp")))
    assert.deepEqual(scenes.map(scene => scene.transition.type),
      ["slide-left", "slide-up", "slide-up", "slide-left"])
  }
  for (const id of route) assert.equal(media("original", "screen" + id + ".webp"), "/media/screen6.webp")
})

test("display choices are independent and carried into paired previews", () => {
  const selected = { android: "foldable", ios: "iphone-duo",
    layouts: { "iphone-duo": true, ipad: true, foldable: true } }
  const devices = mode => previews(mode, selected).map(p => p.device)
  assert.deepEqual(devices("compare"), ["original", "foldable-folded", "iphone-duo-unfolded"])
  assert.deepEqual(devices("iphones"), ["iphone", "iphone-duo-unfolded"])
  assert.deepEqual(devices("android-pair"), ["phone", "foldable-folded"])
  selected.ios = "ipad"
  assert.deepEqual(devices("ios"), ["ipad-landscape"])
  for (const [model, variant] of Object.entries(alternate)) {
    const home = stories.find(s => s.slug === "home")
    const standard = walkthrough(home, model)
    const changed = walkthrough(home, variant)
    assert.notEqual(standard.width, changed.width)
    assert.notEqual(standard.scenes[0].layers[0].src, changed.scenes[0].layers[0].src)
    assert.deepEqual(standard.scenes.map(s => s.duration), changed.scenes.map(s => s.duration))
  }
})

test("Android palettes switch stills and walkthroughs across both fold positions", () => {
  const home = stories.find(s => s.slug === "home")
  for (const device of ["phone", "foldable", "foldable-folded"]) {
    const base = device === "foldable" ? "/media/kotlin/foldable/" : "/media/kotlin/"
    assert.equal(media(device, "screen6.webp"), base + "screen6.webp")
    assert.equal(media(device, "screen6.webp", "ustblue"), base + "screen6.webp")
    assert.equal(walkthrough(home, device, "ustblue").scenes[0].layers[0].src, base + "screen6.webp")
    for (const theme of ["system", "ocean", "jade", "iris", "coral"]) {
      const expected = base + theme + "/screen6.webp"
      assert.equal(media(device, "screen6.webp", theme), expected)
      assert.equal(walkthrough(home, device, theme).scenes[0].layers[0].src, expected)
    }
  }
  for (const other of ["original", "iphone", "ipad", "iphone-duo"]) {
    assert.equal(media(other, "screen6.webp", "iris"), media(other, "screen6.webp"))
  }
})
