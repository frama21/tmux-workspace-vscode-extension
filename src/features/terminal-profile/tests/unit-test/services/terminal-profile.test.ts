import * as vscode from "@/test/global-mocks/vscode"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { resetVscodeMock } from "@/test/global-mocks/vscode"
import { TmuxNotFoundError } from "@/features/sessions"
import type { SessionsService } from "@/features/sessions"
import { NEW_SESSION_LABEL } from "../../../constants"
import { resolveTmuxProfile } from "../../../services"

const service: SessionsService = {
  list: vi.fn<SessionsService["list"]>(async () => ({
    sessions: [{ name: "dev" }, { name: "ops" }] as never
  })),
  create: vi.fn<SessionsService["create"]>(async () => {}),
  newWindow: vi.fn<SessionsService["newWindow"]>(async () => {}),
  kill: vi.fn<SessionsService["kill"]>(async () => {}),
  killWindow: vi.fn<SessionsService["killWindow"]>(async () => {}),
  renameSession: vi.fn<SessionsService["renameSession"]>(async () => {}),
  renameWindow: vi.fn<SessionsService["renameWindow"]>(async () => {}),
  capture: vi.fn<SessionsService["capture"]>(async () => "")
}

beforeEach(() => {
  resetVscodeMock()
  vi.clearAllMocks()
})

describe("resolveTmuxProfile", () => {
  it("opens an existing session", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue("dev")
    const iconPath = new vscode.ThemeIcon("tmux-workspace-logo")
    const profile = await resolveTmuxProfile(service)
    expect(vi.mocked(vscode.window.showQuickPick).mock.calls[0]?.[0]).toEqual(["dev", "ops", NEW_SESSION_LABEL])
    expect(profile).toMatchObject({
      options: { name: "tmux: dev", shellPath: "tmux", shellArgs: ["new-session", "-A", "-s", "dev"], iconPath }
    })
  })
  it("asks for a name on new session", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(NEW_SESSION_LABEL)
    vi.mocked(vscode.window.showInputBox).mockResolvedValue("x y")
    const profile = await resolveTmuxProfile(service)
    expect(profile).toMatchObject({ options: { shellArgs: ["new-session", "-A", "-s", "x y"] } })
  })
  it("returns undefined when the picker is cancelled", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined)
    expect(await resolveTmuxProfile(service)).toBeUndefined()
  })
  it("returns undefined when the input is cancelled", async () => {
    vi.mocked(vscode.window.showQuickPick).mockResolvedValue(NEW_SESSION_LABEL)
    vi.mocked(vscode.window.showInputBox).mockResolvedValue(undefined)
    expect(await resolveTmuxProfile(service)).toBeUndefined()
  })
  it("shows an error when tmux is missing", async () => {
    vi.mocked(service.list).mockRejectedValueOnce(new TmuxNotFoundError("tmux not found"))
    expect(await resolveTmuxProfile(service)).toBeUndefined()
    expect(vscode.window.showErrorMessage).toHaveBeenCalled()
  })
})
