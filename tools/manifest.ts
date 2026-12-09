// Builds package.json `contributes` from src/features/*/contributes.json, so each feature owns its manifest entries.
// `bun tools/manifest.ts` writes package.json; `--check` fails when package.json is out of date.
import { globSync, readFileSync, writeFileSync } from "node:fs"

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const isObject = (v: Json | undefined): v is { [key: string]: Json } =>
  typeof v === "object" && v !== null && !Array.isArray(v)

/**
 * Merges two contribution trees: objects merge by key, arrays concatenate, a repeated scalar is a conflict.
 * @param a - Contributions merged so far.
 * @param b - Contributions of the next feature.
 * @param path - Key path, for error messages.
 * @returns The merged tree.
 */
export function mergeContributes(a: Json | undefined, b: Json, path = "contributes"): Json {
  if (a === undefined) return b
  if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b]
  if (isObject(a) && isObject(b)) {
    const out = { ...a }
    for (const [key, value] of Object.entries(b)) out[key] = mergeContributes(a[key], value, `${path}.${key}`)
    return out
  }
  throw new Error(`Conflicting manifest values at ${path}`)
}

if (import.meta.main) {
  const files = globSync("src/features/*/contributes.json").toSorted()
  let contributes: Json = {}
  for (const file of files) contributes = mergeContributes(contributes, JSON.parse(readFileSync(file, "utf8")))
  const current = readFileSync("package.json", "utf8")
  const next = `${JSON.stringify({ ...JSON.parse(current), contributes }, null, 2)}\n`
  if (process.argv.includes("--check")) {
    if (next !== current) {
      console.error("package.json contributes is out of date. Run: bun run manifest")
      process.exit(1)
    }
  } else if (next !== current) writeFileSync("package.json", next)
}
