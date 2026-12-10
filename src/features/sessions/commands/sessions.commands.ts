import * as vscode from "vscode"
import { COMMAND_IDS } from "../constants"
import { toRowName, toSessionName, toTarget, validateSessionName, validateWindowName } from "../helpers"
import { attachSession, findWindowTerminal, notifySessionsChanged } from "../services"
import type { SessionsService, TmuxTarget } from "../types"

/**
 * Picks a session; the only one is taken without asking.
 * @param service - Sessions service used to list sessions.
 * @param placeHolder - QuickPick placeholder.
 * @returns The chosen session as a target, or undefined when cancelled.
 */
async function pickSession(service: SessionsService, placeHolder: string): Promise<TmuxTarget | undefined> {
  const { sessions } = await service.list()
  const only = sessions.length === 1 ? sessions[0] : undefined
  if (only) return { session: only.name, sessionId: only.id }
  const name = await vscode.window.showQuickPick(
    sessions.map(s => s.name),
    { placeHolder }
  )
  const picked = sessions.find(s => s.name === name)
  return picked && { session: picked.name, sessionId: picked.id }
}

async function resolveTarget(
  arg: unknown,
  service: SessionsService,
  placeHolder: string
): Promise<TmuxTarget | undefined> {
  return toTarget(arg) ?? pickSession(service, placeHolder)
}

/**
 * Opens the session named after a workspace folder, creating it in that folder first when it does not exist.
 * @param service - Sessions service used to talk to tmux.
 * @returns False when there is no folder or the folder pick was cancelled.
 */
async function openWorkspaceSession(service: SessionsService): Promise<boolean> {
  const folders = vscode.workspace.workspaceFolders ?? []
  const folder = folders.length > 1 ? await vscode.window.showWorkspaceFolderPick() : folders[0]
  if (!folder) return false
  const name = toSessionName(folder.name)
  if (!(await service.list()).sessions.some(s => s.name === name))
    await service.create(name, folder.uri.scheme === "file" ? folder.uri.fsPath : undefined)
  await attachSession({ session: name }, service)
  return true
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
 * Registers the create, open-workspace, attach, new-window, rename, delete and kill-window commands and returns
 * their disposables.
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
    vscode.commands.registerCommand(COMMAND_IDS.openWorkspace, () => guarded(() => openWorkspaceSession(service))),
    vscode.commands.registerCommand(COMMAND_IDS.attach, (arg?: unknown) =>
      guarded(async () => {
        const target = await resolveTarget(arg, service, "Attach to tmux session")
        if (!target) return false
        await attachSession(target, service)
        return true
      })
    ),
    vscode.commands.registerCommand(COMMAND_IDS.newWindow, (arg?: unknown) =>
      guarded(async () => {
        const target = await resolveTarget(arg, service, "Add a window to tmux session")
        if (!target) return false
        await service.newWindow(target.session, target.sessionId)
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
    ),
    vscode.commands.registerCommand(COMMAND_IDS.killWindow, (arg?: unknown) =>
      guarded(async () => {
        const target = toTarget(arg)
        if (target?.windowIndex === undefined) return false
        const answer = await vscode.window.showWarningMessage(
          `Kill tmux window ${target.session}:${target.windowIndex}?`,
          { modal: true },
          "Kill"
        )
        if (answer !== "Kill") return false
        await service.killWindow(target.session, target.windowIndex, target.sessionId)
        // Its view session would fall back to another window, so close the window's terminal too.
        findWindowTerminal(target.session, target.windowIndex, target.sessionId)?.dispose()
        return true
      })
    ),
    vscode.commands.registerCommand(COMMAND_IDS.rename, (arg?: unknown) =>
      guarded(async () => {
        const target = toTarget(arg)
        if (!target) return false
        const isWindow = target.windowIndex !== undefined
        const current = toRowName(arg) ?? ""
        const input = await vscode.window.showInputBox({
          prompt: isWindow ? "New tmux window name" : "New tmux session name",
          value: current,
          validateInput: isWindow ? validateWindowName : validateSessionName
        })
        const name = input?.trim()
        if (name === undefined || name === current) return false
        if (target.windowIndex === undefined) await service.renameSession(target.session, name, target.sessionId)
        else await service.renameWindow(target.session, target.windowIndex, name, target.sessionId)
        return true
      })
    )
  ]
}
