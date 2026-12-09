# sessions-view

Sidebar TreeView of tmux sessions > windows > panes (view id `tmuxIntegrated.sessions`).

- Polls `list()` every 3 s only while the view is visible; a tick is skipped while the previous one is pending.
- A failed poll keeps the last good tree; `TmuxNotFoundError` empties it and sets context `tmuxIntegrated.tmuxMissing`.
- Refreshes immediately on `onDidChangeSessions` and via `tmuxIntegrated.refresh`.
- Owns the `tmuxIntegrated` view container, the `tmuxIntegrated.sessions` view, its two `viewsWelcome` entries, the
  `view/title` and `view/item/context` menus, and the `tmuxIntegrated.refresh` command.
- Nodes carry `target` for the sessions commands (attach/delete). Items have no `command`: click only selects.

Public API (`@/features/sessions-view`): `activate`.
