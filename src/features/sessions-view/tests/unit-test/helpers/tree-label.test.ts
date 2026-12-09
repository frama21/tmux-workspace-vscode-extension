import { describe, expect, it } from "vitest"
import { nodeAccessibilityLabel, paneDescription, sessionDescription, windowLabel } from "../../../helpers"
import type { SessionTreeNode } from "../../../types"

const pane = { id: "%1", pid: 4133, command: "nvim" }
const window = { index: 0, name: "nvim", panes: [pane] }
const session = { id: "$1", name: "dev", attached: true, serverPid: 4121, windows: [window] }

describe("labels", () => {
  it("formats session, window and pane", () => {
    expect(sessionDescription({ ...session, attached: false })).toBe("pid 4121")
    expect(sessionDescription(session)).toBe("pid 4121 · ● attached")
    expect(windowLabel(window)).toBe("0: nvim")
    expect(paneDescription(pane)).toBe("pid 4133 · nvim")
  })
  it("builds accessibility labels", () => {
    const node: SessionTreeNode = { kind: "session", session, target: { session: "dev" } }
    expect(nodeAccessibilityLabel(node)).toBe("tmux session dev, server pid 4121, attached")
  })
})
