import { TmuxCommandError } from "../api"
import { FIELD_SEPARATOR, LIST_FORMAT, NO_SERVER_PATTERNS, VIEW_OPTION } from "../constants"
import { parseListPanes } from "../helpers"
import type { SessionsService, TmuxRunner } from "../types"

/**
 * Creates the sessions service on top of a tmux runner.
 * @param run - Runner that executes tmux commands.
 * @returns Service that lists, creates, renames, captures and kills sessions and windows.
 */
export function createSessionsService(run: TmuxRunner): SessionsService {
  return {
    async list() {
      try {
        return { sessions: parseListPanes(await run(["list-panes", "-a", "-F", LIST_FORMAT])) }
      } catch (error) {
        if (error instanceof TmuxCommandError && NO_SERVER_PATTERNS.some(p => p.test(error.stderr)))
          return { sessions: [] }
        throw error
      }
    },
    async create(name, cwd) {
      await run(["new-session", "-d", "-s", name, ...(cwd === undefined ? [] : ["-c", cwd])])
    },
    async newWindow(name, sessionId) {
      await run(["new-window", "-d", "-t", `${sessionId ?? `=${name}`}:`])
    },
    async killWindow(name, windowIndex, sessionId) {
      await run(["kill-window", "-t", `${sessionId ?? `=${name}`}:${windowIndex}`])
    },
    async renameSession(name, newName, sessionId) {
      await run(["rename-session", "-t", sessionId ?? `=${name}`, newName])
    },
    async renameWindow(name, windowIndex, newName, sessionId) {
      await run(["rename-window", "-t", `${sessionId ?? `=${name}`}:${windowIndex}`, newName])
    },
    capture(name, windowIndex, sessionId) {
      return run(["capture-pane", "-p", "-t", `${sessionId ?? `=${name}`}:${windowIndex}`])
    },
    async kill(name, sessionId) {
      const rows = (
        await run([
          "list-sessions",
          "-F",
          ["#{session_id}", "#{session_name}", `#{${VIEW_OPTION}}`].join(FIELD_SEPARATOR)
        ])
      )
        .split("\n")
        .map(line => line.split(FIELD_SEPARATOR))
      const id = sessionId ?? rows.find(([, n, viewOf]) => n === name && viewOf === "")?.[0]
      for (const [viewId, , viewOf] of rows)
        if (id !== undefined && viewId !== undefined && viewOf === id) await run(["kill-session", "-t", viewId])
      await run(["kill-session", "-t", sessionId ?? `=${name}`])
    }
  }
}
