import { spawnSync } from "node:child_process"
import { describe, expect, it } from "vitest"

const DIR = "tools/oxlint-structure/fixtures"
const lintPath = (path: string) =>
  spawnSync("npx", ["oxlint", "-c", `${DIR}/structure.oxlintrc.json`, path], {
    encoding: "utf8"
  })

const lint = (file: string) => lintPath(`${DIR}/src/features/demo/${file}`)

const cases: [string, string][] = [
  ["helpers/bad.helpers.ts", "types-in-types"],
  ["services/bad.service.ts", "constants-in-constants"],
  ["constants/bad.constants.ts", "constants-in-constants"],
  ["helpers/index.ts", "no-export-all"],
  ["services/misplaced.helpers.ts", "file-placement"],
  ["helpers/plain.ts", "file-placement"],
  ["helpers/up.helpers.ts", "layer-direction"],
  ["helpers/vs.helpers.ts", "layer-direction"],
  ["services/deep.service.ts", "layer-direction"],
  ["services/cross.service.ts", "layer-direction"],
  ["helpers/nodoc.helpers.ts", "require-export-jsdoc"]
]

describe("structure lint plugin", () => {
  it.each(cases)("%s reports %s", (file, rule) => {
    const r = lint(file)
    expect(r.stdout + r.stderr).toContain(`structure(${rule})`)
  })

  it("ok.helpers.ts reports nothing", () => {
    const r = lint("helpers/ok.helpers.ts")
    expect(r.stdout + r.stderr).not.toContain("structure(")
    expect(r.status).toBe(0)
  })

  it("ignores kind-named ancestors above src/", () => {
    const r = lintPath(`${DIR}/helpers/src/app/root.ts`)
    expect(r.stdout + r.stderr).not.toContain("structure(")
    expect(r.status).toBe(0)
  })
})
