/**
 * Returns the VS Code terminal name used for a tmux session.
 * @param session - tmux session name.
 * @returns Terminal name, `tmux: <session>`.
 */
export function terminalName(session: string): string {
  return `tmux: ${session}`
}
