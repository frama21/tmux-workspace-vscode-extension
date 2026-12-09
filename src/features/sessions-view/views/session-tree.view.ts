import * as vscode from "vscode"
import { TmuxNotFoundError } from "@/features/sessions"
import type { SessionsService, SessionsSnapshot, TmuxSession, TmuxWindow } from "@/features/sessions"
import { POLL_INTERVAL_MS, TMUX_MISSING_CONTEXT_KEY } from "../constants"
import { nodeAccessibilityLabel, sessionDescription, windowRowDescription } from "../helpers"
import type { SessionTreeNode } from "../types"

const emptySnapshot: SessionsSnapshot = { raw: "", sessions: [] }

/** Sidebar tree: a row per session, grouping its windows when it has more than one; polls only while visible. */
export class SessionTreeView implements vscode.TreeDataProvider<SessionTreeNode>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<SessionTreeNode | undefined>()
  readonly onDidChangeTreeData = this.emitter.event
  private snapshot: SessionsSnapshot | undefined
  private inFlight = false
  private missing = false
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(private readonly service: SessionsService) {}

  /** Fetches sessions once; skipped while a previous fetch is pending. Keeps the last good tree on failure. */
  async refresh(): Promise<void> {
    if (this.inFlight) return
    this.inFlight = true
    try {
      this.apply(await this.service.list())
      this.setMissing(false)
    } catch (error) {
      if (error instanceof TmuxNotFoundError) {
        this.apply(emptySnapshot)
        this.setMissing(true)
      } else console.error("tmux-integrated: list failed", error)
    } finally {
      this.inFlight = false
    }
  }

  /**
   * Starts polling when visible, stops when hidden.
   * @param visible - Whether the view is currently visible.
   */
  setVisible(visible: boolean): void {
    clearInterval(this.timer)
    this.timer = undefined
    if (!visible) return
    void this.refresh()
    this.timer = setInterval(() => void this.refresh(), POLL_INTERVAL_MS)
  }

  getChildren(element?: SessionTreeNode): SessionTreeNode[] {
    if (element) return element.kind === "session" ? windowNodes(element.session) : []
    return (this.snapshot?.sessions ?? []).map(session => ({
      kind: "session",
      session,
      target: { session: session.name, sessionId: session.id }
    }))
  }

  getTreeItem(node: SessionTreeNode): vscode.TreeItem {
    const { Expanded, None } = vscode.TreeItemCollapsibleState
    let item: vscode.TreeItem
    if (node.kind === "session") {
      // A one-window session is a single row; it becomes a group once it has more windows.
      item = new vscode.TreeItem(node.session.name, node.session.windows.length > 1 ? Expanded : None)
      item.id = node.session.id
      item.description = sessionDescription(node.session)
    } else {
      item = new vscode.TreeItem(node.window.name, None)
      item.id = `${node.target.sessionId ?? node.target.session}:${node.target.windowIndex}`
      item.description = windowRowDescription(node.window, node.session)
    }
    item.contextValue = node.kind
    item.accessibilityInformation = { label: nodeAccessibilityLabel(node) }
    item.tooltip = nodeAccessibilityLabel(node)
    return item
  }

  dispose(): void {
    clearInterval(this.timer)
    this.emitter.dispose()
  }

  private apply(next: SessionsSnapshot): void {
    if (this.snapshot?.raw === next.raw) return
    this.snapshot = next
    this.emitter.fire(undefined)
  }

  private setMissing(missing: boolean): void {
    if (missing === this.missing) return
    this.missing = missing
    void vscode.commands.executeCommand("setContext", TMUX_MISSING_CONTEXT_KEY, missing)
  }
}

function windowNodes(session: TmuxSession): SessionTreeNode[] {
  if (session.windows.length < 2) return []
  return session.windows.map((window: TmuxWindow) => ({
    kind: "window",
    window,
    session,
    target: { session: session.name, sessionId: session.id, windowIndex: window.index }
  }))
}
