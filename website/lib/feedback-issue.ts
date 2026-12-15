import { androidThemes, apps, models, media, previews, appName, type Mode, type Selection } from "./comparison.ts"
import { screenTitles, stories } from "./stories.ts"
import { languages, type Lang } from "./locale.ts"

export const repository = "sirily11/hkust-new-alumni-app"

export type FeedbackItem = {
  storyId: number, lang: Lang, mode: Mode, selected: Selection, screens: number[], feedback: string
}

export function validFeedback(value: unknown): value is FeedbackItem {
  if (!value || typeof value !== "object") return false
  const { storyId, mode, selected, screens, feedback, lang } = value as FeedbackItem
  const story = stories.find(s => s.id === storyId)
  return !!story && [...apps, "compare", "iphones", "android-pair"].includes(mode) &&
    models.android.includes(selected?.android) && models.ios.includes(selected?.ios) &&
    (selected.androidTheme === undefined || androidThemes.includes(selected.androidTheme)) &&
    Array.isArray(screens) && screens.length > 0 && screens.length <= story.screens.length &&
    screens.every(id => story.screens.includes(id)) && new Set(screens).size === screens.length &&
    typeof feedback === "string" && !!feedback.trim() && feedback.length <= 3000 &&
    typeof lang === "string" && Object.hasOwn(languages, lang)
}

function combine(parts: { title: string, body: string }[]) {
  if (parts.length === 1) return parts[0]
  return {
    title: "Comparison feedback (" + parts.length + " items)",
    body: parts.map((part, i) => (i + 1) + ". " + part.body).join("\n\n---\n\n"),
  }
}

export function feedbackIssue(base: string | null, items: FeedbackItem[]) {
  return combine(items.map(item => issueSection(base, item)))
}

function issueSection(base: string | null, { storyId, lang, mode, selected, screens, feedback }: FeedbackItem) {
  const story = stories.find(s => s.id === storyId)!
  const platforms = previews(mode, selected).map(({ app, device }) => ({
    name: appName("en", app, device), device,
  }))
  const names = platforms.map(p => p.name).join(", ")
  const title = "US-" + String(story.id).padStart(2, "0") + " · " + story.title[0]
  const images = screens.map(id => {
    const heading = "### " + id + " · " + screenTitles[id - 1][0]
    return [heading, ...platforms.map(({ device, name }) => {
      const path = media(device, "screen" + id + ".webp", selected.androidTheme)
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

function draftSection(base: string, { storyId, lang, mode, selected, screens, feedback }: FeedbackItem) {
  const story = stories.find(s => s.id === storyId)!
  const platforms = previews(mode, selected)
  const names = platforms.map(({ app, device }) => appName(lang, app, device))
  const title = "US-" + String(story.id).padStart(2, "0") + " · " + story.title[0]
  const body = [
    title, base + "/" + lang + "/stories#" + story.slug,
    names.join(", "), "", feedback.trim(), "",
    ...screens.flatMap(id => [
      id + " · " + screenTitles[id - 1][0],
      ...platforms.map(({ device }, i) => names[i] + " " + base + media(device, "screen" + id + ".webp", selected.androidTheme)),
    ]),
  ].join("\n")
  return { title, body }
}

// Use percent-encoded spaces. Mail clients and Foundation URLComponents
// both treat the "+" from form encoding as a literal plus sign.
export function feedbackDraft(base: string, items: FeedbackItem[]) {
  const { title, body } = combine(items.map(item => draftSection(base, item)))
  const prompt = "Please review this Alumni Rethink feedback, implement the requested changes in the relevant app, and verify them.\n\n" + body
  const git = "https://github.com/" + repository + ".git"
  const recipient = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL?.trim() || "support@rxlab.app"
  const mail = "mailto:" + recipient + "?subject=" + encodeURIComponent("[Alumni Rethink] " + title)
  const fullMail = mail + "&body=" + encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))
  const copyBody = fullMail.length > 2000
  return {
    recipient, body, copyBody, email: copyBody ? mail : fullMail,
    flowcy: "rxcode://chat?git=" + encodeURIComponent(git) + "&prompt=" + encodeURIComponent(prompt),
  }
}
