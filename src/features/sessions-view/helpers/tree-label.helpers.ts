import type { TmuxPane, TmuxSession, TmuxWindow } from "@/features/sessions"
import type { SessionTreeNode } from "../types"

/** "pid 4121" or "pid 4121 · ● attached". */
export function sessionDescription(s: TmuxSession): string {
  return `pid ${s.serverPid}${s.attached ? " · ● attached" : ""}`
}

/** "0: nvim". */
export function windowLabel(w: TmuxWindow): string {
  return `${w.index}: ${w.name}`
}

/** "pid 4133 · nvim". */
export function paneDescription(p: TmuxPane): string {
  return `pid ${p.pid} · ${p.command}`
}

/** Screen-reader text for a tree node. */
export function nodeAccessibilityLabel(node: SessionTreeNode): string {
  switch (node.kind) {
    case "session":
      return `tmux session ${node.session.name}, server pid ${node.session.serverPid}${node.session.attached ? ", attached" : ""}`
    case "window":
      return `tmux window ${windowLabel(node.window)}, ${node.window.panes.length} panes`
    case "pane":
      return `tmux pane ${node.pane.id}, pid ${node.pane.pid}, running ${node.pane.command}`
  }
}
