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
      windows: [{ index: 2, name: "w", panes: [{ id: "%5", pid: 9, command: "sh" }] }]
    }
  ]
})
const list = vi.fn<SessionsService["list"]>()
const service: SessionsService = {
  list,
  create: vi.fn<SessionsService["create"]>(),
  kill: vi.fn<SessionsService["kill"]>(),
  select: vi.fn<SessionsService["select"]>()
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
  it("builds window and pane targets with ids", async () => {
    const v = new SessionTreeView(service)
    await v.refresh()
    const [s] = v.getChildren()
    if (!s) throw new Error("no session")
    expect(v.getTreeItem(s).id).toBe("$1")
    expect(v.getTreeItem(s).contextValue).toBe("session")
    const [w] = v.getChildren(s)
    if (!w) throw new Error("no window")
    expect(w.target).toEqual({ session: "dev", sessionId: "$1", windowIndex: 2 })
    expect(v.getTreeItem(w).id).toBe("$1:2")
    const [p] = v.getChildren(w)
    if (!p) throw new Error("no pane")
    expect(p.target).toEqual({ session: "dev", sessionId: "$1", windowIndex: 2, paneId: "%5" })
    expect(v.getTreeItem(p).command).toBeUndefined()
  })
  it("gives a pane shared by two grouped sessions distinct item ids", async () => {
    const pane = { id: "%0", pid: 1, command: "sh" }
    const mk = (id: string, name: string) => ({
      id,
      name,
      attached: false,
      serverPid: 1,
      windows: [{ index: 0, name: "w", panes: [pane] }]
    })
    list.mockResolvedValue({ raw: "g", sessions: [mk("$0", "a"), mk("$1", "b")] })
    const v = new SessionTreeView(service)
    await v.refresh()
    const ids = v.getChildren().map(s => {
      const w = v.getChildren(s)[0]
      const p = w && v.getChildren(w)[0]
      return p && v.getTreeItem(p).id
    })
    expect(ids).toEqual(["$0:0/%0", "$1:0/%0"])
  })
})
