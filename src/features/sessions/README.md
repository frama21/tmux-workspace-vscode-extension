# sessions

## Purpose

Lists, creates, kills and attaches to tmux sessions. Talks to tmux only through `execFile` (never a shell).
Targets use the session id (`$N`) when known, otherwise the exact name (`=name`).

Opening is per window: each tmux window gets its own VS Code terminal (`tmux: <session>:<index>`) backed by a
hidden grouped **view session** (session option `@tmux-workspace-view`, `destroy-unattached on`). Opening a session
opens all its windows split side by side. `list` hides view sessions; `kill` kills them with their session.
A window terminal runs these commands inside `if-shell -F` and only while `$N` still belongs to the same tmux server
(`#{pid}`): VS Code revives terminals with their old arguments after a restart, and a new server reuses ids.

Open Workspace Session opens the session named after the workspace folder (`.` and `:` become `_`), creating it
in that folder first; a multi-root workspace asks which folder. `capture` returns a window's screen for previews.

## Public API (`@/features/sessions`)

`activate`, `createSessionsService`, `createTmuxRunner`, `terminalName`, `validateSessionName`,
`onDidChangeSessions`, `TmuxNotFoundError`, and the types `TmuxSession`, `TmuxWindow`, `TmuxPane`, `TmuxTarget`,
`SessionsSnapshot`, `SessionsService`.

## Contributions (`contributes.json`)

Commands `tmuxWorkspace.create`, `tmuxWorkspace.openWorkspace`, `tmuxWorkspace.attach`, `tmuxWorkspace.delete`
and the others in `COMMAND_IDS`; the `tmux-workspace-logo` product icon. The view and menus that show them belong
to sessions-view.

## Dependencies

None. Required by sessions-view and terminal-profile.

## Tests

- Unit (`tests/unit-test/`): list parsing, name validation, service, attach, commands. `bun run test:unit`
- Integration (`tests/integration-test/`): real tmux on socket `tmux-workspace-test`. `bun run test:integration`
- E2E (`tests/e2e-test/sessions.e2e.ts`): create, attach twice, delete. `xvfb-run -a bun run test:e2e`

## Removal

sessions-view and terminal-profile import it, so remove those first (or keep them and expect type errors).
Then delete this folder and run `bun run manifest`.
