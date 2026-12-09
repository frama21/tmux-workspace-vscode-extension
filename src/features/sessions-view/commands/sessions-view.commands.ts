import * as vscode from "vscode"
import { REFRESH_COMMAND_ID } from "../constants"
import type { SessionTreeView } from "../views"

/** Registers the refresh command. */
export function registerSessionsViewCommands(view: SessionTreeView): vscode.Disposable[] {
  return [vscode.commands.registerCommand(REFRESH_COMMAND_ID, () => view.refresh())]
}
