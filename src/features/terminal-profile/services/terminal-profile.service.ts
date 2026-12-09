import * as vscode from "vscode"
import {
  TmuxNotFoundError,
  createSessionsService,
  createTmuxRunner,
  terminalIconPath,
  terminalName,
  validateSessionName
} from "@/features/sessions"
import type { SessionsService } from "@/features/sessions"
import { NEW_SESSION_LABEL, PROFILE_ID } from "../constants"

async function pickName(service: SessionsService): Promise<string | undefined> {
  const { sessions } = await service.list()
  const picked = await vscode.window.showQuickPick([...sessions.map(s => s.name), NEW_SESSION_LABEL], {
    placeHolder: "Open tmux session"
  })
  if (picked !== NEW_SESSION_LABEL) return picked
  return vscode.window.showInputBox({ prompt: "New tmux session name", validateInput: validateSessionName })
}

/**
 * Asks which session to open and returns a profile that attaches to it (always a new client).
 * @param service - Sessions service used to talk to tmux.
 * @param iconPath - Icon of the terminal.
 * @returns Profile that attaches to the chosen session, or undefined when cancelled.
 */
export async function resolveTmuxProfile(
  service: SessionsService,
  iconPath?: vscode.IconPath
): Promise<vscode.TerminalProfile | undefined> {
  try {
    const picked = await pickName(service)
    if (picked === undefined) return undefined
    const name = picked.trim()
    return new vscode.TerminalProfile({
      name: terminalName(name),
      shellPath: "tmux",
      shellArgs: ["new-session", "-A", "-s", name],
      ...(iconPath && { iconPath })
    })
  } catch (error) {
    if (!(error instanceof TmuxNotFoundError)) throw error
    void vscode.window.showErrorMessage("tmux was not found. Install tmux to use the tmux terminal profile.")
    return undefined
  }
}

/**
 * Registers the tmux entry of the terminal `+` dropdown.
 * @param context - Extension context that owns the disposables.
 */
export function activate(context: vscode.ExtensionContext): void {
  const service = createSessionsService(createTmuxRunner())
  const iconPath = terminalIconPath(context.extensionUri)
  context.subscriptions.push(
    vscode.window.registerTerminalProfileProvider(PROFILE_ID, {
      provideTerminalProfile: () => resolveTmuxProfile(service, iconPath)
    })
  )
}
