import { build, context } from "esbuild"
import { globSync, rmSync } from "node:fs"

const e2e = process.argv.includes("--e2e")
const watch = process.argv.includes("--watch")

/** @type {import("esbuild").BuildOptions} */
if (e2e) rmSync("out/e2e", { recursive: true, force: true })

const options = {
  ...(e2e
    ? {
        entryPoints: Object.fromEntries(
          globSync("src/**/tests/e2e-test/*.e2e.ts").map(f => [
            f.replace(/^.*\//, "").replace(/\.e2e\.ts$/, ".test"),
            f
          ])
        ),
        outdir: "out/e2e"
      }
    : { entryPoints: ["src/app/extension.ts"], outfile: "dist/extension.js" }),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["vscode"],
  minify: !watch && !e2e,
  sourcemap: watch || e2e
}

if (watch) await (await context(options)).watch()
else await build(options)
