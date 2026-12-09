// Builds and installs a development copy of the extension that sits next to the Marketplace one:
// its own extension id (`<publisher>.tmux-workspace-dev`), its own command, view and profile ids (`tmuxWorkspaceDev.*`)
// and "(dev)" labels. `bun run install:local`.
import { execFileSync } from "node:child_process"
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const root = process.cwd()
const toDev = (text: string) =>
  text.replaceAll("tmuxWorkspace", "tmuxWorkspaceDev").replaceAll("tmux-workspace-logo", "tmux-workspace-dev-logo")

execFileSync("bun", ["esbuild.ts"], { stdio: "inherit" })

const pkg = JSON.parse(toDev(readFileSync("package.json", "utf8")))
pkg.name = `${pkg.name}-dev`
pkg.displayName = `${pkg.displayName} (dev)`
delete pkg.scripts
delete pkg.devDependencies
for (const command of pkg.contributes.commands) command.category = "tmux (dev)"
for (const container of pkg.contributes.viewsContainers.activitybar) container.title = "tmux (dev)"
for (const profile of pkg.contributes.terminal.profiles) profile.title = `${profile.title} (dev)`

const stage = mkdtempSync(join(tmpdir(), "tmux-workspace-dev-"))
try {
  for (const path of ["README.md", "LICENSE", "CHANGELOG.md", ".vscodeignore", "resources"])
    cpSync(path, join(stage, path), { recursive: true })
  cpSync("dist", join(stage, "dist"), { recursive: true })
  writeFileSync(join(stage, "dist/extension.js"), toDev(readFileSync("dist/extension.js", "utf8")))
  writeFileSync(join(stage, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`)
  const vsix = join(root, `${pkg.name}-${pkg.version}.vsix`)
  execFileSync(join(root, "node_modules/.bin/vsce"), ["package", "--no-dependencies", "--out", vsix], {
    cwd: stage,
    stdio: "inherit"
  })
  execFileSync("code", ["--install-extension", vsix, "--force"], { stdio: "inherit" })
} finally {
  rmSync(stage, { recursive: true, force: true })
}
