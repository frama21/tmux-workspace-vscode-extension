import type * as vscode from "vscode"
import type { Feature } from "../types"

/**
 * Activates features sequentially; a failing feature is logged and does not stop the others.
 * @param features - Features to activate, in order.
 * @param context - Extension context passed to each feature.
 * @param log - Channel that receives activation errors.
 */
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
