export interface TmuxPane {
  readonly id: string
  readonly pid: number
  readonly command: string
}

export interface TmuxWindow {
  readonly index: number
  readonly name: string
  /** A view session (a per-window terminal) is attached and showing this window. */
  readonly attached: boolean
  readonly panes: readonly TmuxPane[]
}

export interface TmuxSession {
  readonly id: string
  readonly name: string
  /** The session has its own client, or every one of its windows is attached. */
  readonly attached: boolean
  readonly serverPid: number
  readonly windows: readonly TmuxWindow[]
}

export interface TmuxTarget {
  readonly session: string
  /** tmux session id (e.g. `$3`); preferred over the name when known. */
  readonly sessionId?: string
  readonly windowIndex?: number
}

export interface SessionsSnapshot {
  readonly sessions: readonly TmuxSession[]
}

export type TmuxRunner = (args: readonly string[]) => Promise<string>

export interface TmuxRunnerOptions {
  readonly socketName?: string
}

export interface SessionsService {
  list(): Promise<SessionsSnapshot>
  /** Starts a detached session, in `cwd` when given. */
  create(name: string, cwd?: string): Promise<void>
  /** Adds a window at the next free index without switching the session's current window. */
  newWindow(name: string, sessionId?: string): Promise<void>
  /** Kills the session and the hidden view sessions that show its windows. */
  kill(name: string, sessionId?: string): Promise<void>
  killWindow(name: string, windowIndex: number, sessionId?: string): Promise<void>
  renameSession(name: string, newName: string, sessionId?: string): Promise<void>
  renameWindow(name: string, windowIndex: number, newName: string, sessionId?: string): Promise<void>
  /** Text currently shown in the window's active pane. */
  capture(name: string, windowIndex: number, sessionId?: string): Promise<string>
}
