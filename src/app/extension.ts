import * as vscode from "vscode"
import { features } from "virtual:features"
import { loadFeatures } from "./services"

/**
 * Extension entry: creates the log channel and loads all features.
 * @param context - Extension context that owns the disposables.
 */
export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const log = vscode.window.createOutputChannel("tmux-integrated", { log: true })
  context.subscriptions.push(log)
  await loadFeatures(features, context, log)
}

/** Extension exit; disposables are cleaned up through context.subscriptions. */
export function deactivate(): void {}
