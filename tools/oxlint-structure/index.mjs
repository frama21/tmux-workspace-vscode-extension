// Local oxlint JS plugin enforcing the folder/file structure rules (see global constraints).
const SUFFIX_BY_FOLDER = {
  constants: "constants",
  types: "types",
  helpers: "helpers",
  api: "api",
  services: "service",
  views: "view",
  commands: "commands"
}
const RANK = { constants: 0, types: 0, helpers: 1, api: 2, services: 3, views: 4, commands: 5 }
const KNOWN_SUFFIXES = new Set(Object.values(SUFFIX_BY_FOLDER))
const isFn = init => init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression"
const UPPER_SNAKE = /^[A-Z][A-Z0-9_]*$/

const pathOf = context => (context.filename ?? context.physicalFilename).replaceAll("\\", "/")
const folderKind = file => {
  const parts = file.split("/")
  // Only segments after the last src/ count; ancestors of the repo must not be classified.
  const dirs = parts.slice(parts.lastIndexOf("src") + 1, -1)
  if (!parts.includes("src")) return undefined
  for (let i = dirs.length - 1; i >= 0; i--) if (dirs[i] in SUFFIX_BY_FOLDER) return dirs[i]
  return undefined
}
const baseName = file => file.split("/").at(-1)
const fileSuffix = file => {
  const parts = baseName(file).split(".")
  return parts.length >= 3 ? parts.at(-2) : undefined
}
const isTypeOnly = node =>
  node.importKind === "type" || (node.specifiers.length > 0 && node.specifiers.every(s => s.importKind === "type"))

/** @param {string} message @param {(context: any, file: string) => object} make */
const rule = (message, make) => ({
  meta: { type: "problem", docs: { description: message } },
  create: context => make(context, pathOf(context))
})

const typesInTypes = rule("interface/type declarations only in types/", (context, file) => {
  if (folderKind(file) === "types") return {}
  const check = node => context.report({ node, message: "Declare types only in a types/ folder." })
  return { TSInterfaceDeclaration: check, TSTypeAliasDeclaration: check }
})

const constantsInConstants = rule("UPPER_SNAKE constants live only in constants/", (context, file) => {
  const inConstants = folderKind(file) === "constants"
  return {
    VariableDeclaration(node) {
      if (node.kind !== "const") return
      const parent = node.parent
      const exported = parent?.type === "ExportNamedDeclaration"
      if (!exported && parent?.type !== "Program") return
      for (const d of node.declarations) {
        if (d.id.type !== "Identifier") continue
        const upper = UPPER_SNAKE.test(d.id.name)
        if (inConstants && exported && !upper)
          context.report({ node: d, message: `Exported const "${d.id.name}" in constants/ must be UPPER_SNAKE.` })
        else if (!inConstants && upper)
          context.report({ node: d, message: `UPPER_SNAKE const "${d.id.name}" belongs in a constants/ folder.` })
      }
    }
  }
})

const noExportAll = rule("no export *", context => ({
  ExportAllDeclaration: node => context.report({ node, message: "Use explicit named re-exports, not export *." })
}))

const filePlacement = rule("suffix and folder must match", (context, file) => ({
  Program(node) {
    const kind = folderKind(file)
    const name = baseName(file)
    const suffix = fileSuffix(file)
    const known = suffix !== undefined && KNOWN_SUFFIXES.has(suffix)
    if (kind) {
      if (/^index\.[cm]?[jt]s$/.test(name) || suffix === SUFFIX_BY_FOLDER[kind]) return
      context.report({ node, message: `Files in ${kind}/ must be named *.${SUFFIX_BY_FOLDER[kind]}.ts.` })
    } else if (known) {
      context.report({ node, message: `*.${suffix}.ts files must live in their own folder.` })
    }
  }
}))

const layerDirection = rule("imports flow from higher to lower layers via barrels", (context, file) => {
  const kind = folderKind(file)
  const rank = kind === undefined ? undefined : RANK[kind]
  return {
    ImportDeclaration(node) {
      const src = node.source.value
      if (typeof src !== "string") return
      const report = message => context.report({ node, message })
      if (src === "vscode") {
        if (rank !== undefined && rank <= 2 && !isTypeOnly(node))
          report(`${kind}/ may import "vscode" only with import type.`)
        return
      }
      if (src.startsWith("@/features/")) {
        if (src.split("/").length > 3) report("Import other features only through @/features/<name>.")
        return
      }
      if (!src.startsWith("../")) return
      const segs = src.replace(/^(\.\.\/)+/, "").split("/")
      if (segs.length > 1) return report("Import through the folder barrel, not a deep path.")
      const target = segs[0]
      if (rank !== undefined && target !== undefined && target in RANK && RANK[target] > rank)
        report(`${kind}/ must not import from higher layer ${target}/.`)
    }
  }
})

const requireExportJsdoc = rule("exported functions and classes need JSDoc", context => {
  const text = context.sourceCode.text
  return {
    ExportNamedDeclaration(node) {
      const d = node.declaration
      if (!d) return
      const needs =
        d.type === "FunctionDeclaration" ||
        d.type === "ClassDeclaration" ||
        (d.type === "VariableDeclaration" && d.declarations.some(x => isFn(x.init)))
      if (needs && !text.slice(0, node.range[0]).trimEnd().endsWith("*/"))
        context.report({ node, message: "Exported function/class needs a JSDoc comment." })
    }
  }
})

export default {
  meta: { name: "structure" },
  rules: {
    "types-in-types": typesInTypes,
    "constants-in-constants": constantsInConstants,
    "no-export-all": noExportAll,
    "file-placement": filePlacement,
    "layer-direction": layerDirection,
    "require-export-jsdoc": requireExportJsdoc
  }
}
