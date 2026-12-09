/** Returns the VS Code terminal name used for a tmux session. */
export function terminalName(session: string): string {
  return `tmux: ${session}`
}
