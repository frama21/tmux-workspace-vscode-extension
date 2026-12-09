// Local oxlint JS plugin enforcing the folder/file structure rules (see global constraints).
// CommonJS export on purpose: the package is CJS, so an ESM `export` here makes Node warn on every lint run.

interface AstNode {
  type: string
  range: [number, number]
  parent?: AstNode | null
}
interface Declarator extends AstNode {
  id: { type: string; name?: string }
  init?: AstNode | null
}
interface VariableDeclaration extends AstNode {
  kind: string
  declarations: Declarator[]
}
interface ImportDeclaration extends AstNode {
  source: { value: unknown }
  importKind?: string
  specifiers: { importKind?: string }[]
}
interface ExportNamedDeclaration extends AstNode {
  declaration?: (AstNode & { declarations?: Declarator[] }) | null
}
interface RuleContext {
  filename?: string
  physicalFilename?: string
  sourceCode: { text: string }
  report(descriptor: { node: AstNode; message: string }): void
}
type Visitor = Record<string, (node: never) => void>
type Folder = "constants" | "types" | "helpers" | "api" | "services" | "views" | "commands"

const SUFFIX_BY_FOLDER: Record<Folder, string> = {
  constants: "constants",
  types: "types",
  helpers: "helpers",
  api: "api",
  services: "service",
  views: "view",
  commands: "commands"
}
const RANK: Record<Folder, number> = {
  constants: 0,
  types: 0,
  helpers: 1,
  api: 2,
  services: 3,
  views: 4,
  commands: 5
}
const KNOWN_SUFFIXES = new Set(Object.values(SUFFIX_BY_FOLDER))
const UPPER_SNAKE = /^[A-Z][A-Z0-9_]*$/

const isFolder = (name: string | undefined): name is Folder => name !== undefined && name in SUFFIX_BY_FOLDER
const isFn = (init: AstNode | null | undefined): boolean =>
  init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression"

const pathOf = (context: RuleContext): string =>
  (context.filename ?? context.physicalFilename ?? "").replaceAll("\\", "/")
const folderKind = (file: string): Folder | undefined => {
  const parts = file.split("/")
  if (!parts.includes("src")) return undefined
  // Only segments after the last src/ count; ancestors of the repo must not be classified.
  const dirs = parts.slice(parts.lastIndexOf("src") + 1, -1)
  for (let i = dirs.length - 1; i >= 0; i--) {
    const dir = dirs[i]
    if (isFolder(dir)) return dir
  }
  return undefined
}
const baseName = (file: string): string => file.split("/").at(-1) ?? ""
const fileSuffix = (file: string): string | undefined => {
  const parts = baseName(file)
    .replace(/\.d\.ts$/, ".ts")
    .split(".")
  return parts.length >= 3 ? parts.at(-2) : undefined
}
const isTypeOnly = (node: ImportDeclaration): boolean =>
  node.importKind === "type" || (node.specifiers.length > 0 && node.specifiers.every(s => s.importKind === "type"))

const rule = (message: string, make: (context: RuleContext, file: string) => Visitor) => ({
  meta: { type: "problem", docs: { description: message } },
  create: (context: RuleContext) => make(context, pathOf(context))
})

const typesInTypes = rule("interface/type declarations only in types/", (context, file) => {
  if (folderKind(file) === "types") return {}
  const check = (node: AstNode) => context.report({ node, message: "Declare types only in a types/ folder." })
  return { TSInterfaceDeclaration: check, TSTypeAliasDeclaration: check }
})

const constantsInConstants = rule("UPPER_SNAKE constants live only in constants/", (context, file) => {
  const inConstants = folderKind(file) === "constants"
  return {
    VariableDeclaration(node: VariableDeclaration) {
      if (node.kind !== "const") return
      const parent = node.parent
      const exported = parent?.type === "ExportNamedDeclaration"
      if (!exported && parent?.type !== "Program") return
      for (const d of node.declarations) {
        const name = d.id.type === "Identifier" ? d.id.name : undefined
        if (name === undefined) continue
        const upper = UPPER_SNAKE.test(name)
        if (inConstants && exported && !upper)
          context.report({ node: d, message: `Exported const "${name}" in constants/ must be UPPER_SNAKE.` })
        else if (!inConstants && upper)
          context.report({ node: d, message: `UPPER_SNAKE const "${name}" belongs in a constants/ folder.` })
      }
    }
  }
})

const noExportAll = rule("no export *", context => ({
  ExportAllDeclaration: (node: AstNode) =>
    context.report({ node, message: "Use explicit named re-exports, not export *." })
}))

const filePlacement = rule("suffix and folder must match", (context, file) => ({
  Program(node: AstNode) {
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
    ImportDeclaration(node: ImportDeclaration) {
      const src = node.source.value
      if (typeof src !== "string") return
      const report = (message: string) => context.report({ node, message })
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
      if (rank !== undefined && isFolder(target) && RANK[target] > rank)
        report(`${kind}/ must not import from higher layer ${target}/.`)
    }
  }
})

const requireExportJsdoc = rule("exported functions and classes need JSDoc", context => {
  const text = context.sourceCode.text
  return {
    ExportNamedDeclaration(node: ExportNamedDeclaration) {
      const d = node.declaration
      if (!d) return
      const needs =
        d.type === "FunctionDeclaration" ||
        d.type === "ClassDeclaration" ||
        (d.type === "VariableDeclaration" && (d.declarations ?? []).some(x => isFn(x.init)))
      if (needs && !text.slice(0, node.range[0]).trimEnd().endsWith("*/"))
        context.report({ node, message: "Exported function/class needs a JSDoc comment." })
    }
  }
})

module.exports = {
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
