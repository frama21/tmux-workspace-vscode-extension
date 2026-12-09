import * as vscode from "vscode"
import { terminalName } from "../helpers"
import type { SessionsService, TmuxTarget } from "../types"

/**
 * Selects the target in tmux, then shows its terminal, replacing an exited one or creating a new one.
 * @param target - Session, window or pane to show.
 * @param service - Sessions service used to talk to tmux.
 */
export async function attachSession(target: TmuxTarget, service: SessionsService): Promise<void> {
  await service.select(target)
  const name = terminalName(target.session)
  const existing = vscode.window.terminals.find(t => t.name === name)
  if (existing && existing.exitStatus === undefined) {
    existing.show()
    return
  }
  existing?.dispose()
  vscode.window
    .createTerminal({
      name,
      shellPath: "tmux",
      shellArgs: ["attach-session", "-t", target.sessionId ?? `=${target.session}`]
    })
    .show()
}
