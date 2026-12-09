import { FIELD_SEPARATOR } from "../constants"
import type { TmuxPane, TmuxSession, TmuxWindow } from "../types"

/**
 * Parses `list-panes -a -F LIST_FORMAT` output into sessions > windows > panes, keeping tmux order.
 * @param stdout - Raw output of `tmux list-panes`.
 * @returns Sessions with their windows and panes.
 */
export function parseListPanes(stdout: string): TmuxSession[] {
  const sessions = new Map<
    string,
    { session: TmuxSession; windows: TmuxWindow[]; panes: Map<number, TmuxPane[]> }
  >()
  for (const line of stdout.split("\n")) {
    const fields = line.split(FIELD_SEPARATOR)
    if (fields.length !== 9) continue
    const [
      name = "",
      id = "",
      attached = "",
      serverPid = "",
      windowIndex = "",
      windowName = "",
      paneId = "",
      panePid = "",
      command = ""
    ] = fields
    let entry = sessions.get(id)
    if (!entry) {
      const windows: TmuxWindow[] = []
      entry = {
        session: { id, name, attached: attached !== "0", serverPid: Number(serverPid), windows },
        windows,
        panes: new Map()
      }
      sessions.set(id, entry)
    }
    const index = Number(windowIndex)
    let panes = entry.panes.get(index)
    if (!panes) {
      panes = []
      entry.panes.set(index, panes)
      entry.windows.push({ index, name: windowName, panes })
    }
    panes.push({ id: paneId, pid: Number(panePid), command })
  }
  return [...sessions.values()].map(e => e.session)
}
