import { build, context, type BuildOptions, type Plugin } from "esbuild"
import { globSync, rmSync } from "node:fs"

const e2e = process.argv.includes("--e2e")
const watch = process.argv.includes("--watch")

if (e2e) rmSync("out/e2e", { recursive: true, force: true })

// Feature discovery: every src/features/<id>/index.ts that exports `activate` is loaded, so adding or
// removing a feature never touches a central registry.
const featuresPlugin: Plugin = {
  name: "features",
  setup(b) {
    b.onResolve({ filter: /^virtual:features$/ }, () => ({ path: "features", namespace: "features" }))
    b.onLoad({ filter: /.*/, namespace: "features" }, () => {
      const ids = globSync("src/features/*/index.ts")
        .map(f => f.split(/[\\/]/).at(-2) ?? "")
        .toSorted()
      const imports = ids.map((id, i) => `import { activate as a${i} } from "./src/features/${id}"`)
      const entries = ids.map((id, i) => `{ id: ${JSON.stringify(id)}, activate: a${i} }`)
      return {
        contents: `${imports.join("\n")}\nexport const features = [${entries.join(", ")}]`,
        loader: "ts",
        resolveDir: ".",
        watchDirs: ["src/features"]
      }
    })
  }
}

const options: BuildOptions = {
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
  sourcemap: watch || e2e,
  plugins: [featuresPlugin]
}

if (watch) await (await context(options)).watch()
else await build(options)
