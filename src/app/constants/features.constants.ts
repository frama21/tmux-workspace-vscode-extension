import { activate as activateSessions } from "@/features/sessions"
import { activate as activateSessionsView } from "@/features/sessions-view"
import { activate as activateTerminalProfile } from "@/features/terminal-profile"
import type { Feature } from "../types"

/** Features activated at startup, in order. */
export const FEATURES: readonly Feature[] = [
  { id: "sessions", activate: activateSessions },
  { id: "sessions-view", activate: activateSessionsView },
  { id: "terminal-profile", activate: activateTerminalProfile }
]
