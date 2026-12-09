export const FIELD_SEPARATOR = "\u001f"

/** Session option marking a hidden per-window view session; its value is the id of the session it views. */
export const VIEW_OPTION = "@tmux-integrated-view"

export const LIST_FORMAT = [
  "#{session_name}",
  "#{session_id}",
  "#{session_attached}",
  "#{pid}",
  "#{window_index}",
  "#{window_name}",
  "#{pane_id}",
  "#{pane_pid}",
  "#{pane_current_command}",
  `#{${VIEW_OPTION}}`,
  "#{window_active}"
].join(FIELD_SEPARATOR)

export const TMUX_TIMEOUT_MS = 5000

export const NO_SERVER_PATTERNS = [/no server running/, /error connecting to/]
