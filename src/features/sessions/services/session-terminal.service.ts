import * as vscode from "vscode"
import { TERMINAL_ICON } from "../constants"
import { viewSessionArgs, windowTerminalName } from "../helpers"
import type { SessionsService, TmuxSession, TmuxTarget } from "../types"

/**
 * Opens one terminal per tmux window: only the target's window when it has one, otherwise every window of the
 * session, split side by side. A live terminal is reused; an exited one is replaced.
 * @param target - Session, or window of a session, to show.
 * @param service - Sessions service used to talk to tmux.
 * @param iconPath - Icon of the terminals it opens.
 */
export async function attachSession(
  target: TmuxTarget,
  service: SessionsService,
  iconPath?: vscode.IconPath
): Promise<void> {
  const { sessions } = await service.list()
  const session = sessions.find(s => (target.sessionId ? s.id === target.sessionId : s.name === target.session))
  const windows = session?.windows.filter(w => target.windowIndex === undefined || w.index === target.windowIndex)
  if (!session || !windows?.length) throw new Error(`tmux target "${target.session}" no longer exists.`)
  let first: vscode.Terminal | undefined
  for (const w of windows) {
    const terminal = windowTerminal(session, w.index, first, iconPath)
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
  const args = sessionId === undefined ? undefined : viewSessionArgs(sessionId, windowIndex).join(" ")
  return vscode.window.terminals.find(t => {
    const options = t.creationOptions
    const shellArgs =
      "shellArgs" in options && Array.isArray(options.shellArgs) ? options.shellArgs.join(" ") : undefined
    return shellArgs === undefined || args === undefined ? t.name === name : shellArgs === args
  })
}

function windowTerminal(
  session: TmuxSession,
  index: number,
  parent: vscode.Terminal | undefined,
  iconPath: vscode.IconPath | undefined
): vscode.Terminal {
  const name = windowTerminalName(session.name, index)
  const existing = findWindowTerminal(session.name, index, session.id)
  if (existing && existing.exitStatus === undefined) return existing
  existing?.dispose()
  return vscode.window.createTerminal({
    name,
    shellPath: "tmux",
    shellArgs: viewSessionArgs(session.id, index),
    ...(parent && { location: { parentTerminal: parent } }),
    ...(iconPath && { iconPath })
  })
}

/**
 * The extension's tmux icon for terminals, one file per theme kind.
 * @param extensionUri - Root of the installed extension.
 * @returns Light and dark icon URIs.
 */
export function terminalIconPath(extensionUri: vscode.Uri): vscode.IconPath {
  return {
    light: vscode.Uri.joinPath(extensionUri, TERMINAL_ICON.light),
    dark: vscode.Uri.joinPath(extensionUri, TERMINAL_ICON.dark)
  }
}
