import type * as vscode from "vscode"
import { describe, expect, it, vi } from "vitest"
import { loadFeatures } from "../../services"

describe("loadFeatures", () => {
  it("isolates a throwing feature and still activates the rest", async () => {
    const b = vi.fn<() => void>()
    const log = { error: vi.fn<() => void>() } as unknown as vscode.LogOutputChannel
    const context = {} as vscode.ExtensionContext
    await expect(
      loadFeatures(
        [
          {
            id: "A",
            activate: () => {
              throw new Error("boom")
            }
          },
          { id: "B", activate: b }
        ],
        context,
        log
      )
    ).resolves.toBeUndefined()
    expect(b).toHaveBeenCalledWith(context)
    expect(log.error).toHaveBeenCalledTimes(1)
    expect(vi.mocked(log.error).mock.calls[0]?.[0]).toContain("A")
  })
})
