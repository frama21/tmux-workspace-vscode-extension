import { build, context } from "esbuild"

const e2e = process.argv.includes("--e2e")
const watch = process.argv.includes("--watch")

/** @type {import("esbuild").BuildOptions} */
const options = {
  entryPoints: e2e ? ["src/test/e2e-test/index.ts"] : ["src/app/extension.ts"],
  outfile: e2e ? "out/e2e/index.js" : "dist/extension.js",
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
