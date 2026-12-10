import * as vscode from "vscode"
import { TERMINAL_ICON_ID } from "../constants"
import { viewSessionArgs, viewSessionCommand, windowTerminalName } from "../helpers"
import type { SessionsService, TmuxSession, TmuxTarget } from "../types"

/**
 * Opens one terminal per tmux window: only the target's window when it has one, otherwise every window of the
 * session, split side by side. A live terminal is reused; an exited one is replaced.
 * @param target - Session, or window of a session, to show.
 * @param service - Sessions service used to talk to tmux.
 */
export async function attachSession(target: TmuxTarget, service: SessionsService): Promise<void> {
  const { sessions } = await service.list()
  const session = sessions.find(s => (target.sessionId ? s.id === target.sessionId : s.name === target.session))
  const windows = session?.windows.filter(w => target.windowIndex === undefined || w.index === target.windowIndex)
  if (!session || !windows?.length) throw new Error(`tmux target "${target.session}" no longer exists.`)
  let first: vscode.Terminal | undefined
  for (const w of windows) {
    const terminal = windowTerminal(session, w.index, first)
    first ??= terminal
  }
  first?.show()
}

/**
 * Finds the terminal of a tmux window by its tmux arguments, which survive renames; a terminal whose arguments
 * are unknown (for example restored after a reload) is matched by its name instead.
 * @param sessionName - Session name, for the terminal name.
 * @param windowIndex - Window index.
 * @param sessionId - Session id (`$N`), for the tmux arguments.
 * @returns The terminal, or undefined when none is open.
 */
export function findWindowTerminal(
  sessionName: string,
  windowIndex: number,
  sessionId?: string
): vscode.Terminal | undefined {
  const name = windowTerminalName(sessionName, windowIndex)
  const command = sessionId === undefined ? undefined : viewSessionCommand(sessionId, windowIndex)
  return vscode.window.terminals.find(t => {
    const options = t.creationOptions
    // The last argument is the view-session command, which does not depend on the server pid.
    const last = "shellArgs" in options && Array.isArray(options.shellArgs) ? options.shellArgs.at(-1) : undefined
    return last === undefined || command === undefined ? t.name === name : last === command
  })
}

function windowTerminal(
  session: TmuxSession,
  index: number,
  parent: vscode.Terminal | undefined
): vscode.Terminal {
  const name = windowTerminalName(session.name, index)
  const existing = findWindowTerminal(session.name, index, session.id)
  if (existing && existing.exitStatus === undefined) return existing
  existing?.dispose()
  return vscode.window.createTerminal({
    name,
    shellPath: "tmux",
    shellArgs: viewSessionArgs(session.id, index, session.serverPid),
    iconPath: new vscode.ThemeIcon(TERMINAL_ICON_ID),
    ...(parent && { location: { parentTerminal: parent } })
  })
}
