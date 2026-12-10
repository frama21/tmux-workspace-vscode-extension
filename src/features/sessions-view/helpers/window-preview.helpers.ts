import type { TmuxTarget, TmuxWindow } from "@/features/sessions"
import { ATTACH_COMMAND_ID, PREVIEW_LINES } from "../constants"
import type { SessionTreeNode } from "../types"

/**
 * The window a row stands for: a window row's window, or the only window of a one-window session row.
 * @param node - Tree row.
 * @returns The window, or undefined for a session row that groups several windows.
 */
export function rowWindow(node: SessionTreeNode): TmuxWindow | undefined {
  if (node.kind === "window") return node.window
  const [only, ...rest] = node.session.windows
  return rest.length === 0 ? only : undefined
}

/**
 * The last non-blank lines of a captured screen, trailing spaces removed.
 * @param screen - Output of `tmux capture-pane -p`.
 * @returns At most PREVIEW_LINES lines; empty when the screen is blank.
 */
export function previewText(screen: string): string {
  const lines = screen.split("\n").map(line => line.trimEnd())
  while (lines.length > 0 && lines.at(-1) === "") lines.pop()
  return lines.slice(-PREVIEW_LINES).join("\n")
}

/**
 * Markdown link that opens the target in a terminal. Besides being handy, a link keeps the hover open while the
 * pointer moves into it: VS Code hides a link-free Markdown hover as soon as the pointer reaches it.
 * @param target - Session or window to open.
 * @returns A `[Open](command:…)` link.
 */
export function openLink(target: TmuxTarget): string {
  return `[Open](command:${ATTACH_COMMAND_ID}?${encodeURIComponent(JSON.stringify([{ target }]))})`
}
