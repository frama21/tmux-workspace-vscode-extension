import { TmuxCommandError } from "../api"
import { LIST_FORMAT, NO_SERVER_PATTERNS } from "../constants"
import { parseListPanes } from "../helpers"
import type { SessionsService, TmuxRunner } from "../types"

/**
 * Creates the sessions service on top of a tmux runner.
 * @param run - Runner that executes tmux commands.
 * @returns Service that lists, creates, selects and kills sessions.
 */
export function createSessionsService(run: TmuxRunner): SessionsService {
  return {
    async list() {
      try {
        const raw = await run(["list-panes", "-a", "-F", LIST_FORMAT])
        return { raw, sessions: parseListPanes(raw) }
      } catch (error) {
        if (error instanceof TmuxCommandError && NO_SERVER_PATTERNS.some(p => p.test(error.stderr)))
          return { raw: "", sessions: [] }
        throw error
      }
    },
    async create(name) {
      await run(["new-session", "-d", "-s", name])
    },
    async kill(name, sessionId) {
      await run(["kill-session", "-t", sessionId ?? `=${name}`])
    },
    async select(target) {
      if (target.windowIndex !== undefined)
        await run(["select-window", "-t", `${target.sessionId ?? `=${target.session}`}:${target.windowIndex}`])
      if (target.paneId !== undefined) await run(["select-pane", "-t", target.paneId])
    }
  }
}
