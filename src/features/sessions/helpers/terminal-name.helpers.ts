/**
 * Returns the VS Code terminal name used for a tmux session.
 * @param session - tmux session name.
 * @returns Terminal name, `tmux: <session>`.
 */
export function terminalName(session: string): string {
  return `tmux: ${session}`
}

/**
 * Returns the VS Code terminal name used for one tmux window.
 * @param session - tmux session name.
 * @param windowIndex - tmux window index.
 * @returns Terminal name, `tmux: <session>:<index>`.
 */
export function windowTerminalName(session: string, windowIndex: number): string {
  return `tmux: ${session}:${windowIndex}`
}
