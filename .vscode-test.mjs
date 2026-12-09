import { defineConfig } from "@vscode/test-cli"
import { mkdtempSync, readdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// tmux silently falls back to the real server if TMUX_TMPDIR does not exist, so create it first.
const TMUX_TMPDIR = mkdtempSync(join(tmpdir(), "tw-e2e-"))

// Glob order is unspecified; the activation test must run before anything activates the extension.
const files = readdirSync("out/e2e")
  .filter(f => f.endsWith(".test.js"))
  .toSorted()
  .map(f => `out/e2e/${f}`)

export default defineConfig({
  files,
  version: "stable",
  launchArgs: ["--disable-extensions"],
  env: { TMUX: "", TMUX_TMPDIR },
  mocha: { ui: "tdd", timeout: 20000 }
})
