# terminal-profile

## Purpose

Adds a "tmux Workspace" entry to the terminal panel's `+` dropdown (`tmuxWorkspace.profile`). Choosing it lists the existing
sessions plus "New session…" and opens `tmux new-session -A -s <name>` in a new terminal.

It also gives VS Code's built-in "tmux" profile the extension logo through `configurationDefaults`; uninstalling the
extension brings the default icon back.

Deliberate exception: the profile always opens a new tmux client; it never reuses an existing terminal.
Nothing runs at activation; tmux is queried only when the profile is picked.

## Public API (`@/features/terminal-profile`)

`activate`.

## Contributions (`contributes.json`)

The terminal profile `tmuxWorkspace.profile`.

## Dependencies

`@/features/sessions` (service, name validation, terminal name). Nothing depends on this feature.

## Tests

- Unit (`tests/unit-test/`): profile resolution. `bun run test:unit`
- E2E (`tests/e2e-test/profile.e2e.ts`): the profile is registered. `xvfb-run -a bun run test:e2e`

## Removal

Delete this folder and run `bun run manifest`. The sidebar and the commands keep working.
