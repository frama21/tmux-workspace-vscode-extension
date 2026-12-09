import type * as vscode from "vscode"
import type { Feature } from "../types"

/** Activates features sequentially; a failing feature is logged and does not stop the others. */
export async function loadFeatures(
  features: readonly Feature[],
  context: vscode.ExtensionContext,
  log: vscode.LogOutputChannel
): Promise<void> {
  for (const feature of features) {
    try {
      await feature.activate(context)
    } catch (error) {
      log.error(`Feature "${feature.id}" failed to activate`, error)
    }
  }
}
