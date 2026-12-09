import * as vscode from "@/test/global-mocks/vscode"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { attachSession } from "../../../services"
import type { SessionsService } from "../../../types"

const fakeTerminal = (name: string, exitStatus?: object) => ({
  name,
  exitStatus,
  show: vi.fn<() => void>(),
  dispose: vi.fn<() => void>()
})
const order: string[] = []
const service: SessionsService = {
  list: vi.fn<SessionsService["list"]>(),
  create: vi.fn<SessionsService["create"]>(),
  kill: vi.fn<SessionsService["kill"]>(),
  select: vi.fn<SessionsService["select"]>(async () => void order.push("select"))
}

beforeEach(() => {
  resetVscodeMock()
  order.length = 0
  vi.mocked(vscode.window.createTerminal).mockImplementation(() => fakeTerminal("new"))
})

describe("attachSession", () => {
  it("shows an existing live terminal", async () => {
    const t = fakeTerminal("tmux: dev")
    vscode.window.terminals = [t]
    await attachSession({ session: "dev" }, service)
    expect(t.show).toHaveBeenCalled()
    expect(vscode.window.createTerminal).not.toHaveBeenCalled()
  })
  it("replaces an exited terminal", async () => {
    const t = fakeTerminal("tmux: dev", { code: 0 })
    vscode.window.terminals = [t]
    await attachSession({ session: "dev" }, service)
    expect(t.dispose).toHaveBeenCalled()
    expect(vscode.window.createTerminal).toHaveBeenCalledWith({
      name: "tmux: dev",
      shellPath: "tmux",
      shellArgs: ["attach-session", "-t", "=dev"]
    })
  })
  it("creates when none exists", async () => {
    await attachSession({ session: "dev" }, service)
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: dev" }))
  })
  it("selects before looking up terminals", async () => {
    Object.defineProperty(vscode.window, "terminals", {
      configurable: true,
      get: () => (order.push("lookup"), [])
    })
    await attachSession({ session: "dev", windowIndex: 1 }, service)
    expect(order).toEqual(["select", "lookup"])
    expect(service.select).toHaveBeenCalledWith({ session: "dev", windowIndex: 1 })
    Object.defineProperty(vscode.window, "terminals", { configurable: true, writable: true, value: [] })
  })
})
