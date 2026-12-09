import { describe, expect, it } from "vitest"
import {
  nodeAccessibilityLabel,
  paneDescription,
  sessionDescription,
  windowDescription,
  windowRowDescription
} from "../../../helpers"
import type { SessionTreeNode } from "../../../types"

const pane = { id: "%1", pid: 4133, command: "nvim" }
const window = { index: 0, name: "nvim", attached: false, panes: [pane] }
const session = { id: "$1", name: "dev", attached: true, serverPid: 4121, windows: [window] }

describe("labels", () => {
  it("describes a one-window session by its pane, a group by the server pid", () => {
    expect(sessionDescription({ ...session, attached: false })).toBe("pid 4133 · nvim")
    expect(sessionDescription(session)).toBe("pid 4133 · nvim · ● attached")
    expect(sessionDescription({ ...session, attached: false, windows: [window, window] })).toBe("pid 4121")
    expect(paneDescription(pane)).toBe("pid 4133 · nvim")
  })
  it("describes a window by its only pane, or by its pane count", () => {
    expect(windowDescription(window)).toBe("pid 4133 · nvim")
    expect(windowDescription({ ...window, panes: [pane, { ...pane, id: "%2" }] })).toBe("2 panes")
  })
  it("marks an attached window only while its session is not attached as a whole", () => {
    const viewed = { ...window, attached: true }
    expect(windowRowDescription(viewed, { ...session, attached: false })).toBe("pid 4133 · nvim · ● attached")
    expect(windowRowDescription(viewed, session)).toBe("pid 4133 · nvim")
    expect(windowRowDescription(window, { ...session, attached: false })).toBe("pid 4133 · nvim")
  })
  it("builds accessibility labels", () => {
    const node: SessionTreeNode = { kind: "session", session, target: { session: "dev" } }
    expect(nodeAccessibilityLabel(node)).toBe("tmux session dev, server pid 4121, attached")
    const w: SessionTreeNode = { kind: "window", window, session, target: { session: "dev", windowIndex: 0 } }
    expect(nodeAccessibilityLabel(w)).toBe("tmux window 0: nvim, pane %1, pid 4133 · nvim")
  })
})
