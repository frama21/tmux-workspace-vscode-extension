# sessions-view

## Purpose

Sidebar TreeView of tmux sessions > windows > panes (view id `tmuxIntegrated.sessions`).

- Polls `list()` every 3 s only while the view is visible; a tick is skipped while the previous one is pending.
- A failed poll keeps the last good tree; `TmuxNotFoundError` empties it and sets context `tmuxIntegrated.tmuxMissing`.
- Refreshes immediately on `onDidChangeSessions` and via `tmuxIntegrated.refresh`.
- Nodes carry `target` for the sessions commands (attach/delete). Items have no `command`: a click only selects.

## Public API (`@/features/sessions-view`)

`activate`.

## Contributions (`contributes.json`)

The `tmuxIntegrated` activity-bar container, the `tmuxIntegrated.sessions` view, its two `viewsWelcome` entries,
the `view/title` and `view/item/context` menus, and the `tmuxIntegrated.refresh` command.

## Dependencies

`@/features/sessions` (service, events, types). Nothing depends on this feature.

## Tests

- Unit (`tests/unit-test/`): labels, polling, tree items. `bun run test:unit`
- Integration (`tests/integration-test/`): the tree over a real tmux on socket `tmux-integrated-test-view`.
  `bun run test:integration`
- E2E (`tests/e2e-test/00-activation.e2e.ts`): lazy activation. `xvfb-run -a bun run test:e2e`

## Removal

Delete this folder and run `bun run manifest`. The `+` terminal profile and the palette commands keep working.
