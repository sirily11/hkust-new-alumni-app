import { media, type AndroidTheme, type Device } from "@/lib/comparison"

// Animate only the clicked preview. The live players keep their shared clock
// while two temporary faces turn around the center of the inner screen.
export function animateFold(figure: HTMLElement, opening: boolean, theme?: AndroidTheme) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const panel = () => figure.querySelector<HTMLElement>(".device, canvas, img")!
  const screen = figure.querySelector<HTMLCanvasElement | HTMLImageElement>("canvas, img")!
  const source = screen instanceof HTMLImageElement ? screen.src : screen.dataset.poster
  if (!source) return
  const before = panel().getBoundingClientRect()
  const previous = figure.dataset.display
  const file = source.split("/").at(-1)!
  requestAnimationFrame(() => {
    if (!figure.isConnected || figure.dataset.display === previous) return
    const destination = media(figure.dataset.display as Device, file, theme)
    const after = panel().getBoundingClientRect()
    const bounds = figure.getBoundingClientRect()
    const wide = opening ? after : before
    const narrow = opening ? before : after
    const book = document.createElement("div")
    book.className = "fold-animation"
    book.setAttribute("aria-hidden", "true")
    Object.assign(book.style, {
      left: wide.left - bounds.left + "px", top: wide.top - bounds.top + "px",
      width: wide.width + "px", height: wide.height + "px",
    })
    for (const side of ["base", "inside", "cover"]) {
      const face = document.createElement("div")
      face.className = side
      face.style.backgroundImage = 'url("' + ((side === "cover") === opening ? source : destination) + '")'
      book.append(face)
    }
    figure.querySelector(".fold-animation")?.remove()
    figure.append(book)
    const options: KeyframeAnimationOptions = {
      duration: 660, easing: "cubic-bezier(.35,.05,.2,1)", direction: opening ? "normal" : "reverse", fill: "both",
    }
    const closed = "translate(" + (narrow.left - wide.left) + "px," + (narrow.top - wide.top) +
      "px) scale(" + narrow.width * 2 / wide.width + "," + narrow.height / wide.height + ")"
    const motion = book.animate([{ transform: closed }, { transform: "none" }], options)
    book.children[1].animate([{ transform: "rotateY(-180deg)", filter: "brightness(.58)" },
      { transform: "rotateY(0)", filter: "brightness(1)" }], options)
    book.children[2].animate([{ transform: "rotateY(0)", filter: "brightness(1)" },
      { transform: "rotateY(180deg)", filter: "brightness(.55)" }], options)
    motion.onfinish = motion.oncancel = () => book.remove()
  })
}
