import type { TmuxTarget } from "../types"

/**
 * Extracts a TmuxTarget from a tree-node command argument, or undefined if the shape is invalid.
 * @param arg - Argument VS Code passed to the command.
 * @returns The target, or undefined when the argument has another shape.
 */
export function toTarget(arg: unknown): TmuxTarget | undefined {
  if (typeof arg !== "object" || arg === null || !("target" in arg)) return undefined
  const t = arg.target
  if (typeof t !== "object" || t === null || !("session" in t) || typeof t.session !== "string") return undefined
  const target: { session: string; sessionId?: string; windowIndex?: number; paneId?: string } = {
    session: t.session
  }
  if ("sessionId" in t && typeof t.sessionId === "string") target.sessionId = t.sessionId
  if ("windowIndex" in t && typeof t.windowIndex === "number") target.windowIndex = t.windowIndex
  if ("paneId" in t && typeof t.paneId === "string") target.paneId = t.paneId
  return target
}
