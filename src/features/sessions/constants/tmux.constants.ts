export const FIELD_SEPARATOR = "\u001f"

export const LIST_FORMAT = [
  "#{session_name}",
  "#{session_id}",
  "#{session_attached}",
  "#{pid}",
  "#{window_index}",
  "#{window_name}",
  "#{pane_id}",
  "#{pane_pid}",
  "#{pane_current_command}"
].join(FIELD_SEPARATOR)

export const TMUX_TIMEOUT_MS = 5000

export const NO_SERVER_PATTERNS = [/no server running/, /error connecting to/]
