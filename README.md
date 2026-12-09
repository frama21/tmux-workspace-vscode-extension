# tmux Integrated

Manage tmux sessions from the VS Code sidebar. Remote/workspace extension, no runtime dependencies.

## Features

- **Sessions view**: a tmux activity-bar view listing sessions, windows and panes (polled every 3 s while visible).
- **Create / Attach / Kill**: `tmux: Create tmux Session`, and inline attach and kill buttons. Attaching twice reuses the terminal `tmux: <name>`.
- **Terminal profile**: pick `tmux` from the terminal `+` dropdown.

## Install

```sh
bun install
bun run package        # builds tmux-integrated-0.1.0.vsix
bun run install:local  # code --install-extension ... --force
```

## Scripts

| Script            | What                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `manifest`        | rebuild `package.json` `contributes` from `src/features/*/contributes.json`                  |
| `build` / `watch` | bundle `dist/extension.js`                                                                   |
| `check`           | typecheck, lint, format check, unit + integration tests                                      |
| `test:e2e`        | VS Code E2E (`xvfb-run -a bun run test:e2e` on headless Linux); uses an isolated tmux server |
| `package`         | build the `.vsix`                                                                            |

## Architecture

Feature-based: each folder in `src/features/` owns its code, its manifest entries and its tests.

```text
src/
├── app/                    # entry (extension.ts), feature loader, Feature type
├── features/<id>/
│   ├── api/ constants/ types/ helpers/ services/ views/ commands/   # only the folders it needs
│   ├── tests/{unit-test,integration-test,e2e-test,fixtures}/
│   ├── contributes.json    # this feature's part of package.json "contributes"
│   ├── index.ts            # public API; must export activate(context)
│   └── README.md
└── test/global-mocks/      # vscode mock for Vitest
```

**Folders.** One kind of content per folder, one topic per file, named `<topic>.<suffix>.ts`: `constants`
(`UPPER_SNAKE` exports), `types` (every `interface`/`type`), `helpers` (pure functions), `api` (tmux process
transport), `services` (workflows and I/O), `views` (TreeDataProviders, `*.view.ts`), `commands`
(command registration). Every folder has an `index.ts` barrel with named exports; no `export *`.

**Imports.** Layers point down only: `constants`, `types` → `helpers` → `api` → `services` → `views` →
`commands` → feature `index.ts`. `constants`, `types`, `helpers` and `api` may import `vscode` only as a type.
Other folders are reached through their barrel (`../services`); another feature only through
`@/features/<id>`. All of this is enforced by `bun run lint` (oxlint plus the local plugin in
`tools/oxlint-structure/`), with `import/no-cycle`, file and function size limits, and JSDoc on exports.

**Discovery.** `esbuild.ts` turns `src/features/*/index.ts` into the module `virtual:features`; the loader in
`src/app/` activates each feature in its own `try/catch`, so one failing feature never stops the others.
`bun tools/manifest.ts` merges every `contributes.json` into `package.json`; `bun run check` fails when they
are out of sync. No central list of features exists.

### Add a feature

1. Create `src/features/<id>/` with `index.ts` exporting `activate(context)` and a `README.md`.
2. Put its commands, views and menus in `src/features/<id>/contributes.json`, then run `bun run manifest`.
3. Add tests under `tests/`. Use another feature only through its `index.ts`.

### Remove a feature

1. Delete `src/features/<id>/` and run `bun run manifest`.
2. Run `bun run check`. It fails only if another feature imports the removed one; each feature README lists
   who depends on it (`sessions` is required by the other two).

### Test

- `bun run test:unit`: Vitest, `vscode` mocked.
- `bun run test:integration`: Vitest against a real tmux on isolated `-L` sockets.
- `xvfb-run -a bun run test:e2e`: the extension in a VS Code Extension Development Host, with an isolated
  tmux server.
