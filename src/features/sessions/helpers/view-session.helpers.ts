import { VIEW_OPTION } from "../constants"

/**
 * tmux arguments that open one window in its own grouped view session. The view session shares the windows of
 * `sessionId`, so each terminal can show a different window, and it is destroyed when its client goes away.
 * @param sessionId - Id of the session to view (`$N`).
 * @param windowIndex - Window to show.
 * @returns Arguments for `tmux`, with `;` separating the commands.
 */
export function viewSessionArgs(sessionId: string, windowIndex: number): string[] {
  return [
    "new-session",
    "-t",
    sessionId,
    ";",
    "set-option",
    VIEW_OPTION,
    sessionId,
    ";",
    "set-option",
    "destroy-unattached",
    "on",
    ";",
    "select-window",
    "-t",
    `:${windowIndex}`
  ]
}
