// Browsers don't report whether a custom protocol has a handler. Leaving
// the page or switching focus usually means the handoff succeeded.
export function openFlowcy(url: string, browser: Window = window) {
  const controller = new AbortController()
  const { signal } = controller
  const cancel = () => controller.abort()
  const install = () => {
    cancel()
    if (!browser.document.hidden && browser.document.hasFocus()) {
      browser.location.assign("https://flowcy.dev")
    }
  }

  const timer = setTimeout(install, 2000)
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true })
  browser.addEventListener("blur", cancel, { signal })
  browser.addEventListener("pagehide", cancel, { signal })
  browser.document.addEventListener("visibilitychange", () => {
    if (browser.document.hidden) cancel()
  }, { signal })
  try {
    browser.location.assign(url)
  } catch {
    install()
  }
  return cancel
}
