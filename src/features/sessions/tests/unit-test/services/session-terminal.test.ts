import * as vscode from "@/test/global-mocks/vscode"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { viewSessionArgs, viewSessionCommand } from "../../../helpers"
import { attachSession, findWindowTerminal } from "../../../services"
import type { SessionsService } from "../../../types"

const fakeTerminal = (name: string, exitStatus?: object, creationOptions: object = {}) => ({
  name,
  exitStatus,
  creationOptions,
  show: vi.fn<() => void>(),
  dispose: vi.fn<() => void>()
})
const pane = { id: "%0", pid: 1, command: "sh" }
const service: SessionsService = {
  list: vi.fn<SessionsService["list"]>(async () => ({
    sessions: [
      {
        id: "$3",
        name: "dev",
        attached: false,
        serverPid: 1,
        windows: [
          { index: 0, name: "chrome", attached: false, panes: [pane] },
          { index: 1, name: "logs", attached: false, panes: [pane] }
        ]
      }
    ]
  })),
  create: vi.fn<SessionsService["create"]>(),
  newWindow: vi.fn<SessionsService["newWindow"]>(),
  kill: vi.fn<SessionsService["kill"]>(),
  killWindow: vi.fn<SessionsService["killWindow"]>(),
  renameSession: vi.fn<SessionsService["renameSession"]>(),
  renameWindow: vi.fn<SessionsService["renameWindow"]>(),
  capture: vi.fn<SessionsService["capture"]>()
}

beforeEach(() => {
  resetVscodeMock()
  vi.mocked(vscode.window.createTerminal).mockImplementation(options =>
    fakeTerminal((options as { name: string }).name)
  )
})

describe("viewSessionArgs", () => {
  it("groups with the session, marks it, and selects the window", () =>
    expect(viewSessionCommand("$3", 1)).toBe(
      "new-session -t '$3' ; set-option @tmux-workspace-view '$3' ; set-option destroy-unattached on ; select-window -t ':1'"
    ))
  it("runs the view commands only while the id still names a session of the same server", () =>
    expect(viewSessionArgs("$3", 1, 4242)).toEqual([
      "if-shell",
      "-F",
      "-t",
      "$3",
      "#{==:#{pid}:#{session_id},4242:$3}",
      viewSessionCommand("$3", 1)
    ]))
})

describe("attachSession", () => {
  it("opens every window of a session, split from the first", async () => {
    await attachSession({ session: "dev" }, service)
    const calls = vi.mocked(vscode.window.createTerminal).mock.calls.map(([o]) => o)
    expect(calls).toHaveLength(2)
    const iconPath = new vscode.ThemeIcon("tmux-workspace-logo")
    expect(calls[0]).toEqual({
      name: "tmux: dev:0",
      shellPath: "tmux",
      shellArgs: viewSessionArgs("$3", 0, 1),
      iconPath
    })
    const first = vi.mocked(vscode.window.createTerminal).mock.results[0]?.value
    expect(calls[1]).toEqual({
      name: "tmux: dev:1",
      shellPath: "tmux",
      shellArgs: viewSessionArgs("$3", 1, 1),
      iconPath,
      location: { parentTerminal: first }
    })
    expect(first.show).toHaveBeenCalled()
  })
  it("opens only the target window", async () => {
    await attachSession({ session: "dev", sessionId: "$3", windowIndex: 1 }, service)
    expect(vscode.window.createTerminal).toHaveBeenCalledTimes(1)
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: dev:1" }))
  })
  it("reuses a live terminal and splits the missing ones from it", async () => {
    const live = fakeTerminal("tmux: dev:0")
    vscode.window.terminals = [live]
    await attachSession({ session: "dev" }, service)
    expect(vscode.window.createTerminal).toHaveBeenCalledTimes(1)
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(
      expect.objectContaining({ name: "tmux: dev:1", location: { parentTerminal: live } })
    )
    expect(live.show).toHaveBeenCalled()
  })
  it("replaces an exited terminal", async () => {
    const dead = fakeTerminal("tmux: dev:1", { code: 0 })
    vscode.window.terminals = [dead]
    await attachSession({ session: "dev", windowIndex: 1 }, service)
    expect(dead.dispose).toHaveBeenCalled()
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: dev:1" }))
  })
  it("throws when the target is gone", async () => {
    await expect(attachSession({ session: "dev", windowIndex: 9 }, service)).rejects.toThrow("no longer exists")
    await expect(attachSession({ session: "gone" }, service)).rejects.toThrow("no longer exists")
  })
})

describe("findWindowTerminal", () => {
  const args = { shellArgs: viewSessionArgs("$3", 1, 1) }
  it("finds a terminal by its tmux arguments after the session was renamed", () => {
    const t = fakeTerminal("tmux: old:1", undefined, args)
    vscode.window.terminals = [t]
    expect(findWindowTerminal("new", 1, "$3")).toBe(t)
  })
  it("finds a terminal whose arguments were made for an earlier server pid", () => {
    const t = fakeTerminal("tmux: dev:1", undefined, { shellArgs: viewSessionArgs("$3", 1, 99) })
    vscode.window.terminals = [t]
    expect(findWindowTerminal("dev", 1, "$3")).toBe(t)
  })
  it("does not take another session's terminal that has the same name", () => {
    vscode.window.terminals = [fakeTerminal("tmux: dev:1", undefined, { shellArgs: viewSessionArgs("$9", 1, 1) })]
    expect(findWindowTerminal("dev", 1, "$3")).toBeUndefined()
  })
  it("falls back to the name when the terminal's arguments are unknown", () => {
    const restored = fakeTerminal("tmux: dev:1")
    vscode.window.terminals = [restored]
    expect(findWindowTerminal("dev", 1, "$3")).toBe(restored)
  })
})
