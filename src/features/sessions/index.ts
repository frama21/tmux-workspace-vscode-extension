import type * as vscode from "vscode"
import { TmuxNotFoundError, createTmuxRunner } from "./api"
import { registerSessionsCommands } from "./commands"
import { terminalName, validateSessionName } from "./helpers"
import { TERMINAL_ICON_ID } from "./constants"
import { createSessionsService, onDidChangeSessions } from "./services"

/**
 * Registers the sessions commands on the extension context.
 * @param context - Extension context that owns the disposables.
 */
function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(...registerSessionsCommands(createSessionsService(createTmuxRunner())))
}

export {
  activate,
  createSessionsService,
  createTmuxRunner,
  TERMINAL_ICON_ID,
  terminalName,
  validateSessionName,
  onDidChangeSessions,
  TmuxNotFoundError
}
export type { TmuxSession, TmuxWindow, TmuxPane, TmuxTarget, SessionsSnapshot, SessionsService } from "./types"
