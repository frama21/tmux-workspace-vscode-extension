import * as vscode from "vscode"
import { TmuxNotFoundError } from "@/features/sessions"
import type { SessionsService, SessionsSnapshot, TmuxSession, TmuxWindow } from "@/features/sessions"
import { ATTACH_COMMAND_ID, POLL_INTERVAL_MS, TMUX_MISSING_CONTEXT_KEY } from "../constants"
import {
  nodeAccessibilityLabel,
  openLink,
  previewText,
  rowWindow,
  sessionDescription,
  windowRowDescription
} from "../helpers"
import type { SessionTreeNode } from "../types"

const emptySnapshot: SessionsSnapshot = { sessions: [] }

/** Sidebar tree: a row per session, grouping its windows when it has more than one; polls only while visible. */
export class SessionTreeView implements vscode.TreeDataProvider<SessionTreeNode>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<SessionTreeNode | undefined>()
  readonly onDidChangeTreeData = this.emitter.event
  private snapshot: SessionsSnapshot | undefined
  private snapshotKey = ""
  /** Row whose tooltip was resolved last, i.e. the one hovered last. */
  private previewed: SessionTreeNode | undefined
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
      } else console.error("tmux-workspace: list failed", error)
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
    // Rows that show one window get their tooltip, a preview of the screen, from resolveTreeItem on hover.
    if (!rowWindow(node)) item.tooltip = nodeAccessibilityLabel(node)
    return item
  }

  /**
   * Fills the tooltip of a one-window row with the last lines of that window's screen.
   * @param item - Tree item from getTreeItem.
   * @param node - The row's node.
   * @returns The item with its tooltip set.
   */
  async resolveTreeItem(item: vscode.TreeItem, node: SessionTreeNode): Promise<vscode.TreeItem> {
    // VS Code resolves a tooltip once until its row is refreshed, and a refresh closes an open hover. So the
    // previous row is refreshed only now that another row is hovered: its next hover captures the screen again.
    if (this.previewed && this.previewed !== node) this.emitter.fire(this.previewed)
    this.previewed = node
    const window = rowWindow(node)
    const tooltip = new vscode.MarkdownString()
      .appendText(`${nodeAccessibilityLabel(node)} · `)
      .appendMarkdown(openLink(node.target))
    tooltip.isTrusted = { enabledCommands: [ATTACH_COMMAND_ID] }
    if (window)
      try {
        const screen = previewText(await this.service.capture(node.session.name, window.index, node.session.id))
        if (screen) tooltip.appendCodeblock(screen)
      } catch {
        // The window is gone; the next poll removes the row.
      }
    item.tooltip = tooltip
    return item
  }

  dispose(): void {
    clearInterval(this.timer)
    this.emitter.dispose()
  }

  /**
   * Refreshes the tree only when the sessions changed: a refresh closes the hover a user is reading.
   * @param next - Sessions just listed.
   */
  private apply(next: SessionsSnapshot): void {
    const key = JSON.stringify(next.sessions)
    if (key === this.snapshotKey) return
    this.snapshotKey = key
    this.snapshot = next
    this.previewed = undefined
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
