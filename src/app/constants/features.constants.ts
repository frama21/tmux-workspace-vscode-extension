import { activate as activateSessions } from "@/features/sessions"
import { activate as activateSessionsView } from "@/features/sessions-view"
import type { Feature } from "../types"

/** Features activated at startup, in order. */
export const FEATURES: readonly Feature[] = [
  { id: "sessions", activate: activateSessions },
  { id: "sessions-view", activate: activateSessionsView }
]
