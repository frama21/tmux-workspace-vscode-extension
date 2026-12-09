import { FIELD_SEPARATOR } from "../constants"
import type { TmuxPane, TmuxSession, TmuxWindow } from "../types"

/**
 * Parses `list-panes -a -F LIST_FORMAT` output into sessions > windows > panes, keeping tmux order.
 * Hidden per-window view sessions are not listed; an attached one marks the window it shows as attached.
 * @param stdout - Raw output of `tmux list-panes`.
 * @returns Sessions with their windows and panes.
 */
export function parseListPanes(stdout: string): TmuxSession[] {
  const sessions = new Map<
    string,
    {
      name: string
      attached: boolean
      serverPid: number
      windows: Map<number, { name: string; panes: TmuxPane[] }>
    }
  >()
  const viewed = new Set<string>()
  for (const line of stdout.split("\n")) {
    const fields = line.split(FIELD_SEPARATOR)
    if (fields.length !== 11) continue
    const [
      name = "",
      id = "",
      attached = "",
      serverPid = "",
      windowIndex = "",
      windowName = "",
      paneId = "",
      panePid = "",
      command = "",
      viewOf = "",
      windowActive = ""
    ] = fields
    if (viewOf !== "") {
      if (attached !== "0" && windowActive === "1") viewed.add(`${viewOf}:${windowIndex}`)
      continue
    }
    let session = sessions.get(id)
    if (!session) {
      session = { name, attached: attached !== "0", serverPid: Number(serverPid), windows: new Map() }
      sessions.set(id, session)
    }
    const index = Number(windowIndex)
    let window = session.windows.get(index)
    if (!window) {
      window = { name: windowName, panes: [] }
      session.windows.set(index, window)
    }
    window.panes.push({ id: paneId, pid: Number(panePid), command })
  }
  return [...sessions].map(([id, s]) => {
    const windows: TmuxWindow[] = [...s.windows].map(([index, w]) => ({
      index,
      name: w.name,
      attached: viewed.has(`${id}:${index}`),
      panes: w.panes
    }))
    const allViewed = windows.length > 0 && windows.every(w => w.attached)
    return { id, name: s.name, attached: s.attached || allViewed, serverPid: s.serverPid, windows }
  })
}
