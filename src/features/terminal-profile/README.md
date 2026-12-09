# terminal-profile

Adds a "tmux" entry to the terminal panel's `+` dropdown (`tmuxIntegrated.profile`). Choosing it lists the existing
sessions plus "New session…" and opens `tmux new-session -A -s <name>` in a new terminal.

Deliberate exception: the profile always opens a new tmux client, it never reuses an existing terminal.
Nothing runs at activation; tmux is queried only when the profile is picked.

Public API (`@/features/terminal-profile`): `activate`.
