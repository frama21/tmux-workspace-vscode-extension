import * as vscode from "@/test/global-mocks/vscode"
import { TmuxNotFoundError } from "@/features/sessions"
import type { SessionsService, SessionsSnapshot } from "@/features/sessions"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { SessionTreeView } from "../../../views"

const snap = (raw: string): SessionsSnapshot => ({
  raw,
  sessions: [
    {
      id: "$1",
      name: "dev",
      attached: false,
      serverPid: 1,
      windows: [{ index: 2, name: "w", attached: false, panes: [{ id: "%5", pid: 9, command: "sh" }] }]
    }
  ]
})
const list = vi.fn<SessionsService["list"]>()
const service: SessionsService = {
  list,
  create: vi.fn<SessionsService["create"]>(),
  newWindow: vi.fn<SessionsService["newWindow"]>(),
  kill: vi.fn<SessionsService["kill"]>(),
  killWindow: vi.fn<SessionsService["killWindow"]>(),
  renameSession: vi.fn<SessionsService["renameSession"]>(),
  renameWindow: vi.fn<SessionsService["renameWindow"]>()
}

beforeEach(() => {
  vi.useFakeTimers()
  resetVscodeMock()
  list.mockReset()
  list.mockResolvedValue(snap("a"))
})
afterEach(() => vi.useRealTimers())

describe("SessionTreeView polling", () => {
  it("does not poll while hidden", async () => {
    const v = new SessionTreeView(service)
    v.setVisible(false)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(list).not.toHaveBeenCalled()
  })
  it("polls immediately then every 3 s", async () => {
    const v = new SessionTreeView(service)
    v.setVisible(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(list).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(3000)
    expect(list).toHaveBeenCalledTimes(2)
    v.setVisible(false)
    await vi.advanceTimersByTimeAsync(9000)
    expect(list).toHaveBeenCalledTimes(2)
  })
  it("skips ticks while list is pending", async () => {
    list.mockReturnValue(new Promise(() => {}))
    const v = new SessionTreeView(service)
    v.setVisible(true)
    await vi.advanceTimersByTimeAsync(9000)
    expect(list).toHaveBeenCalledTimes(1)
  })
})

describe("SessionTreeView data", () => {
  it("fires only when raw changes", async () => {
    const v = new SessionTreeView(service)
    const fired = vi.fn<() => void>()
    v.onDidChangeTreeData(fired)
    await v.refresh()
    await v.refresh()
    expect(fired).toHaveBeenCalledTimes(1)
    list.mockResolvedValue(snap("b"))
    await v.refresh()
    expect(fired).toHaveBeenCalledTimes(2)
  })
  it("keeps the last snapshot on generic errors", async () => {
    const v = new SessionTreeView(service)
    await v.refresh()
    vi.spyOn(console, "error").mockImplementation(() => {})
    list.mockRejectedValue(new Error("boom"))
    await v.refresh()
    expect(v.getChildren()).toHaveLength(1)
  })
  it("sets the missing context and empties the tree on TmuxNotFoundError", async () => {
    const v = new SessionTreeView(service)
    await v.refresh()
    list.mockRejectedValue(new TmuxNotFoundError())
    await v.refresh()
    expect(vscode.commands.executeCommand).toHaveBeenCalledWith("setContext", "tmuxIntegrated.tmuxMissing", true)
    expect(v.getChildren()).toEqual([])
  })
  it("resets the missing context and repopulates when tmux appears", async () => {
    const v = new SessionTreeView(service)
    list.mockRejectedValue(new TmuxNotFoundError())
    await v.refresh()
    list.mockResolvedValue(snap("a"))
    await v.refresh()
    expect(vscode.commands.executeCommand).toHaveBeenLastCalledWith(
      "setContext",
      "tmuxIntegrated.tmuxMissing",
      false
    )
    expect(v.getChildren()).toHaveLength(1)
  })
  it("shows a one-window session as a single row", async () => {
    const v = new SessionTreeView(service)
    await v.refresh()
    const [s] = v.getChildren()
    if (!s) throw new Error("no session")
    expect(s.target).toEqual({ session: "dev", sessionId: "$1" })
    const item = v.getTreeItem(s)
    expect(item).toMatchObject({ id: "$1", label: "dev", description: "pid 9 · sh", contextValue: "session" })
    expect(item.collapsibleState).toBe(vscode.TreeItemCollapsibleState.None)
    expect(item.command).toBeUndefined()
    expect(v.getChildren(s)).toEqual([])
  })
  it("groups the windows of a session that has several", async () => {
    const pane = { id: "%0", pid: 1, command: "sh" }
    const session = {
      id: "$0",
      name: "server",
      attached: false,
      serverPid: 7,
      windows: [
        { index: 0, name: "bash", attached: false, panes: [pane] },
        { index: 1, name: "bash", attached: false, panes: [pane, pane] }
      ]
    }
    list.mockResolvedValue({ raw: "g", sessions: [session] })
    const v = new SessionTreeView(service)
    await v.refresh()
    const [s] = v.getChildren()
    if (!s) throw new Error("no session")
    expect(v.getTreeItem(s)).toMatchObject({
      label: "server",
      description: "pid 7",
      collapsibleState: vscode.TreeItemCollapsibleState.Expanded
    })
    const windows = v.getChildren(s)
    expect(windows.map(w => w.target)).toEqual([
      { session: "server", sessionId: "$0", windowIndex: 0 },
      { session: "server", sessionId: "$0", windowIndex: 1 }
    ])
    expect(windows.map(w => v.getTreeItem(w))).toMatchObject([
      { id: "$0:0", label: "bash", description: "pid 1 · sh", contextValue: "window" },
      { id: "$0:1", label: "bash", description: "2 panes", contextValue: "window" }
    ])
    expect(windows.flatMap(w => v.getChildren(w))).toEqual([])
  })
})
