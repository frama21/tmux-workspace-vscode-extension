import { globSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

// Mirrors the esbuild `features` plugin: each src/features/<id>/index.ts is a feature and must export activate().
const entries = globSync("src/features/*/index.ts")

describe("feature discovery contract", () => {
  it("finds the features", () => {
    expect(entries.length).toBeGreaterThan(0)
  })
  it.each(entries)("%s exports an activate function", async entry => {
    const mod: { activate?: unknown } = await import(resolve(entry))
    expect(typeof mod.activate).toBe("function")
  })
})
