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
| `build` / `watch` | bundle `dist/extension.js`                                                                   |
| `check`           | typecheck, lint, format check, unit + integration tests                                      |
| `test:e2e`        | VS Code E2E (`xvfb-run -a bun run test:e2e` on headless Linux); uses an isolated tmux server |
| `package`         | build the `.vsix`                                                                            |
