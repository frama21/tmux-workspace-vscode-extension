# tmux-integrated Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a VS Code extension, installed locally from a `.vsix` and not from the Marketplace. It manages tmux
sessions from a sidebar TreeView and from the terminal `+` dropdown.

**Architecture:**
- There are three isolated features under `src/features/`:
  - `sessions`: the core. It talks to tmux and owns the attach, create and delete commands.
  - `sessions-view`: the sidebar TreeView.
  - `terminal-profile`: the entry in the terminal `+` dropdown.
- `src/app/` loads every feature from one registry array, each in its own try/catch.
- Lower layers (`constants`, `types`, `helpers`, `api`) never import `vscode` at runtime. Unit tests can therefore
  run in plain Vitest.
- A local oxlint JS plugin enforces the folder and layer rules.

**Tech Stack:**
- TypeScript 7.0.2 (strict)
- esbuild 0.28.2: one minified CJS bundle
- oxlint 1.97.0, with a local plugin in `.mjs`
- Prettier 3.10.2
- Vitest 5.1.2: unit and integration tests
- `@vscode/test-cli` 0.0.15 and `@vscode/test-electron` 3.1.0: E2E
- `@vscode/vsce` 4.1.1
- `@types/vscode` 1.146.0
- `@types/node` 24
- tmux 3.6, Node 24

**Spec:** `docs/superpowers/specs/2026-12-09-tmux-integrated-design.md`. Read it before any task. It holds the
user's decisions and the reasons for them.

## Global Constraints

- `package.json`:
  - `name: "tmux-integrated"`, `publisher: "local"`
  - `engines.vscode: "^1.146.0"`
  - `main: "./dist/extension.js"`
  - `extensionKind: ["workspace"]`
  - `activationEvents: []`. Since VS Code 1.74 they are generated from `contributes`. Never use `*` or
    `onStartupFinished`.
- **No runtime `dependencies`.** Everything is in `devDependencies`. The bundle uses only `vscode`, which is
  external, and `node:` built-ins.
- **Never touch the user's real tmux server in tests:**
  - Integration tests use runner option `socketName: "tmux-integrated-test"`.
  - E2E tests set `TMUX=""` and `TMUX_TMPDIR=<existing mkdtemp dir>`.
- tmux is only ever called through `execFile("tmux", args)`, never through a shell. Session targets always use
  exact match: `=<name>`.
- Prettier config, verbatim:
  `{"semi":false,"printWidth":115,"singleQuote":false,"arrowParens":"avoid","trailingComma":"none","endOfLine":"auto","tabWidth":2}`
- `tsconfig`:
  - `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
    `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`
  - `module: "preserve"`, `moduleResolution: "bundler"`, `target: "es2024"`
  - `paths: {"@/*": ["./src/*"]}`
  - No `any`, and no `as` casts that hide errors.
- File and folder rules. `src/**` only; tests and `src/test/**` are exempt.
  - `interface` and `type` declarations only in `types/`.
  - Top-level `UPPER_SNAKE` constants only in `constants/`, where every exported const must be `UPPER_SNAKE`.
  - No `export *`.
  - Each suffix lives only in its folder, and each folder's files carry its suffix: `*.constants.ts`,
    `*.types.ts`, `*.helpers.ts`, `*.api.ts`, `*.service.ts`, `*.view.ts`, `*.commands.ts`.
  - Every folder has an `index.ts` barrel with explicit named re-exports.
  - Imports across folders go through barrels only.
  - Imports across features go only through `@/features/<name>`.
- Layer ranks: `constants`=`types`=0, `helpers`=1, `api`=2, `services`=3, `views`=4, `commands`=5. A file may
  import only from equal or lower ranks. Ranks ≤2 may import `vscode` only with `import type`.
- Limits:
  - `max-lines`: 300 per file.
  - `max-lines-per-function`: 100.
  - JSDoc is required on every exported function and class.
- Polling interval: `3000` ms, and only while the view is visible.
- Every tmux call has a timeout of `5000` ms.
- Size budgets: `dist/extension.js` < 50 KB, `.vsix` < 100 KB, and activation < 20 ms.
- Git: the folder is not a repo yet. Task 1 runs `git init`. Commit messages carry no attribution lines.

## Review Focus

1. **Name-prefix collision.** Killing or attaching `dev` must never affect `dev2`. tmux matches targets by
   prefix unless `=` is used. Integration test: Task 2.
2. **tmux installed but no server running**, including a socket file left behind after the server died. The
   sidebar shows the empty welcome view, with no error popup. tmux stderr is either `error connecting to …` or
   `no server running on …`. Unit and integration tests: Task 2.
3. **Session names with spaces, `#`, unicode, or invalid characters.**
   - `my sess` and `#x` must work end to end.
   - An empty name, whitespace only, `:`, `.` or control characters must be rejected before tmux runs.
   - Tests: Task 2.
4. **The terminal for a session already exited** because the session was killed outside VS Code. ▶ must not
   "focus" a dead terminal. It disposes it and opens a new one. Unit test: Task 3.
5. **tmux hangs or is slow.** Polling must not stack calls: there is an in-flight guard, and the runner times out
   at 5 s. A failed poll keeps the last good tree. Unit test: Task 5.

---

### Task 1: Tooling scaffold + structure lint plugin

**Files:**
- Create: `package.json`, `tsconfig.json`, `.prettierrc.json`, `.prettierignore`, `.oxlintrc.json`,
  `esbuild.mjs`, `vitest.config.ts`, `.vscodeignore`, `.gitignore`, `resources/tmux.svg`
- Create: `tools/oxlint-structure/index.mjs`
- Create: `tools/oxlint-structure/fixtures/src/features/demo/**` (one violating file per rule)
- Test: `tools/oxlint-structure/structure.test.ts`

**Interfaces:**
- Produces these npm scripts:
  - `build`: `node esbuild.mjs`
  - `watch`: `node esbuild.mjs --watch`
  - `typecheck`: `tsc --noEmit`
  - `lint`: `oxlint --max-warnings 0`
  - `format`: `prettier --write .`
  - `format:check`: `prettier --check .`
  - `test:unit`: `vitest run --project unit`
  - `test:integration`: `vitest run --project integration`
  - `test:e2e`: `node esbuild.mjs --e2e && vscode-test`
  - `test`: unit, then integration, then e2e
  - `check`: typecheck, then lint, then format:check, then test:unit, then test:integration
  - `package`: `vsce package --no-dependencies --skip-license --allow-missing-repository`
  - `install:local`: `code --install-extension tmux-integrated-0.1.0.vsix --force`
- Produces the plugin `structure`, with rules:
  - `types-in-types`
  - `constants-in-constants`
  - `no-export-all`
  - `file-placement`
  - `layer-direction`
  - `require-export-jsdoc`
- Produces Vitest projects:
  - `unit`: include `src/**/tests/unit-test/**/*.test.ts` and `tools/**/*.test.ts`. Alias `vscode` →
    `src/test/global-mocks/vscode.ts`.
  - `integration`: include `src/**/tests/integration-test/**/*.test.ts`.
  - Both projects alias `@` → `src`.

- [ ] **Step 1:** Run `git init` and write `.gitignore` (`node_modules`, `dist`, `out`, `.vscode-test`, `*.vsix`).
  Then run
  `bun add -d typescript@7.0.2 oxlint@1.97.0 prettier@3.10.2 vitest@5.1.2 esbuild@0.28.2 @types/vscode@1.146.0 @types/node@24 @vscode/vsce@4.1.1 @vscode/test-cli@0.0.15 @vscode/test-electron@3.1.0`.
  Write the config files listed above with the Global Constraints values. Notes:
  - `.oxlintrc.json` has `plugins: ["typescript","import","jsdoc","unicorn","oxc","vitest"]`,
    `categories: {correctness: "error", suspicious: "warn"}` and `jsPlugins: ["./tools/oxlint-structure/index.mjs"]`.
  - Rules: `import/no-cycle`, `max-lines` (300), and `max-lines-per-function` (100).
  - The `structure/*` rules are on for `src/**`. An override turns them off for `**/tests/**` and `src/test/**`.
  - `ignorePatterns` contains `tools/oxlint-structure/fixtures/**`.
  - `.vscodeignore` excludes everything except `dist/extension.js`, `package.json`, `README.md` and `resources/`.
- [ ] **Step 2: Write the failing test** in `structure.test.ts`.
  - The test runs `node_modules/.bin/oxlint -c .oxlintrc.json --ignore-pattern '!**' <fixture>` (no ignore) on each fixture.
  - It asserts that the output contains the expected rule ID.

  | Fixture (under `fixtures/src/features/demo/`) | Must report |
  | --- | --- |
  | `helpers/bad.helpers.ts` declaring `export type X = number` | `types-in-types` |
  | `services/bad.service.ts` with `const MAX_X = 1` | `constants-in-constants` |
  | `constants/bad.constants.ts` with `export const maxX = 1` | `constants-in-constants` |
  | `helpers/index.ts` with `export * from "./a.helpers"` | `no-export-all` |
  | `services/misplaced.helpers.ts` | `file-placement` |
  | `helpers/plain.ts` (no suffix) | `file-placement` |
  | `helpers/up.helpers.ts` importing `"../services"` | `layer-direction` |
  | `helpers/vs.helpers.ts` with `import { window } from "vscode"` | `layer-direction` |
  | `services/deep.service.ts` importing `"../helpers/x.helpers"` | `layer-direction` (deep path) |
  | `services/cross.service.ts` importing `"@/features/other/services"` | `layer-direction` (cross-feature deep) |
  | `helpers/nodoc.helpers.ts` with an exported function and no `/** */` | `require-export-jsdoc` |

  Also add a negative case: `helpers/ok.helpers.ts`, which uses
  `import type { Uri } from "vscode"` and has a documented export, must report nothing.
- [ ] **Step 3:** Run `bunx vitest run --project unit tools`. Expected: FAIL. The rules do not exist yet.
- [ ] **Step 4: Implement `tools/oxlint-structure/index.mjs`.**
  - It is an ESM default export `{ meta: { name: "structure" }, rules: {...} }`. oxlint requires `.mjs`
    (verified).
  - The folder kind is the nearest path segment in `SUFFIX_BY_FOLDER = {constants, types, helpers, api, services:"service", views:"view", commands}`.
  - `layer-direction` resolves a relative import's first segment, e.g. `../services` → `services`.
  - `layer-direction` also rejects deep paths: more than one segment after `../`, or anything after
    `@/features/<name>`.
  - `require-export-jsdoc` checks that the text just before an `ExportNamedDeclaration` that holds a function or
    class ends with `*/`. Use `context.sourceCode`.
- [ ] **Step 5:** Run `bunx vitest run --project unit tools`. Expected: PASS. Also run `bun run lint`. Expected:
  0 problems, because the fixtures are ignored.
- [ ] **Step 6:** Copy the approved spec into the repo if it is missing. Then run `bun run format` and commit:
  `chore: scaffold tooling and structure lint rules`.

### Task 2: `sessions` core — parse, validate, run tmux, service

**Files:**
- Create in `src/features/sessions/`:
  - `types/sessions.types.ts`
  - `constants/tmux.constants.ts`
  - `helpers/tmux-format.helpers.ts`
  - `helpers/session-name.helpers.ts`
  - `api/tmux.api.ts`
  - `services/tmux-sessions.service.ts`
  - a barrel `index.ts` in each folder
- Test:
  - `tests/unit-test/helpers/tmux-format.test.ts`
  - `tests/unit-test/helpers/session-name.test.ts`
  - `tests/unit-test/services/tmux-sessions.test.ts`
  - `tests/integration-test/tmux-sessions.test.ts`
  - `tests/fixtures/list-panes.fixtures.ts`

**Interfaces (Produces):**
```ts
// types
interface TmuxPane { readonly id: string; readonly pid: number; readonly command: string }
interface TmuxWindow { readonly index: number; readonly name: string; readonly panes: readonly TmuxPane[] }
interface TmuxSession { readonly id: string; readonly name: string; readonly attached: boolean;
  readonly serverPid: number; readonly windows: readonly TmuxWindow[] }
interface TmuxTarget { readonly session: string; readonly windowIndex?: number; readonly paneId?: string }
interface SessionsSnapshot { readonly raw: string; readonly sessions: readonly TmuxSession[] }
type TmuxRunner = (args: readonly string[]) => Promise<string>
interface TmuxRunnerOptions { readonly socketName?: string }
interface SessionsService { list(): Promise<SessionsSnapshot>; create(name: string): Promise<void>;
  kill(name: string): Promise<void>; select(target: TmuxTarget): Promise<void> }
// constants
FIELD_SEPARATOR = "\u001f"   // verified: tmux passes it through raw
LIST_FORMAT = ["#{session_name}","#{session_id}","#{session_attached}","#{pid}","#{window_index}",
  "#{window_name}","#{pane_id}","#{pane_pid}","#{pane_current_command}"].join(FIELD_SEPARATOR)
TMUX_TIMEOUT_MS = 5000
NO_SERVER_PATTERNS = [/no server running/, /error connecting to/]
// helpers
parseListPanes(stdout: string): TmuxSession[]        // groups by session then window, keeps tmux order
validateSessionName(input: string): string | undefined // error message, or undefined when valid
// api
class TmuxNotFoundError extends Error {}               // tmux binary missing (ENOENT)
class TmuxCommandError extends Error { readonly stderr: string }
createTmuxRunner(options?: TmuxRunnerOptions): TmuxRunner // execFile, prepends ["-L", socketName] when given
// services
createSessionsService(run: TmuxRunner): SessionsService
```
- `list` runs `["list-panes","-a","-F",LIST_FORMAT]`. A `TmuxCommandError` whose stderr matches
  `NO_SERVER_PATTERNS` becomes `{raw:"", sessions:[]}`. `TmuxNotFoundError` propagates.
- `create(n)` runs `["new-session","-d","-s",n]`.
- `kill(n)` runs `["kill-session","-t",`=${n}`]`.
- `select(t)`:
  - runs `["select-window","-t",`=${t.session}:${t.windowIndex}`]` when `windowIndex` is set;
  - then `["select-pane","-t",t.paneId]` when `paneId` is set;
  - does nothing when only the session is given.

- [ ] **Step 1: Write failing unit tests.**
  - `parseListPanes`:
    - fixture with 2 sessions, where `my sess` has 2 windows and window 0 has 2 panes → exact nested structure,
      `serverPid` numbers, and `attached` true for `"1"`;
    - `""` → `[]`;
    - a line with 8 fields is skipped;
    - a trailing newline is handled.
  - `validateSessionName`:
    - `""`, `"   "`, `"a:b"`, `"a.b"` and `"a\nb"` each return a message;
    - `"my sess"`, `"#x"` and `"dev-2"` return `undefined`.
  - Service, with a fake runner that records args:
    - `kill("dev")` called the runner with `["kill-session","-t","=dev"]`;
    - stderr `error connecting to /tmp/x (No such file or directory)` → `sessions: []`;
    - stderr `no server running on /tmp/x` → `[]`;
    - `TmuxNotFoundError` rejects `list()`;
    - `select({session:"s",windowIndex:1,paneId:"%3"})` → exactly the two calls, in order.
- [ ] **Step 2:** Run `bun run test:unit`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the types, constants, helpers, api and service with the signatures above.
  - The `api` sets `{ timeout: TMUX_TIMEOUT_MS }` on `execFile`.
  - `code === "ENOENT"` → `TmuxNotFoundError`.
  - A non-zero exit → `TmuxCommandError(stderr)`.
- [ ] **Step 4:** Run `bun run test:unit`. Expected: PASS.
- [ ] **Step 5: Write the integration test.** Use `createTmuxRunner({socketName:"tmux-integrated-test"})`, and
  run `kill-server` in `afterAll`, ignoring errors.
  - Before any server exists, `list()` returns `[]`.
  - `create("dev")`, `create("dev2")` and `create("my sess")` all succeed. `list()` then shows 3 sessions, each
    `serverPid > 0` and `panes[0].pid > 0`.
  - `create("dev")` again rejects with `TmuxCommandError` (duplicate).
  - `kill("dev")` leaves `dev2` and `my sess` present.
  - `kill("my sess")` works.
- [ ] **Step 6:** Run `bun run test:integration`. Expected: PASS. Then run `tmux list-sessions` and confirm the
  user's real sessions are unchanged.
- [ ] **Step 7:** Run `bun run check`. Expected: green. Commit: `feat(sessions): tmux client, parser and service`.

### Task 3: `sessions` — terminal attach, commands, feature entry

**Files:**
- Create in `src/features/sessions/`:
  - `helpers/terminal-name.helpers.ts`
  - `helpers/command-args.helpers.ts`
  - `services/session-terminal.service.ts`
  - `services/sessions-events.service.ts`
  - `commands/sessions.commands.ts`
  - `index.ts`
  - `README.md`
- Create: `src/test/global-mocks/vscode.ts`
- Test:
  - `tests/unit-test/services/session-terminal.test.ts`
  - `tests/unit-test/helpers/command-args.test.ts`
  - `tests/unit-test/commands/sessions-commands.test.ts`

**Interfaces:**
- Consumes everything from Task 2.
- Produces:
```ts
COMMAND_IDS = { create: "tmuxIntegrated.create", attach: "tmuxIntegrated.attach", delete: "tmuxIntegrated.delete" }
terminalName(session: string): string                 // "tmux: <session>"
toTarget(arg: unknown): TmuxTarget | undefined          // accepts { target: TmuxTarget } from tree nodes; validates shape
attachSession(target: TmuxTarget, service: SessionsService): Promise<void>
onDidChangeSessions: vscode.Event<void>                 // from sessions-events.service; fired after create/delete/attach
notifySessionsChanged(): void
registerSessionsCommands(service: SessionsService): vscode.Disposable[]
// features/sessions/index.ts — the public API, kept narrow:
export { activate, createSessionsService, createTmuxRunner, attachSession, terminalName,
  validateSessionName, onDidChangeSessions, TmuxNotFoundError, COMMAND_IDS }
export type { TmuxSession, TmuxWindow, TmuxPane, TmuxTarget, SessionsSnapshot, SessionsService }
activate(context: vscode.ExtensionContext): void       // registers commands; pushes disposables
```
- `attachSession`:
  1. Calls `service.select(target)`.
  2. Looks in `window.terminals` for one named `terminalName(target.session)`.
  3. If it finds one whose `exitStatus === undefined`, it calls `.show()`.
  4. If it finds one that has exited, it calls `dispose()` and falls through to step 5.
  5. Otherwise it calls `createTerminal({ name, shellPath: "tmux", shellArgs: ["attach-session","-t",`=${s}`] })`
     and `.show()`.
- Commands, when there is no argument (command palette): attach and delete show a QuickPick of
  `service.list()` names.
- Create: InputBox with `validateInput: validateSessionName`. Then `service.create`.
- Delete: `showWarningMessage(..., { modal: true }, "Kill")`, then `kill`.
- A tmux error shows `showErrorMessage` with the stderr text.
- Every successful action calls `notifySessionsChanged()`.

- [ ] **Step 1: Write the vscode mock.** It holds only what the tests use:
  - `window.terminals`, `createTerminal`, `showQuickPick`, `showInputBox`, `showWarningMessage`,
    `showErrorMessage`
  - `commands.registerCommand`
  - `EventEmitter`
  - each one as a `vi.fn()` that a test can reset.
- [ ] **Step 2: Write failing tests.**
  - `toTarget`:
    - `{target:{session:"a"}}` → `{session:"a"}`;
    - `undefined`, `{}`, `{target:{session:1}}` → `undefined`.
  - `attachSession`:
    - an existing live terminal named `tmux: dev` → `show` called, `createTerminal` not called;
    - an existing terminal with `exitStatus` set → `dispose` and `createTerminal`, with
      `shellArgs:["attach-session","-t","=dev"]`;
    - none → created with `name:"tmux: dev"`;
    - a target with `windowIndex:1` → `service.select` called before the terminal lookup.
  - Delete command with the user answering `undefined` (cancel) → `kill` not called.
  - Delete command with `"Kill"` → `kill("dev")`, and the change event fired.
- [ ] **Step 3:** Run `bun run test:unit`. Expected: FAIL.
- [ ] **Step 4:** Implement the files with the signatures above. Write `README.md` with:
  - purpose;
  - public API;
  - contributed command IDs;
  - "required by sessions-view and terminal-profile".
- [ ] **Step 5:** Run `bun run test:unit`. Expected: PASS. Then run `bun run check`. Expected: green.
- [ ] **Step 6:** Commit: `feat(sessions): attach terminal and session commands`.

### Task 4: `app` loader, manifest, build

**Files:**
- Create in `src/app/`:
  - `types/feature.types.ts`
  - `constants/features.constants.ts`
  - `services/feature-loader.service.ts`
  - `extension.ts`
  - barrels
- Modify: `package.json` (`contributes`)
- Test: `src/app/tests/unit-test/feature-loader.test.ts`

**Interfaces:**
- Consumes `activate` from `@/features/sessions`.
- Produces:
```ts
interface Feature { readonly id: string; activate(context: vscode.ExtensionContext): void | Promise<void> }
FEATURES: readonly Feature[]   // [{ id: "sessions", activate }] — Tasks 5 and 6 append their entry
loadFeatures(features: readonly Feature[], context: vscode.ExtensionContext, log: vscode.LogOutputChannel): Promise<void>
// extension.ts: activate(context) → creates LogOutputChannel "tmux-integrated" → loadFeatures(FEATURES, …); deactivate() {}
```
- `contributes` for the sessions commands, with icons:
  - `$(add)`: create, title "Create tmux Session"
  - `$(play)`: attach, title "Attach"
  - `$(trash)`: delete, title "Kill Session"

- [ ] **Step 1: Write the failing test.**
  - Given features `[A throws, B ok]`, `loadFeatures` resolves.
  - B's activate was still called.
  - `log.error` was called once, with a message containing A's id.
- [ ] **Step 2:** Run `bun run test:unit`. Expected: FAIL.
- [ ] **Step 3:** Implement the loader. It runs each feature activate in its own `try/catch`, sequentially.
  Implement `extension.ts` and `esbuild.mjs`:
  - entry `src/app/extension.ts`, `bundle`, `minify`, `format:"cjs"`, `platform:"node"`, `target:"node22"`;
  - `external:["vscode"]`, `outfile:"dist/extension.js"`;
  - `--watch` support.
- [ ] **Step 4:** Run `bun run test:unit && bun run build`. Expected: PASS, and `dist/extension.js` exists.
  `wc -c dist/extension.js` < 51200.
- [ ] **Step 5:** Run `bun run check`. Commit: `feat(app): feature loader and extension entry`.

### Task 5: `sessions-view` — sidebar TreeView

**Files:**
- Create in `src/features/sessions-view/`:
  - `types/session-tree.types.ts`
  - `constants/session-tree.constants.ts`
  - `helpers/tree-label.helpers.ts`
  - `views/session-tree.view.ts`
  - `commands/sessions-view.commands.ts`
  - `index.ts`
  - `README.md`
- Modify:
  - `src/app/constants/features.constants.ts`: add the entry.
  - `package.json`: `viewsContainers`, `views`, `viewsWelcome`, `menus`, and the `tmuxIntegrated.refresh`
    command `$(refresh)`.
- Test:
  - `tests/unit-test/helpers/tree-label.test.ts`
  - `tests/unit-test/views/session-tree.test.ts`

**Interfaces:**
- Consumes from `@/features/sessions`: `createSessionsService`, `createTmuxRunner`, `onDidChangeSessions`,
  `TmuxNotFoundError`, and the types.
- Produces:
```ts
type SessionTreeNode =
  | { readonly kind: "session"; readonly session: TmuxSession; readonly target: TmuxTarget }
  | { readonly kind: "window"; readonly window: TmuxWindow; readonly target: TmuxTarget }
  | { readonly kind: "pane"; readonly pane: TmuxPane; readonly target: TmuxTarget }
VIEW_ID = "tmuxIntegrated.sessions"; REFRESH_COMMAND_ID = "tmuxIntegrated.refresh"
POLL_INTERVAL_MS = 3000; TMUX_MISSING_CONTEXT_KEY = "tmuxIntegrated.tmuxMissing"
sessionDescription(s: TmuxSession): string      // "pid 4121" or "pid 4121 · ● attached"
windowLabel(w: TmuxWindow): string              // "0: nvim"
paneDescription(p: TmuxPane): string            // "pid 4133 · nvim"
nodeAccessibilityLabel(node: SessionTreeNode): string // e.g. "tmux session dev, server pid 4121, attached"
class SessionTreeView implements vscode.TreeDataProvider<SessionTreeNode>, vscode.Disposable {
  constructor(service: SessionsService); refresh(): Promise<void>; setVisible(visible: boolean): void }
```
- The view keeps the last snapshot and fires `onDidChangeTreeData` only when `raw` changes.
- `setVisible(true)` refreshes, then starts `setInterval(POLL_INTERVAL_MS)`. `setVisible(false)` clears it.
- In-flight guard: a tick is skipped while the previous `list()` is still pending.
- On `TmuxNotFoundError`, it sets the context key to `true` and shows an empty tree.
- On any other error, it logs and keeps the last snapshot.
- Tree items:
  - `id`: the session id, `${sessionId}:${windowIndex}`, or the pane id, so the expand state survives a refresh.
  - `contextValue`: `kind`.
  - No `command`: clicking only selects the row.
  - Each item sets `accessibilityInformation` and a `tooltip`.
- `index.ts` `activate`:
  - creates the view with `createTreeView(VIEW_ID, { treeDataProvider, showCollapseAll: true })`;
  - wires `onDidChangeVisibility` → `setVisible`, and `onDidChangeSessions` → `refresh`;
  - registers the refresh command;
  - spawns nothing until the view is visible.
- Manifest menus:
  - `view/title`: create and refresh, when `view == tmuxIntegrated.sessions`.
  - `view/item/context` inline:
    - attach, when `viewItem =~ /^(session|window|pane)$/`;
    - delete, when `viewItem == session`.
  - `viewsWelcome`:
    - when `!tmuxIntegrated.tmuxMissing`: "No tmux sessions." plus a `[Create tmux Session](command:tmuxIntegrated.create)` button;
    - when `tmuxIntegrated.tmuxMissing`: "tmux was not found on this machine."

- [ ] **Step 1: Write failing tests.**
  - Label helpers: the exact strings shown in the comments above.
  - `SessionTreeView`, with a fake service and fake timers:
    - `setVisible(false)` → no `list()` calls after 10 s;
    - `setVisible(true)` → one immediate call, then one per 3000 ms;
    - the same `raw` twice → `onDidChangeTreeData` fired once;
    - a `list()` that never resolves → after 9000 ms, still exactly 1 call (in-flight guard);
    - `list()` rejects with a generic `Error` after a good snapshot → `getChildren()` still returns the old sessions;
    - `TmuxNotFoundError` → `executeCommand("setContext","tmuxIntegrated.tmuxMissing",true)`;
    - `getChildren(sessionNode)` → window nodes whose `target` is `{session, windowIndex}`, and pane nodes whose
      target also has `paneId`.
- [ ] **Step 2:** Run `bun run test:unit`. Expected: FAIL.
- [ ] **Step 3:** Implement, add the feature to `FEATURES`, and add the manifest contributions.
- [ ] **Step 4:** Run `bun run test:unit`. Expected: PASS. Then run `bun run check && bun run build`.
- [ ] **Step 5:** Commit: `feat(sessions-view): sidebar tree with polling while visible`.

### Task 6: `terminal-profile` — `+` dropdown entry

**Files:**
- Create in `src/features/terminal-profile/`:
  - `constants/terminal-profile.constants.ts`
  - `services/terminal-profile.service.ts`
  - `index.ts`
  - `README.md`
- Modify:
  - `src/app/constants/features.constants.ts`
  - `package.json`: `contributes.terminal.profiles: [{ "id": "tmuxIntegrated.profile", "title": "tmux", "icon": "terminal-tmux" }]`
- Test: `tests/unit-test/services/terminal-profile.test.ts`

**Interfaces:**
- Consumes from `@/features/sessions`: `createSessionsService`, `createTmuxRunner`, `validateSessionName`,
  `terminalName`, `TmuxNotFoundError`.
- Produces:
```ts
PROFILE_ID = "tmuxIntegrated.profile"; NEW_SESSION_LABEL = "$(add) New session…"
resolveTmuxProfile(service: SessionsService): Promise<vscode.TerminalProfile | undefined>
```
- Flow:
  1. Show a QuickPick of the existing session names plus `NEW_SESSION_LABEL`.
  2. Picking "new" opens an InputBox validated with `validateSessionName`.
  3. Return `new TerminalProfile({ name: terminalName(n), shellPath: "tmux", shellArgs: ["new-session","-A","-s",n] })`.
  4. A cancel at any step returns `undefined`.
  5. `TmuxNotFoundError` → `showErrorMessage` and `undefined`.
- The profile always opens a new client. This is the deliberate exception in the spec.

- [ ] **Step 1: Write failing tests.**
  - Pick `"dev"` → a profile with `shellArgs:["new-session","-A","-s","dev"]` and `name:"tmux: dev"`.
  - Pick new, then type `"x y"` → `-s "x y"`.
  - Cancel the QuickPick → `undefined`.
  - `list` rejects with `TmuxNotFoundError` → error shown and `undefined`.
- [ ] **Step 2:** Run `bun run test:unit`. Expected: FAIL.
- [ ] **Step 3:** Implement. `activate` registers `window.registerTerminalProfileProvider(PROFILE_ID, …)`. Add the
  feature to `FEATURES`.
- [ ] **Step 4:** Run `bun run test:unit`. Expected: PASS. Then run `bun run check && bun run build`.
- [ ] **Step 5:** Commit: `feat(terminal-profile): tmux entry in terminal + dropdown`.

### Task 7: E2E, packaging, budgets

**Files:**
- Create: `.vscode-test.mjs`
- Create: `src/features/sessions/tests/e2e-test/sessions.e2e.ts`
- Create: `src/features/sessions-view/tests/e2e-test/activation.e2e.ts`
- Create: `src/features/terminal-profile/tests/e2e-test/profile.e2e.ts`
- Modify: `esbuild.mjs` (the `--e2e` flag bundles `src/**/tests/e2e-test/*.e2e.ts` → `out/e2e/*.test.js`, with
  `vscode` external)
- Create: `README.md`. It covers install from `.vsix`, the scripts, and the features.

**Interfaces:**
- Consumes the command IDs from Tasks 3 and 5, `PROFILE_ID`, and the extension ID `local.tmux-integrated`.

- [ ] **Step 1: Write `.vscode-test.mjs`.**
  - It uses `defineConfig`, with `files: "out/e2e/**/*.test.js"` and `launchArgs: ["--disable-extensions"]`.
  - `env`:
    - `TMUX: ""`
    - `TMUX_TMPDIR`: a `fs.mkdtempSync(os.tmpdir() + "/ti-e2e-")` created **before** launch. tmux falls back
      to the real server if the dir does not exist.
  - Mocha: `ui: "tdd"`, `timeout: 20000`.
- [ ] **Step 2: Write the E2E tests** (mocha `suite`/`test`, `node:assert`).
  - **Activation:**
    - at start, `extensions.getExtension("local.tmux-integrated").isActive === false`;
    - after `executeCommand("workbench.view.extension.tmuxIntegrated")` it becomes `true` within 5 s.
  - **Sessions:**
    - stub `window.showInputBox` to return `"e2e"`, then run `tmuxIntegrated.create` → `tmux list-sessions`
      (same env) contains `e2e`;
    - `tmuxIntegrated.attach` with `{target:{session:"e2e"}}` twice → exactly one terminal named `tmux: e2e`;
    - stub `showWarningMessage` to return `"Kill"`, then run delete → the session is gone.
  - **Profile:** `getExtension(...).packageJSON.contributes.terminal.profiles[0].id === "tmuxIntegrated.profile"`.
- [ ] **Step 3:** Run `xvfb-run -a bun run test:e2e`. Expected: all pass. If `xvfb-run` is missing, stop and ask
  the user to run `sudo apt install xvfb`. Do not install it yourself.
- [ ] **Step 4:** Run `bun run package`. Expected: `tmux-integrated-0.1.0.vsix` < 102400 bytes (`ls -l`), and
  `unzip -l` lists only `dist/extension.js`, `package.json`, `README.md`, `resources/` and the manifest files.
- [ ] **Step 5:** Run `bun run install:local`, then the manual checks from the spec's Verification §4 on this
  remote. Activation must be < 20 ms in "Developer: Show Running Extensions". Report the results to the user,
  and ask them to repeat on local VS Code.
- [ ] **Step 6: Isolation check.**
  1. Temporarily remove `sessions-view` from `FEATURES` and run `bun run build`.
  2. Reload, open the `+` dropdown and pick tmux. It still works, and nothing shows in the error log.
  3. Restore the entry.
- [ ] **Step 7:** Run `bun run check`. Commit: `test: e2e suite, packaging and README`.
