# sessions

## Purpose

Lists, creates, kills and attaches to tmux sessions. Talks to tmux only through `execFile` (never a shell).
Targets use the session id (`$N`) when known, otherwise the exact name (`=name`).

Opening is per window: each tmux window gets its own VS Code terminal (`tmux: <session>:<index>`) backed by a
hidden grouped **view session** (session option `@tmux-integrated-view`, `destroy-unattached on`). Opening a session
opens all its windows split side by side. `list` hides view sessions; `kill` kills them with their session.

## Public API (`@/features/sessions`)

`activate`, `createSessionsService`, `createTmuxRunner`, `terminalName`, `validateSessionName`,
`onDidChangeSessions`, `TmuxNotFoundError`, and the types `TmuxSession`, `TmuxWindow`, `TmuxPane`, `TmuxTarget`,
`SessionsSnapshot`, `SessionsService`.

## Contributions (`contributes.json`)

Commands `tmuxIntegrated.create`, `tmuxIntegrated.attach`, `tmuxIntegrated.delete`. The view and menus that show
them belong to sessions-view.

## Dependencies

None. Required by sessions-view and terminal-profile.

## Tests

- Unit (`tests/unit-test/`): list parsing, name validation, service, attach, commands. `bun run test:unit`
- Integration (`tests/integration-test/`): real tmux on socket `tmux-integrated-test`. `bun run test:integration`
- E2E (`tests/e2e-test/sessions.e2e.ts`): create, attach twice, delete. `xvfb-run -a bun run test:e2e`

## Removal

sessions-view and terminal-profile import it, so remove those first (or keep them and expect type errors).
Then delete this folder and run `bun run manifest`.
