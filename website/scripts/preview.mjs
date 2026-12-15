import { execFileSync } from "node:child_process"
import { mkdir } from "node:fs/promises"
import { dirname } from "node:path"

// Playwright captures PNG in memory. Only the encoded WebP is saved.
export async function savePreview(subject, path, options = {}) {
  const input = await subject.screenshot({ ...options, type: "png" })
  await mkdir(dirname(path), { recursive: true })
  execFileSync("cwebp", ["-quiet", "-q", "92", "-o", path, "--", "-"], { input })
}
