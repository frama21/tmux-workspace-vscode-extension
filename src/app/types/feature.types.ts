import type * as vscode from "vscode"

interface Feature {
  readonly id: string
  activate(context: vscode.ExtensionContext): void | Promise<void>
}

export type { Feature }
