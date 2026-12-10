import { describe, expect, it } from "vitest"
import { PREVIEW_LINES } from "../../../constants"
import { openLink, previewText, rowWindow } from "../../../helpers"

const pane = { id: "%1", pid: 1, command: "sh" }
const window = { index: 0, name: "sh", attached: false, panes: [pane] }
const session = { id: "$1", name: "dev", attached: false, serverPid: 1, windows: [window] }
const target = { session: "dev" }

describe("rowWindow", () => {
  it("is the window of a window row or of a one-window session row", () => {
    expect(rowWindow({ kind: "window", window, session, target })).toBe(window)
    expect(rowWindow({ kind: "session", session, target })).toBe(window)
  })
  it("is undefined for a session row that groups several windows", () =>
    expect(
      rowWindow({ kind: "session", session: { ...session, windows: [window, window] }, target })
    ).toBeUndefined())
})

describe("previewText", () => {
  it("drops trailing blank lines and trailing spaces", () =>
    expect(previewText("a  \n\nb\n   \n\n")).toBe("a\n\nb"))
  it("keeps only the last lines", () => {
    const lines = Array.from({ length: PREVIEW_LINES + 5 }, (_, i) => `line ${i}`)
    expect(previewText(lines.join("\n")).split("\n")).toEqual(lines.slice(5))
  })
  it("is empty for a blank screen", () => expect(previewText("\n  \n")).toBe(""))
})

describe("openLink", () => {
  it("links the open command with the row's target as argument", () => {
    const link = openLink({ session: "dev", sessionId: "$1", windowIndex: 2 })
    const match = /^\[Open\]\(command:tmuxWorkspace\.attach\?(.+)\)$/.exec(link)
    expect(JSON.parse(decodeURIComponent(match?.[1] ?? ""))).toEqual([
      { target: { session: "dev", sessionId: "$1", windowIndex: 2 } }
    ])
  })
})
