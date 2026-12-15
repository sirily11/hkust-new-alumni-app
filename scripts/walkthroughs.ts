import { execFileSync } from "node:child_process"
import { readdirSync } from "node:fs"
import { stories } from "../website/lib/stories"

// Match the original clip length so one playhead can drive all three views.
// Revisit the parent screen when a story demonstrates multiple branches.
const sequences: Record<number, number[]> = {
  5: [6, 7, 6, 19, 6, 18],
  11: [6, 21, 22, 21, 23, 21, 24, 25],
  12: [21, 33, 21, 3],
  17: [6, 37, 6, 39, 6, 38],
  20: [6, 30, 45, 32, 15, 30],
}
const originals = "docs/recordings/scrub"
for (const story of stories) {
  // Wallet, Path Advisor and Ask Alumni use live comparisons without a numbered source recording.
  if (story.originalScreen || story.originalId || story.slug === "ask-alumni") continue
  if (process.argv[3] && !process.argv[3].split(",").includes(String(story.id))) continue
  const route = readdirSync(originals).find(file => file.startsWith("route-" + String(story.id).padStart(2, "0") + "-"))!
  // The source clip skips the first three slides. Reconstruct the full tour from
  // the original screenshots and keep the original recording untouched.
  const tour = story.slug === "onboarding"
  const duration = tour ? story.steps.length * 3 : Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration",
    "-of", "csv=p=0", originals + "/" + route], { encoding: "utf8" }).trim())
  const views = sequences[story.id] ?? story.screens
  const interval = duration / views.length
  for (const app of [...(tour ? ["screenshots"] : []), "swift", "swift/ipad", "swift/iphone-duo", "kotlin", "kotlin/foldable"]) {
    const original = app === "screenshots"
    if (!original && process.argv[2] && app !== process.argv[2]) continue
    const width = original || app === "swift" || app === "kotlin" ? 540 : 960
    const inputs: string[] = []
    const filters: string[] = []
    views.forEach((id, i) => {
      const file = original
        ? readdirSync("docs/screenshots").find(name => name.startsWith(String(id).padStart(2, "0") + "-"))!
        : `screen${id}.webp`
      inputs.push("-framerate", "20", "-i", `docs/${app}/${file}`)
      filters.push(`[${i}:v]scale=${width}:-2,setsar=1,format=yuv444p,loop=loop=-1:size=1,trim=duration=${interval + 0.4}[s${i}]`)
      if (i) {
        const from = i === 1 ? "s0" : "out" + (i - 1)
        const transition = !original && [2, 48, 60, 62, 64, 65].includes(id) ? "smoothup"
          : (!original && tour) || story.slug === "maintenance" || [3, 7, 29, 43, 45, 47, 59].includes(id) ? "fade" : "smoothleft"
        filters.push(`[${from}][s${i}]xfade=transition=${transition}:duration=0.3:offset=${(interval * i).toFixed(3)}[out${i}]`)
      }
    })
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", filters.join(";"),
      "-map", `[out${views.length - 1}]`, "-t", String(duration), "-c:v", "libx264", "-preset", "veryfast",
      "-crf", "17", "-g", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", original ? originals + "/onboarding.mp4" : `docs/${app}/story${story.id}.mp4`])
  }
  console.log(story.slug, duration)
}
