# tmux Workspace

Manage tmux sessions from the VS Code sidebar. Every tmux window gets its own VS Code terminal, so a session opens
as a set of split terminals and keeps running when VS Code closes.

## Features

- **Sessions view.** A tmux icon in the activity bar lists your sessions, one row each. A session with one window
  stays a single row; a session with more windows expands into one row per window. Each row shows the running
  command, and `● attached` marks what is open in a terminal.
- **Open.** ▶ on a session opens all its windows as split terminals; ▶ on a window opens or focuses only that
  window. Opening again reuses the terminals that are already there.
- **Workspace session.** The folder button in the view title opens the session named after your workspace
  folder, and creates it in that folder the first time. One project, one session.
- **Create and add.** `+` in the view title creates a session; `+` on a session row adds a window.
- **Preview.** Hover a window row to see the last lines of its screen without opening it.
- **Rename.** ✎ on a row, or right-click → Rename…, renames the session or window. Open terminals stay attached.
- **Kill.** 🗑 on a session kills the session; 🗑 on a window kills that window and closes its terminal.
- **Terminal profile.** Pick `tmux Workspace` from the terminal panel's `+` dropdown to attach to a session or start a new
  one. Every tmux terminal, including VS Code's built-in `tmux` profile, shows the extension logo.

Windows are shown through small hidden helper sessions (grouped with yours), so each terminal can show a different
window. They disappear when their terminal closes and never appear in the list.

## Requirements

- tmux installed on the machine where the workspace runs. With Remote - SSH, WSL or Dev Containers that is the
  remote side; the extension runs there.
- VS Code 1.146 or later.

If tmux is not found, the sidebar says so instead of showing errors.

## Commands

| Command                        | Where                                     |
| ------------------------------ | ----------------------------------------- |
| `tmux: Create tmux Session`    | Command Palette, view title `+`           |
| `tmux: Open Workspace Session` | Command Palette, view title folder button |
| `tmux: Open`                   | Command Palette, ▶ on a row               |
| `tmux: New Window`             | Command Palette, `+` on a row             |
| `tmux: Kill Session`           | Command Palette, 🗑 on a row               |
| `tmux: Kill Window`            | 🗑 on a window row                         |
| `tmux: Rename…`                | ✎ on a row, context menu                  |
| `tmux: Refresh`                | View title                                |

The view refreshes every 3 seconds while it is visible and right after each command.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup, the architecture and the tests.

## License

[MIT](LICENSE).

## Icon and trademark

The extension icons are derived from the [tmux logo](https://github.com/tmux/tmux/tree/master/logo) by Jason
Long, used under the ISC license; the full notice is in `resources/TMUX-LOGO-LICENSE`. This extension is not
affiliated with or endorsed by the tmux project.
