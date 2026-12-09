# sessions

Lists, creates, kills and attaches to tmux sessions. Talks to tmux only through `execFile` with exact-match (`=name`) targets.

## Public API (`@/features/sessions`)

`activate`, `createSessionsService`, `createTmuxRunner`, `attachSession`, `terminalName`, `validateSessionName`,
`onDidChangeSessions`, `TmuxNotFoundError`, `COMMAND_IDS`, and the types `TmuxSession`, `TmuxWindow`, `TmuxPane`,
`TmuxTarget`, `SessionsSnapshot`, `SessionsService`.

## Command IDs

- `tmuxIntegrated.create`
- `tmuxIntegrated.attach`
- `tmuxIntegrated.delete`

Owns the `tmuxIntegrated.create`, `.attach` and `.delete` command contributions (title, category, icon). The
view container, view, `viewsWelcome` and menus that surface them belong to sessions-view.

Required by sessions-view and terminal-profile.
