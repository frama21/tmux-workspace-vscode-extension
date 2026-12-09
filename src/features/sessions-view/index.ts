import * as vscode from "vscode"
import { createSessionsService, createTmuxRunner, onDidChangeSessions } from "@/features/sessions"
import { registerSessionsViewCommands } from "./commands"
import { VIEW_ID } from "./constants"
import { SessionTreeView } from "./views"

/**
 * Creates the sessions tree view; nothing is spawned until the view is visible.
 * @param context - Extension context that owns the disposables.
 */
function activate(context: vscode.ExtensionContext): void {
  const provider = new SessionTreeView(createSessionsService(createTmuxRunner()))
  const treeView = vscode.window.createTreeView(VIEW_ID, { treeDataProvider: provider, showCollapseAll: true })
  context.subscriptions.push(
    provider,
    treeView,
    treeView.onDidChangeVisibility(e => provider.setVisible(e.visible)),
    onDidChangeSessions(() => void provider.refresh()),
    ...registerSessionsViewCommands(provider)
  )
  if (treeView.visible) provider.setVisible(true)
}

export { activate }
