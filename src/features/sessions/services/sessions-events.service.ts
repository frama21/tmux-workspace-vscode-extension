import * as vscode from "vscode"

const emitter = new vscode.EventEmitter<void>()

/** Fires after sessions are created, deleted or attached. */
export const onDidChangeSessions: vscode.Event<void> = emitter.event

/** Signals that the sessions list may have changed. */
export function notifySessionsChanged(): void {
  emitter.fire()
}
