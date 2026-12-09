import * as vscode from "@/test/global-mocks/vscode"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { registerSessionsCommands } from "../../../commands"
import { COMMAND_IDS } from "../../../constants"
import { onDidChangeSessions } from "../../../services"
import type { SessionsService } from "../../../types"

const service: SessionsService = {
  list: vi.fn<SessionsService["list"]>(async () => ({ raw: "", sessions: [] })),
  create: vi.fn<SessionsService["create"]>(async () => {}),
  kill: vi.fn<SessionsService["kill"]>(async () => {}),
  select: vi.fn<SessionsService["select"]>(async () => {})
}
const handler = (id: string) => {
  registerSessionsCommands(service)
  const call = vi.mocked(vscode.commands.registerCommand).mock.calls.find(c => c[0] === id)
  if (!call) throw new Error(id)
  return call[1]
}

beforeEach(() => {
  resetVscodeMock()
  vi.clearAllMocks()
})

const fired = vi.fn<() => void>()
onDidChangeSessions(fired)

describe("delete command", () => {
  it("does nothing when cancelled", async () => {
    vi.mocked(vscode.window.showWarningMessage).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.delete)({ target: { session: "dev" } })
    expect(service.kill).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
  it("does not notify when the picker is cancelled", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.delete)()
    expect(fired).not.toHaveBeenCalled()
  })
  it("kills and fires change event on confirm", async () => {
    vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Kill")
    await handler(COMMAND_IDS.delete)({ target: { session: "dev", sessionId: "$4" } })
    expect(service.kill).toHaveBeenCalledWith("dev", "$4")
    expect(fired).toHaveBeenCalled()
  })
  it("shows the error message on failure", async () => {
    vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Kill")
    vi.mocked(service.kill).mockRejectedValueOnce(new Error("can't find session"))
    await handler(COMMAND_IDS.delete)({ target: { session: "dev" } })
    expect(vscode.window.showErrorMessage).toHaveBeenCalledWith("can't find session")
  })
})

describe("create command", () => {
  it("creates the named session", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValue("my sess")
    await handler(COMMAND_IDS.create)()
    expect(service.create).toHaveBeenCalledWith("my sess")
  })
  it("does not notify when cancelled", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.create)()
    expect(service.create).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
  it("notifies on success", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValue("x")
    await handler(COMMAND_IDS.create)()
    expect(fired).toHaveBeenCalledTimes(1)
  })
})

describe("attach command", () => {
  it("does not notify when the picker is cancelled", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.attach)()
    expect(service.select).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
  it("notifies on success", async () => {
    vi.mocked(vscode.window.createTerminal).mockReturnValue({ show: () => {} })
    await handler(COMMAND_IDS.attach)({ target: { session: "dev" } })
    expect(fired).toHaveBeenCalledTimes(1)
  })
})
