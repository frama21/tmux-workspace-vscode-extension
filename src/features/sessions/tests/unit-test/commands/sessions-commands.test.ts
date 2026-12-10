import * as vscode from "@/test/global-mocks/vscode"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { registerSessionsCommands } from "../../../commands"
import { COMMAND_IDS } from "../../../constants"
import { onDidChangeSessions } from "../../../services"
import type { SessionsService } from "../../../types"

const service: SessionsService = {
  list: vi.fn<SessionsService["list"]>(async () => ({ sessions: [] })),
  create: vi.fn<SessionsService["create"]>(async () => {}),
  newWindow: vi.fn<SessionsService["newWindow"]>(async () => {}),
  kill: vi.fn<SessionsService["kill"]>(async () => {}),
  killWindow: vi.fn<SessionsService["killWindow"]>(async () => {}),
  renameSession: vi.fn<SessionsService["renameSession"]>(async () => {}),
  renameWindow: vi.fn<SessionsService["renameWindow"]>(async () => {}),
  capture: vi.fn<SessionsService["capture"]>(async () => "")
}
const dev = {
  id: "$1",
  name: "dev",
  attached: false,
  serverPid: 1,
  windows: [{ index: 0, name: "sh", attached: false, panes: [{ id: "%0", pid: 1, command: "sh" }] }]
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

describe("new window command", () => {
  it("adds a window to the row's session and notifies", async () => {
    await handler(COMMAND_IDS.newWindow)({ target: { session: "dev", sessionId: "$4" } })
    expect(service.newWindow).toHaveBeenCalledWith("dev", "$4")
    expect(fired).toHaveBeenCalledTimes(1)
  })
})

describe("kill window command", () => {
  const arg = { target: { session: "dev", sessionId: "$4", windowIndex: 1 } }
  it("kills the window, closes its terminal and notifies on confirm", async () => {
    const terminal = { name: "tmux: dev:1", creationOptions: {}, dispose: vi.fn<() => void>() }
    vscode.window.terminals = [terminal]
    vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Kill")
    await handler(COMMAND_IDS.killWindow)(arg)
    expect(service.killWindow).toHaveBeenCalledWith("dev", 1, "$4")
    expect(terminal.dispose).toHaveBeenCalled()
    expect(fired).toHaveBeenCalledTimes(1)
  })
  it("does nothing when cancelled or without a window", async () => {
    vi.mocked(vscode.window.showWarningMessage).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.killWindow)(arg)
    await handler(COMMAND_IDS.killWindow)({ target: { session: "dev" } })
    expect(service.killWindow).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
})

describe("rename command", () => {
  const session = { session: { name: "dev" }, target: { session: "dev", sessionId: "$4" } }
  const window = { window: { name: "bash" }, target: { session: "dev", sessionId: "$4", windowIndex: 1 } }
  it("renames a session, offering its current name", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValue(" api ")
    await handler(COMMAND_IDS.rename)(session)
    expect(vscode.window.showInputBox).toHaveBeenCalledWith(expect.objectContaining({ value: "dev" }))
    expect(service.renameSession).toHaveBeenCalledWith("dev", "api", "$4")
    expect(fired).toHaveBeenCalledTimes(1)
  })
  it("renames a window", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValue("logs")
    await handler(COMMAND_IDS.rename)(window)
    expect(vscode.window.showInputBox).toHaveBeenCalledWith(expect.objectContaining({ value: "bash" }))
    expect(service.renameWindow).toHaveBeenCalledWith("dev", 1, "logs", "$4")
  })
  it("does nothing when cancelled or unchanged", async () => {
    vi.mocked(vscode.window.showInputBox).mockResolvedValueOnce(undefined).mockResolvedValueOnce("bash")
    await handler(COMMAND_IDS.rename)(window)
    await handler(COMMAND_IDS.rename)(window)
    expect(service.renameWindow).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
})

describe("attach command", () => {
  it("does not notify when the picker is cancelled", async () => {
    vi.mocked(service.list).mockResolvedValueOnce({ sessions: [dev, { ...dev, id: "$2", name: "b" }] })
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.attach)()
    expect(vscode.window.createTerminal).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
  it("takes the only session without a picker and notifies", async () => {
    const snapshot = { sessions: [dev] }
    vi.mocked(service.list).mockResolvedValueOnce(snapshot).mockResolvedValueOnce(snapshot)
    vi.mocked(vscode.window.createTerminal).mockReturnValue({ show: () => {} })
    await handler(COMMAND_IDS.attach)()
    expect(vscode.window.showQuickPick).not.toHaveBeenCalled()
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: dev:0" }))
    expect(fired).toHaveBeenCalledTimes(1)
  })
})

const folder = (name: string) => ({ name, uri: { scheme: "file", fsPath: `/work/${name}` } })

describe("open workspace session command", () => {
  beforeEach(() => vi.mocked(vscode.window.createTerminal).mockReturnValue({ show: () => {} }))

  it("does nothing without a workspace folder", async () => {
    await handler(COMMAND_IDS.openWorkspace)()
    expect(service.list).not.toHaveBeenCalled()
    expect(fired).not.toHaveBeenCalled()
  })
  it("creates the session in the folder, then opens it", async () => {
    vscode.workspace.workspaceFolders = [folder("my.app")]
    const created = { ...dev, id: "$9", name: "my_app" }
    vi.mocked(service.list)
      .mockResolvedValueOnce({ sessions: [dev] })
      .mockResolvedValueOnce({ sessions: [created] })
    await handler(COMMAND_IDS.openWorkspace)()
    expect(service.create).toHaveBeenCalledWith("my_app", "/work/my.app")
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: my_app:0" }))
    expect(fired).toHaveBeenCalledTimes(1)
  })
  it("opens an existing session without creating it", async () => {
    vscode.workspace.workspaceFolders = [folder("dev")]
    vi.mocked(service.list).mockResolvedValue({ sessions: [dev] })
    await handler(COMMAND_IDS.openWorkspace)()
    expect(service.create).not.toHaveBeenCalled()
    expect(vscode.window.createTerminal).toHaveBeenCalledWith(expect.objectContaining({ name: "tmux: dev:0" }))
  })
  it("asks which folder in a multi-root workspace", async () => {
    vscode.workspace.workspaceFolders = [folder("a"), folder("b")]
    vi.mocked(vscode.window.showWorkspaceFolderPick).mockResolvedValue(undefined)
    await handler(COMMAND_IDS.openWorkspace)()
    expect(vscode.window.showWorkspaceFolderPick).toHaveBeenCalled()
    expect(service.list).not.toHaveBeenCalled()
  })
})
