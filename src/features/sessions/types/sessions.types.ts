export interface TmuxPane {
  readonly id: string
  readonly pid: number
  readonly command: string
}

export interface TmuxWindow {
  readonly index: number
  readonly name: string
  readonly panes: readonly TmuxPane[]
}

export interface TmuxSession {
  readonly id: string
  readonly name: string
  readonly attached: boolean
  readonly serverPid: number
  readonly windows: readonly TmuxWindow[]
}

export interface TmuxTarget {
  readonly session: string
  /** tmux session id (e.g. `$3`); preferred over the name when known. */
  readonly sessionId?: string
  readonly windowIndex?: number
  readonly paneId?: string
}

export interface SessionsSnapshot {
  readonly raw: string
  readonly sessions: readonly TmuxSession[]
}

export type TmuxRunner = (args: readonly string[]) => Promise<string>

export interface TmuxRunnerOptions {
  readonly socketName?: string
}

export interface SessionsService {
  list(): Promise<SessionsSnapshot>
  create(name: string): Promise<void>
  kill(name: string, sessionId?: string): Promise<void>
  select(target: TmuxTarget): Promise<void>
}
