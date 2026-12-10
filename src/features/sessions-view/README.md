# sessions-view

## Purpose

Sidebar TreeView with one row per tmux session (view id `tmuxWorkspace.sessions`). A session with one window
is a single row described by its pane (`pid · command`); with more windows it becomes an expanded group of window
rows. A window row describes its only pane or says `N panes`. `● attached` sits on the window a terminal shows,
or on the session when it has its own client or all its windows are open. Session rows carry ▶ open, ✎ rename, `+` new window and 🗑; window rows ▶, ✎ and 🗑 (kill window).

- Polls `list()` every 3 s only while the view is visible; a tick is skipped while the previous one is pending.
- A failed poll keeps the last good tree; `TmuxNotFoundError` empties it and sets context `tmuxWorkspace.tmuxMissing`.
- Refreshes immediately on `onDidChangeSessions` and via `tmuxWorkspace.refresh`.
- Hovering a row that shows one window previews the last 20 lines of its screen (`resolveTreeItem` +
  `capture`) with an Open link. The link also keeps the hover open while the pointer moves into it: VS Code hides
  a link-free Markdown hover as soon as the pointer reaches it. VS Code resolves a tooltip once per row refresh, and a refresh closes an open hover: the tree is
  refreshed only when the sessions change, and the last hovered row is refreshed when another row is hovered.
- Nodes carry `target` for the sessions commands (attach/delete). Items have no `command`: a click only selects.

## Public API (`@/features/sessions-view`)

`activate`.

## Contributions (`contributes.json`)

The `tmuxWorkspace` activity-bar container, the `tmuxWorkspace.sessions` view, its `viewsWelcome` entries,
the `view/title` and `view/item/context` menus, and the `tmuxWorkspace.refresh` command.

## Dependencies

`@/features/sessions` (service, events, types). Nothing depends on this feature.

## Tests

- Unit (`tests/unit-test/`): labels, polling, tree items. `bun run test:unit`
- Integration (`tests/integration-test/`): the tree over a real tmux on socket `tmux-workspace-test-view`.
  `bun run test:integration`
- E2E (`tests/e2e-test/00-activation.e2e.ts`): lazy activation. `xvfb-run -a bun run test:e2e`

## Removal

Delete this folder and run `bun run manifest`. The `+` terminal profile and the palette commands keep working.
