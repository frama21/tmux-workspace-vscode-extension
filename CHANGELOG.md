# Changelog

## 1.1.0

- Open Workspace Session: opens the session named after the workspace folder, creating it in that folder first.
- Hovering a window row previews the last lines of its screen, with a link to open it.
- Every tmux terminal shows the extension logo, including VS Code's built-in `tmux` profile.
- Fix: the terminal profile is back in the terminal panel's `+` dropdown, now titled `tmux Workspace`.
- Fix: terminals VS Code restores after the tmux server restarted (for example after a reboot) no longer show
  another session or leave an empty hidden one behind.

## 1.0.0

First release.

- Sessions view in the activity bar: one row per tmux session, one row per window when a session has more than one.
- Open a session as split terminals, one per window, or open a single window.
- Create sessions, add windows, rename and kill sessions and windows from the sidebar.
- `tmux` terminal profile in the terminal panel's `+` dropdown.
