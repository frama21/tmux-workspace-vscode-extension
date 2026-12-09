import * as vscode from "vscode"
import { COMMAND_IDS } from "../constants"
import { toTarget, validateSessionName } from "../helpers"
import { attachSession, notifySessionsChanged } from "../services"
import type { SessionsService, TmuxTarget } from "../types"

async function pickSession(service: SessionsService, placeHolder: string): Promise<string | undefined> {
  const { sessions } = await service.list()
  return vscode.window.showQuickPick(
    sessions.map(s => s.name),
    { placeHolder }
  )
}

async function resolveTarget(
  arg: unknown,
  service: SessionsService,
  placeHolder: string
): Promise<TmuxTarget | undefined> {
  const target = toTarget(arg)
  if (target) return target
  const session = await pickSession(service, placeHolder)
  return session === undefined ? undefined : { session }
}

/**
 * The action returns true when it did work; only then are listeners notified.
 * @param action - Work to run; errors are shown to the user.
 */
async function guarded(action: () => Promise<boolean>): Promise<void> {
  try {
    if (await action()) notifySessionsChanged()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    void vscode.window.showErrorMessage(message)
  }
}

/**
 * Registers the create, attach and delete commands and returns their disposables.
 * @param service - Sessions service used to talk to tmux.
 * @returns Disposables of the registered commands.
 */
export function registerSessionsCommands(service: SessionsService): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand(COMMAND_IDS.create, () =>
      guarded(async () => {
        const name = await vscode.window.showInputBox({
          prompt: "New tmux session name",
          validateInput: validateSessionName
        })
        if (name === undefined) return false
        await service.create(name.trim())
        return true
      })
    ),
    vscode.commands.registerCommand(COMMAND_IDS.attach, (arg?: unknown) =>
      guarded(async () => {
        const target = await resolveTarget(arg, service, "Attach to tmux session")
        if (!target) return false
        await attachSession(target, service)
        return true
      })
    ),
    vscode.commands.registerCommand(COMMAND_IDS.delete, (arg?: unknown) =>
      guarded(async () => {
        const target = await resolveTarget(arg, service, "Kill tmux session")
        if (!target) return false
        const answer = await vscode.window.showWarningMessage(
          `Kill tmux session "${target.session}"?`,
          { modal: true },
          "Kill"
        )
        if (answer !== "Kill") return false
        await service.kill(target.session, target.sessionId)
        return true
      })
    )
  ]
}
