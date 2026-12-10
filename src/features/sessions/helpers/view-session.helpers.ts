import { VIEW_OPTION } from "../constants"

/**
 * tmux commands that open one window in its own grouped view session. The view session shares the windows of
 * `sessionId`, so each terminal can show a different window, and it is destroyed when its client goes away.
 * @param sessionId - Id of the session to view (`$N`).
 * @param windowIndex - Window to show.
 * @returns One tmux command list, `;`-separated.
 */
export function viewSessionCommand(sessionId: string, windowIndex: number): string {
  return [
    `new-session -t '${sessionId}'`,
    `set-option ${VIEW_OPTION} '${sessionId}'`,
    "set-option destroy-unattached on",
    `select-window -t ':${windowIndex}'`
  ].join(" ; ")
}

/**
 * tmux arguments of a window terminal: the view-session commands, run only while `sessionId` still names the same
 * session. VS Code revives terminals with their old arguments after a restart, and a new tmux server reuses ids:
 * without the check a revived terminal would show another session, or create an empty one named after the id.
 * @param sessionId - Id of the session to view (`$N`).
 * @param windowIndex - Window to show.
 * @param serverPid - Pid of the tmux server the id belongs to.
 * @returns Arguments for `tmux`.
 */
export function viewSessionArgs(sessionId: string, windowIndex: number, serverPid: number): string[] {
  return [
    "if-shell",
    "-F",
    "-t",
    sessionId,
    `#{==:#{pid}:#{session_id},${serverPid}:${sessionId}}`,
    viewSessionCommand(sessionId, windowIndex)
  ]
}
