import { media, previews, appName, type Mode, type Selection } from "./comparison.ts"
import { screenTitles, type Story } from "./stories.ts"
import type { Lang } from "./locale.ts"

export const repository = "sirily11/hkust-new-alumni-app"

export function feedbackIssue(base: string | null, story: Story, lang: Lang, mode: Mode, selected: Selection, screens: number[], feedback: string) {
  const platforms = previews(mode, selected).map(({ app, device }) => ({
    name: appName("en", app, device), device,
  }))
  const names = platforms.map(p => p.name).join(", ")
  const title = "US-" + String(story.id).padStart(2, "0") + " · " + story.title[0]
  const images = screens.map(id => {
    const heading = "### " + id + " · " + screenTitles[id - 1][0]
    return [heading, ...platforms.map(({ device, name }) => {
      const path = media(device, "screen" + id + ".png")
      if (!base) return name + " · `" + path + "`"
      const src = base + path
      return name + '\n\n<img src="' + src + '" alt="' + name + ' screenshot ' + id + '" width="300" />'
    })].join("\n\n")
  })
  // Indent every line as literal text so a visitor cannot post Markdown or mentions in the issue.
  const comment = feedback.trim().split(/\r\n?|\n/).map(line => "    " + line).join("\n")
  const body = [
    base ? "[" + title + "](" + base + "/" + lang + "/stories#" + story.slug + ")" : title,
    "**Platform** " + names, "## Feedback", comment, "## Screenshots", ...images,
  ].join("\n\n")
  return { title: "[" + names + "] " + title, body }
}
