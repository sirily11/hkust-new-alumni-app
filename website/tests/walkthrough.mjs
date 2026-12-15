import assert from "node:assert/strict"
import { test } from "node:test"
import { models, media } from "../lib/comparison.ts"
import { stories } from "../lib/stories.ts"
import { stepFrames, walkthrough } from "../lib/walkthrough.ts"

test("native comparison timelines use each flow's screenshots and match the step clock", () => {
  for (const story of stories) {
    for (const device of [...models.android, ...models.ios]) {
      const { scenes, id } = walkthrough(story, device)
      const screens = scenes.flatMap(scene => scene.layers.map(layer => {
        assert.equal(layer.kind, "image", id)
        assert.equal(layer.duration, scene.duration, id)
        return layer.src
      }))
      assert.deepEqual(new Set(screens), new Set(story.screens.map(n => media(device, "screen" + n + ".png"))), id)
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
