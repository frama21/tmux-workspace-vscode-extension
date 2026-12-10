# Contributing

Thanks for helping. Bug reports and pull requests go to
[GitHub](https://github.com/frama21/tmux-workspace-vscode-extension/issues).

## Setup

You need [Bun](https://bun.sh), tmux and VS Code 1.146 or later. The E2E tests on headless Linux also need `xvfb-run`.

```sh
bun install
bun run check          # must pass before every pull request
bun run package        # builds tmux-workspace-<version>.vsix
bun run install:local  # installs a dev copy next to the Marketplace version
```

`install:local` builds `tmux-workspace-dev-<version>.vsix`: extension id `frama21.tmux-workspace-dev`, ids
`tmuxWorkspaceDev.*` and "(dev)" labels, so it never replaces the extension installed from the Marketplace.

Press F5 in VS Code to start an Extension Development Host after `bun run build`, or use `bun run watch` while
you work.

## Scripts

| Script             | What                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `manifest`         | rebuild `package.json` `contributes` from `src/features/*/contributes.json`                     |
| `build` / `watch`  | bundle `dist/extension.js`                                                                      |
| `check`            | manifest check, typecheck, lint, format check, unit and integration tests                       |
| `format`           | format everything with Prettier                                                                 |
| `test:unit`        | Vitest with `vscode` mocked                                                                     |
| `test:integration` | Vitest against a real tmux on isolated `-L` sockets                                             |
| `test:e2e`         | the extension in a VS Code Extension Development Host (`xvfb-run -a bun run test:e2e` headless) |
| `package`          | build the `.vsix`                                                                               |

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

Features today: `sessions` (tmux access, commands, terminals), `sessions-view` (the sidebar) and
`terminal-profile` (the `+` dropdown entry). Each has a README with its purpose, public API and tests.

**Folders.** One kind of content per folder, one topic per file, named `<topic>.<suffix>.ts`: `constants`
(`UPPER_SNAKE` exports), `types` (every `interface`/`type`), `helpers` (pure functions), `api` (tmux process
transport), `services` (workflows and I/O), `views` (TreeDataProviders, `*.view.ts`), `commands`
(command registration). Every folder has an `index.ts` barrel with named exports; no `export *`.

**Imports.** Layers point down only: `constants`, `types` → `helpers` → `api` → `services` → `views` →
`commands` → feature `index.ts`. `constants`, `types`, `helpers` and `api` may import `vscode` only as a type.
Other folders are reached through their barrel (`../services`); another feature only through
`@/features/<id>`.

**Discovery.** `esbuild.ts` turns `src/features/*/index.ts` into the module `virtual:features`; the loader in
`src/app/` activates each feature in its own `try/catch`, so one failing feature never stops the others.
`bun run manifest` merges every `contributes.json` into `package.json`; `bun run check` fails when they are out
of sync. Never edit `contributes` in `package.json` by hand.

### Add a feature

1. Create `src/features/<id>/` with `index.ts` exporting `activate(context)` and a `README.md`.
2. Put its commands, views and menus in `src/features/<id>/contributes.json`, then run `bun run manifest`.
3. Add tests under `tests/`. Use another feature only through its `index.ts`.

### Remove a feature

1. Delete `src/features/<id>/` and run `bun run manifest`.
2. Run `bun run check`. It fails only if another feature imports the removed one; each feature README lists who
   depends on it (`sessions` is required by the other two).

## Rules

`bun run lint` (oxlint plus the local plugin in `tools/oxlint-structure/`) enforces most of these.

- **No runtime `dependencies`.** The bundle uses only `vscode` and `node:` built-ins; tools go in
  `devDependencies`.
- **tmux only through `execFile("tmux", args)`**, never a shell, with a 5 s timeout. Target sessions by id (`$N`)
  or exact name (`=<name>`): tmux matches plain names by prefix, so `dev` would also hit `dev2`.
- **Activation stays lazy.** `activationEvents` stays empty; never `*` or `onStartupFinished`. Polling runs only
  while the view is visible.
- **TypeScript strict** (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, …). No `any`, and no `as` casts
  that hide errors.
- **Size limits:** 300 lines per file, 100 per function, JSDoc on every exported function and class.
- **Budgets:** `dist/extension.js` under 50 KB, `.vsix` under 100 KB.
- **Formatting** is Prettier with the repository config; run `bun run format`.

## Tests

Tests never touch your own tmux server:

- Integration tests use their own sockets (`tmux-workspace-test`, `tmux-workspace-test-view`).
- E2E tests set `TMUX=""` and a fresh `TMUX_TMPDIR` (see `.vscode-test.mjs`).

Keep it that way in new tests. Cases worth covering when you touch tmux code: names that share a prefix, a tmux
that is installed but has no server, names with spaces, `#` or unicode, terminals whose session was killed
outside VS Code, and a slow or hanging tmux.

## Pull requests

- Branch from `main`; keep one topic per pull request.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `feat(sessions-view): …`,
  `fix: …`, `docs: …`.
- `bun run check` passes. Run `xvfb-run -a bun run test:e2e` when you change commands, views or activation.
- Update the feature README, the main README for user-visible changes, and `CHANGELOG.md`.

## Release

1. Bump `version` in `package.json`, add a `CHANGELOG.md` entry, and merge to `main`.
2. Tag that commit `v<version>` and push the tag: `git tag v1.1.0 && git push origin v1.1.0`.
3. `.github/workflows/publish.yml` checks that the tag matches `package.json`, runs `bun run check` and the E2E
   tests, builds the `.vsix`, waits for approval in the `release` environment, then publishes to the VS Code
   Marketplace and Open VSX with trusted publishing (OIDC). No token is stored; both registries trust the
   workflow `publish.yml` with environment `release` of this repository.
