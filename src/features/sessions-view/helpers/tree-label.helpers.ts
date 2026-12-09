import type { TmuxPane, TmuxSession, TmuxWindow } from "@/features/sessions"
import { ATTACHED_SUFFIX } from "../constants"
import type { SessionTreeNode } from "../types"

/**
 * "pid 4133 · nvim".
 * @param p - Pane to describe.
 * @returns Description text for a pane.
 */
export function paneDescription(p: TmuxPane): string {
  return `pid ${p.pid} · ${p.command}`
}

/**
 * The only pane's "pid 4133 · nvim", or "2 panes".
 * @param w - Window to describe.
 * @returns Description text for the window row.
 */
export function windowDescription(w: TmuxWindow): string {
  const [only] = w.panes
  return only && w.panes.length === 1 ? paneDescription(only) : `${w.panes.length} panes`
}

/**
 * A window row's description: " · ● attached" is added only when the window, not its whole session, is attached.
 * @param w - Window to describe.
 * @param s - Session the window belongs to.
 * @returns Description text for the window row.
 */
export function windowRowDescription(w: TmuxWindow, s: TmuxSession): string {
  return `${windowDescription(w)}${w.attached && !s.attached ? ATTACHED_SUFFIX : ""}`
}

/**
 * Its only window's description, or "pid 4121" (server) for a group; then " · ● attached" when attached.
 * @param s - Session to describe.
 * @returns Description text for the session row.
 */
export function sessionDescription(s: TmuxSession): string {
  const [only] = s.windows
  const base = only && s.windows.length === 1 ? windowDescription(only) : `pid ${s.serverPid}`
  return `${base}${s.attached ? ATTACHED_SUFFIX : ""}`
}

/**
 * Screen-reader text and tooltip for a tree node; a window lists its panes.
 * @param node - Tree node to describe.
 * @returns Accessible label for the node.
 */
export function nodeAccessibilityLabel(node: SessionTreeNode): string {
  switch (node.kind) {
    case "session":
      return `tmux session ${node.session.name}, server pid ${node.session.serverPid}${node.session.attached ? ", attached" : ""}`
    case "window": {
      const panes = node.window.panes.map(p => `pane ${p.id}, ${paneDescription(p)}`).join("; ")
      return `tmux window ${node.window.index}: ${node.window.name}${node.window.attached ? ", attached" : ""}, ${panes}`
    }
  }
}
