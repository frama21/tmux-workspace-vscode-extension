import type * as vscode from "vscode"
import { TmuxNotFoundError, createTmuxRunner } from "./api"
import { registerSessionsCommands } from "./commands"
import { terminalName, validateSessionName } from "./helpers"
import { createSessionsService, onDidChangeSessions, terminalIconPath } from "./services"

/**
 * Registers the sessions commands on the extension context.
 * @param context - Extension context that owns the disposables.
 */
function activate(context: vscode.ExtensionContext): void {
  const service = createSessionsService(createTmuxRunner())
  context.subscriptions.push(...registerSessionsCommands(service, terminalIconPath(context.extensionUri)))
}

export {
  activate,
  createSessionsService,
  createTmuxRunner,
  terminalIconPath,
  terminalName,
  validateSessionName,
  onDidChangeSessions,
  TmuxNotFoundError
}
export type { TmuxSession, TmuxWindow, TmuxPane, TmuxTarget, SessionsSnapshot, SessionsService } from "./types"
