# tmux-integrated — VS Code extension design & plan

## Context

The user wants a personal VS Code extension, **tmux-integrated**, because the existing tmux extensions do not
fit how they work. It runs on VS Code Server (remote, VS Code 1.149, tmux 3.6, Node 24) and also on local
VS Code. It is distributed as a local `.vsix`, **not** through the Marketplace.

Features requested:

1. **Sidebar tmux manager**, a list like a file explorer. Actions: create, delete, attach. A ▶ (play) button
   opens the session in the VS Code terminal panel.
2. **Add a tmux terminal** from the sidebar **or** from the dropdown of the terminal panel's `+` button.
3. **Show the session name, the tmux server PID, and the pane PIDs.**

Decisions confirmed with the user:

- PIDs: a one-window session row shows the **pane PID** and command of that window; a session with more
  windows shows the **server PID** and groups its windows, each showing its pane PID and command, or `N panes`
  (details in the tooltip). Pane rows were dropped
  on 2026-12-09 (user decision, see "Tree layout").
- UI: **native TreeView**. No React and no webview. Theming, keyboard navigation and screen-reader support
  (WCAG 2.2) come from VS Code.
- ▶ and "Attach" are the **same action**. If a VS Code terminal is already attached to that session,
  **focus it** instead of opening a duplicate.
- Sync: **light polling**. Run one `tmux list-panes -a` every 3 s, **only while the sidebar is visible**. Also
  refresh right after every action taken through the extension, and from a manual ⟳ button.
- **Load speed matters**, both remote and local. The extension must cost nothing until it is used, and very
  little after.
- Tooling: **TypeScript 7** (`typescript@7.0.2`, strict), **oxlint** (jsdoc + recommended), and **Prettier**
  with the user's config (below).

## Approaches considered

| Area | Options | Picked | Why |
| --- | --- | --- | --- |
| Sidebar UI | Native TreeView / Webview + React | TreeView (user) | Accessibility and theming are free, the bundle stays tiny, and no second UI runtime is needed |
| Sync with tmux | Polling while visible / `tmux -C` control mode / manual only | Polling (user) | Robust and simple. Control mode registers as a tmux client and needs reconnect logic |
| `+` dropdown entry | `contributes.terminal.profiles` + `registerTerminalProfileProvider` / custom command | Profile provider | This is the official VS Code mechanism for entries in the `+` dropdown |

## Adapting the user's architecture rules to an extension

The pasted rules target a React + Vite web app. The principles are kept: feature isolation, barrels, layer
direction, one folder per kind of content, enforced by a linter, and per-feature tests. The React-specific
parts are mapped as follows:

| Web-app rule | In this extension |
| --- | --- |
| `.tsx`, components, pages, hooks, providers, layouts, CSS Modules | Not applicable. The UI is VS Code-native (TreeView, QuickPick, InputBox, Terminal) |
| `routes.ts` + route discovery | Each feature exports `activate(ctx, deps)`. `app/` loads every feature from one registry array, each wrapped in try/catch, so a failing or removed feature never takes others down |
| New folder kinds | `api/` (tmux process transport), `views/` (TreeDataProvider and TreeItems, `<topic>.view.ts`), `commands/` (command registration, `<topic>.commands.ts`) |
| Layers | `constants`, `types` → `helpers` → `api` → `services` → `views` → `commands` → feature `index.ts`. `constants`, `types`, `helpers` and `api` must not import `vscode` at runtime (`import type` is allowed) |
| ESLint structure config | **oxlint**: built-in rules plus a small local JS plugin for the structure rules oxlint lacks (see Enforcement) |
| Playwright E2E | **`@vscode/test-cli` + `@vscode/test-electron`** (Extension Development Host). Playwright cannot drive extensions properly |
| Zod `schemas/` | Not needed. The only input is a session name, validated by a pure helper (YAGNI) |
| `app/config` env validation | Not applicable. There are no env vars or secrets. The only setting is fixed constants |

Honest limits on feature isolation:

1. VS Code requires every command, view and menu to be declared in the single `package.json`. Removing a
   feature therefore means deleting its folder, its registry line, and its `contributes` entries.
2. A stale contribution with no handler shows "command not found" when used. It does not crash anything.
3. Each feature `README.md` lists its contribution IDs so they are easy to remove.

## Load-performance requirements

- **Lazy activation only.** Activate on `onView:tmuxIntegrated.sessions`,
  `onTerminalProfile:tmuxIntegrated.profile`, and `onCommand:*` for the extension's own commands. Since
  VS Code 1.74 these events are generated from `contributes`, so `activationEvents` stays `[]`. Never use `*`
  or `onStartupFinished`. When VS Code starts with the sidebar hidden, the extension does not load at all.
- **One bundled, minified CJS file** (`dist/extension.js`) built with esbuild, with `vscode` external.
  **No runtime npm dependencies**: only Node built-ins (`node:child_process`, `node:util`).
- **Nothing spawned at activation.** The first `tmux` call happens on the first `getChildren()`.
  Polling starts and stops on `TreeView.onDidChangeVisibility` and stops in `deactivate`.
- **Async `execFile` only**, never `execSync` and never a shell. One process per refresh: `list-panes -a`
  returns sessions, windows and panes in a single call.
- **Skip redraws when nothing changed.** If the raw output equals the previous output, do not fire
  `onDidChangeTreeData`.
- **`extensionKind: ["workspace"]`.** It runs on the machine that has tmux: the remote host when remote, the
  local machine when local.
- **`.vscodeignore`** ships only `dist/`, `package.json`, `README.md`, `LICENSE` and the icon.
- Budgets checked during verification: activation under 20 ms in "Developer: Show Running Extensions",
  `dist/extension.js` under 50 KB, and `.vsix` under 100 KB.

## Folder structure (create only what has content)

```text
src/
├── app/
│   ├── extension.ts              # esbuild entry: activate/deactivate → feature loader
│   ├── services/feature-loader.service.ts   # runs each feature.activate in try/catch, logs to OutputChannel
│   ├── constants/features.constants.ts      # FEATURES registry array (the single list of features)
│   ├── types/feature.types.ts               # Feature, FeatureDeps
│   └── index.ts (+ folder barrels)
├── features/
│   ├── sessions/                 # CORE: tmux domain + attach/terminal tracking. Required by the other two.
│   │   ├── api/tmux.api.ts                    # runTmux(args): execFile('tmux', ['-L'?, ...args]) → stdout; injectable runner
│   │   ├── constants/tmux.constants.ts        # LIST_FORMAT, FIELD_SEPARATOR, POLL_INTERVAL_MS, TERMINAL_NAME_PREFIX
│   │   ├── types/sessions.types.ts            # TmuxSession, TmuxWindow, TmuxPane, TmuxRunner, TmuxError kinds
│   │   ├── helpers/tmux-format.helpers.ts     # parseListPanes(stdout) → TmuxSession[] (pure)
│   │   ├── helpers/session-name.helpers.ts    # validateSessionName (non-empty, no ':' '.', trimmed)
│   │   ├── services/tmux-sessions.service.ts  # list/create/kill; maps "no server running" → [] and ENOENT → TmuxNotFound
│   │   ├── services/session-terminal.service.ts # attach: find "tmux: <name>" in window.terminals → show(), else create; optional jump to window/pane
│   │   ├── commands/sessions.commands.ts      # tmuxIntegrated.create / .attach / .delete (modal confirm) / .refresh
│   │   ├── tests/{unit-test,integration-test,e2e-test,fixtures}/
│   │   ├── index.ts                           # public API: activate, list/attach for siblings
│   │   └── README.md
│   ├── sessions-view/            # Sidebar TreeView. Depends on sessions.
│   │   ├── views/session-tree.view.ts         # TreeDataProvider: Session → Window → Pane, polling while visible
│   │   ├── helpers/tree-label.helpers.ts      # labels/descriptions/accessibility labels (pure)
│   │   ├── tests/…, index.ts, README.md
│   └── terminal-profile/         # "tmux" entry in the terminal "+" dropdown. Depends on sessions.
│       ├── services/terminal-profile.service.ts # provideTerminalProfile: QuickPick [existing sessions…, "New session…"]
│       ├── tests/…, index.ts, README.md
├── shared/                       # only if something is really used by 2+ features (likely empty at first)
└── test/global-mocks/vscode.ts   # minimal vscode mock for Vitest unit tests
```

Cross-feature calls go only through `@/features/sessions` (its narrow `index.ts`). `sessions-view` and
`terminal-profile` never import each other. The tree's inline ▶ and 🗑 buttons are menu contributions that call
the `sessions` command IDs, so the view itself has no hard code dependency on attach or delete.

## Behaviour details

- **tmux calls.** Every call goes through `execFile` with an args array, never a shell, so session names cannot
  inject commands. Targets use exact match `-t =<name>`.
  - List: `tmux list-panes -a -F '<format>'`. The format joins `session_name`, `session_id`,
    `session_attached`, `pid` (server), `window_index`, `window_name`, `pane_id`, `pane_pid`,
    `pane_current_command`, the session option `@tmux-integrated-view` and `window_active` with a separator.
    Lines with the wrong field count are skipped, not thrown. View sessions are hidden; an attached one marks the
    window it currently shows as attached.
  - Create: `new-session -d -s <name>`. Delete: after a **modal confirm**, `kill-session` on every view session
    of the session (found with `list-sessions`), then on the session itself.
  - Open a window: one VS Code terminal per tmux window, named `tmux: <session>:<index>`, running
    `tmux new-session -t <id> ; set-option @tmux-integrated-view <id> ; set-option destroy-unattached on ;
    select-window -t :<index>`. This **view session** shares the windows of the real one, so each terminal shows
    its own window, and tmux destroys it when the terminal closes.
- **Tree layout** (decided by the user, 2026-12-09):
  - One row per session. A session with one window is a single row; `+` on the row runs
    `new-window -d -t <id>:`, after which the row becomes an expanded group of its windows.
  - ▶ on a session opens every window, split side by side from the first terminal. ▶ on a window opens or
    focuses that window's terminal. A live terminal is reused, an exited one replaced.
  - Delete and new window exist only on sessions. With no argument (palette) the only session is taken without a picker.
  - Clicking a row only selects it, so keyboard and screen-reader navigation do not trigger attach by accident.
- **Which tmux server (my call).**
  - The extension always uses the **default server**. tmux itself honours `TMUX_TMPDIR`, which the extension
    host inherits.
  - There is no socket setting (YAGNI). Add one if the user runs a custom `-L` or `-S`.
  - Tests isolate themselves:
    - Integration tests inject a runner with `-L tmux-integrated-test`.
    - E2E tests launch the Extension Development Host with `TMUX_TMPDIR` pointing to a temp dir **that
      already exists**, and with `TMUX` unset. If the dir is missing, tmux silently falls back to the real
      `/tmp/tmux-<uid>` server (verified).
- **Finding the existing terminal (my call).**
  - Look it up in `vscode.window.terminals` by the name `tmux: <session>:<index>`, instead of keeping an in-memory map.
    This also catches terminals that VS Code restores after a window reload.
  - The `+` profile is a deliberate exception: it always opens a new client, because a profile provider cannot
    return an existing terminal.
  - A `tmux attach` typed by hand in another terminal is not detected. This is accepted.
- **No tmux server running** shows an empty list plus a welcome view with a "Create session" button.
  **tmux not installed** shows a welcome view saying tmux was not found. Both use `viewsWelcome` with a
  context key.
- **Tree items.**
  - Session: label = name, description = `pid <server>` plus `● attached` when the session has its own client or
    every window is attached. A window row shows `● attached` only while its session is not marked.
    `contextValue=session`. With one window the description is that window's instead and the row has no children.
    Inline actions: ▶ open, ✎ rename, `+` new window and 🗑 delete.
  - Window: label = `<name>`, description = `pid <pane_pid> · <command>` or `N panes`. Inline actions: ▶ open,
    ✎ rename and 🗑 kill window (modal confirm; its terminal is closed too).
  - Rename (✎ or the context menu) runs `rename-session` or `rename-window`. Window terminals are found by their
    tmux arguments (session id and index), so a renamed session keeps its open terminals; a terminal whose
    arguments are unknown is matched by name.
  - Every item sets `accessibilityInformation` and a tooltip. View title actions: `+` create and ⟳ refresh.
- **`+` dropdown.** A profile titled "tmux". Picking it opens a QuickPick listing the existing sessions plus
  "New session…" (InputBox with validation). It returns a `TerminalProfile` that attaches with
  `new-session -A -s <name>`.
- **Activity bar.** One view container with a codicon-based SVG icon and one view, `tmuxIntegrated.sessions`.

## Tooling

- `package.json` scripts:
  - `build`: esbuild, minify, `dist/extension.js`
  - `watch`
  - `typecheck`: `tsc --noEmit` from TS 7
  - `lint`: `oxlint --max-warnings 0`
  - `format`, `format:check`
  - `test:unit`, `test:integration`, `test:e2e`, `test`
  - `check`: typecheck, lint, format:check, test:unit and test:integration
  - `package`: `vsce package --no-dependencies`
  - `install:local`: `code --install-extension *.vsix`
- `tsconfig.json`:
  - `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
    `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`
  - `module: "preserve"`, `moduleResolution: "bundler"`, `target: "es2024"`
  - `paths: { "@/*": ["./src/*"] }`
  - No `any`, and no type assertions that hide errors.
- `engines.vscode: ^1.146.0`, and `@types/vscode@1.146.0`. 1.146 is the newest published `@types/vscode`, and vsce requires engines ≥ @types.
- `.prettierrc.json` holds exactly the user's config:
  `semi:false, printWidth:115, singleQuote:false, arrowParens:"avoid", trailingComma:"none", endOfLine:"auto", tabWidth:2`.
- `.oxlintrc.json`:
  - Plugins: `typescript`, `import`, `jsdoc`, `unicorn`, `oxc`, `vitest`.
  - `correctness` is an error and `suspicious` a warning, the oxlint recommended set.
  - jsdoc: require docs on exported functions and classes.

### Enforcement (oxlint)

- **Built-in rules.**
  - `no-restricted-imports` with per-glob `overrides` enforces layer direction and keeps runtime `vscode` out of
    `constants`, `types`, `helpers` and `api`. It also bans deep imports into another folder, so imports must
    go through the barrel.
  - `import/no-cycle`.
  - `max-lines` (300) and `max-lines-per-function`.
- **Local JS plugin** in `tools/oxlint-structure/`, loaded via oxlint `jsPlugins`, covers what oxlint lacks:
  - `interface` and `type` only in `types/`
  - top-level `UPPER_SNAKE` constants only in `constants/`, and required there
  - no `export *`
  - each file suffix only in its matching folder, and each folder's files carry its suffix
- **Prove every rule once.** Add a temporary violation file, confirm `lint` fails, then delete the file.
- **Fallback.** If `jsPlugins` cannot do one of these, the same check becomes a small
  `tools/check-structure.mjs` run inside `lint`.

## Testing

- **Unit** (Vitest; `vscode` is aliased to `src/test/global-mocks/vscode.ts`):
  - `parseListPanes`: fixtures for normal output, empty output, malformed lines, and names with spaces
  - `validateSessionName`
  - `tmux-sessions.service`, with a fake runner covering no-server → `[]`, ENOENT → TmuxNotFound, and arg arrays
  - tree label and accessibility helpers
  - attach reuse logic: existing terminal → `show()`, closed terminal → new one
- **Integration** (Vitest against a **real tmux on an isolated socket**, `tmux -L tmux-integrated-test`, so the
  user's real sessions are never touched; the server is killed in `afterAll`): create, list (with PIDs) and kill
  round trip; create with a duplicate name gives an error.
- **E2E** (`@vscode/test-cli` in an Extension Development Host; needs `xvfb-run` on the remote server):
  - The extension is not active at startup, which tests lazy activation.
  - Opening the view activates it.
  - Running `tmuxIntegrated.create` makes the session appear via the tree provider.
  - Attach opens a terminal, and a second attach does not open another.
  - Delete removes the session.
  - The profile ID is registered.
- Per the user's rules, tests live inside each feature under `tests/`. Shared mocks live in `src/test/`.

## Build order

1. Scaffold the tooling: package.json manifest, tsconfig, esbuild, Prettier, oxlint plus the structure plugin.
   Prove the lint rules.
2. `sessions`: api, helpers, service, unit and integration tests, then terminal service and commands.
3. `sessions-view`: TreeView, polling while visible, welcome views, inline menus.
4. `terminal-profile`: profile provider and QuickPick.
5. `app` loader with per-feature try/catch, then E2E tests.
6. `package` → `.vsix`, `install:local`, manual check on remote and local.

Copy this design to `docs/superpowers/specs/2026-12-09-tmux-integrated-design.md` at scaffold time. The folder
is not a git repo yet, so no commit happens unless the user runs `git init`.

## Left to the builder

- Exact icon artwork.
- Codicon choices.
- The tmux field separator character.
- Wording of messages.
- esbuild options beyond minify, CJS and `vscode` external.

## Verification

1. `bun run check` passes: typecheck, lint with 0 warnings, format, unit and integration tests.
   `bun run test:e2e` passes under `xvfb-run`.
2. For each structure rule, a temporary violation file makes `bun run lint` fail.
3. `bun run package` produces a `.vsix` under 100 KB, with `dist/extension.js` under 50 KB.
   Then run `code --install-extension`.
4. Manual check on **remote (this server) and local VS Code**:
   - Reload the window while the sidebar is hidden. "Show Running Extensions" must not list tmux-integrated.
   - Open the sidebar. The sessions show the server PID and expand to panes with their PIDs. Activation time
     is under 20 ms.
   - Run `tmux new -s x` in a plain shell. It appears within ~3 s.
   - Press ▶ twice. Only one terminal opens, and the second press focuses it.
   - Delete asks for confirmation, then the session disappears.
   - The `+` dropdown's "tmux" entry opens a QuickPick. Both picking an existing session and "New session…"
     work.
5. Remove `sessions-view` from the registry. The extension still activates and the `+` profile still works.
