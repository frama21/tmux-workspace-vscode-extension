import { vi } from "vitest"

export class EventEmitter<T> {
  private listeners: ((e: T) => void)[] = []
  event = (listener: (e: T) => void) => {
    this.listeners.push(listener)
    return { dispose: () => (this.listeners = this.listeners.filter(l => l !== listener)) }
  }
  fire(e: T) {
    for (const l of this.listeners) l(e)
  }
  dispose() {
    this.listeners = []
  }
}

export class ThemeIcon {
  constructor(public id: string) {}
}

export class MarkdownString {
  value = ""
  isTrusted?: boolean | { enabledCommands: string[] }
  appendMarkdown(markdown: string) {
    this.value += markdown
    return this
  }
  appendText(text: string) {
    this.value += text
    return this
  }
  appendCodeblock(code: string) {
    this.value += `\n\`\`\`\n${code}\n\`\`\`\n`
    return this
  }
}

export const workspace = {
  workspaceFolders: undefined as { name: string; uri: { scheme: string; fsPath: string } }[] | undefined
}

export class TerminalProfile {
  constructor(public options: { name: string; shellPath?: string; shellArgs?: string[]; iconPath?: unknown }) {}
}

export const window = {
  registerTerminalProfileProvider: vi.fn<(id: string, provider: unknown) => { dispose(): void }>(() => ({
    dispose: () => {}
  })),
  terminals: [] as unknown[],
  createTerminal: vi.fn<(options: unknown) => unknown>(),
  showQuickPick: vi.fn<(items: string[], options?: unknown) => Promise<string | undefined>>(),
  showInputBox: vi.fn<(options?: unknown) => Promise<string | undefined>>(),
  showWarningMessage: vi.fn<(message: string, ...rest: unknown[]) => Promise<string | undefined>>(),
  showErrorMessage: vi.fn<(message: string) => Promise<undefined>>(),
  showWorkspaceFolderPick: vi.fn<() => Promise<unknown>>(),
  createTreeView: vi.fn<(id: string, options: unknown) => unknown>()
}

export enum TreeItemCollapsibleState {
  None = 0,
  Collapsed = 1,
  Expanded = 2
}

export class TreeItem {
  id?: string
  description?: string
  tooltip?: string | MarkdownString
  contextValue?: string
  accessibilityInformation?: { label: string }
  command?: unknown
  constructor(
    public label: string,
    public collapsibleState: TreeItemCollapsibleState = TreeItemCollapsibleState.None
  ) {}
}

export const commands = {
  executeCommand: vi.fn<(id: string, ...args: unknown[]) => Promise<unknown>>(async () => undefined),
  registerCommand: vi.fn<(id: string, handler: (...args: unknown[]) => unknown) => { dispose(): void }>(() => ({
    dispose: () => {}
  }))
}

/** Clears all mock calls and state between tests. */
export function resetVscodeMock(): void {
  window.terminals = []
  workspace.workspaceFolders = undefined
  for (const fn of [
    window.createTerminal,
    window.showQuickPick,
    window.showInputBox,
    window.showWarningMessage,
    window.showErrorMessage,
    window.showWorkspaceFolderPick,
    window.registerTerminalProfileProvider,
    window.createTreeView,
    commands.executeCommand,
    commands.registerCommand
  ])
    fn.mockClear()
}
