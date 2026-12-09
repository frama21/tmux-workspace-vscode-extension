import type * as vscode from "vscode"
import { TmuxNotFoundError, createTmuxRunner } from "./api"
import { registerSessionsCommands } from "./commands"
import { terminalName, validateSessionName } from "./helpers"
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
  terminalName,
  validateSessionName,
  onDidChangeSessions,
  TmuxNotFoundError
}
export type { TmuxSession, TmuxWindow, TmuxPane, TmuxTarget, SessionsSnapshot, SessionsService } from "./types"
