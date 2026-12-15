import { test } from "node:test"
import assert from "node:assert/strict"
import { openFlowcy } from "../lib/open-flowcy.ts"

const link = "rxcode://chat?git=repo&prompt=private"

function launch(t, blocked = false) {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const visits = []
  const browser = new EventTarget()
  browser.document = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true })
  browser.location = {
    assign(url) {
      visits.push(url)
      if (blocked && url === link) throw new Error("Protocol blocked")
    },
  }
  const cancel = openFlowcy(link, browser)
  return { browser, visits, cancel }
}

test("tries the draft first and redirects to the install site without feedback data", t => {
  const { visits } = launch(t)
  t.mock.timers.tick(1999)
  assert.deepEqual(visits, [link])
  t.mock.timers.tick(1)
  assert.deepEqual(visits, [link, "https://flowcy.dev"])
})

test("a rejected protocol redirects immediately and only once", t => {
  const { visits } = launch(t, true)
  assert.deepEqual(visits, [link, "https://flowcy.dev"])
  t.mock.timers.tick(3000)
  assert.equal(visits.length, 2)
})

for (const event of ["blur", "pagehide", "visibilitychange", "cancel"]) {
  test("no delayed redirect after " + event, t => {
    const { browser, visits, cancel } = launch(t)
    if (event === "cancel") cancel()
    else if (event === "visibilitychange") {
      browser.document.hidden = true
      browser.document.dispatchEvent(new Event(event))
      browser.document.hidden = false
    } else browser.dispatchEvent(new Event(event))
    t.mock.timers.tick(3000)
    assert.deepEqual(visits, [link])
  })
}
