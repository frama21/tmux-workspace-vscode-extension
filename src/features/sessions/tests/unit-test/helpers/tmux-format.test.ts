import { describe, expect, it } from "vitest"
import { parseListPanes } from "../../../helpers"
import { BAD_LINE_FIXTURE, LIST_PANES_FIXTURE } from "../../fixtures/list-panes.fixtures"

describe("parseListPanes", () => {
  it("groups sessions, windows and panes in order", () => {
    expect(parseListPanes(LIST_PANES_FIXTURE)).toEqual([
      {
        id: "$0",
        name: "my sess",
        attached: true,
        serverPid: 4242,
        windows: [
          {
            index: 0,
            name: "vim",
            panes: [
              { id: "%0", pid: 100, command: "vim" },
              { id: "%1", pid: 101, command: "zsh" }
            ]
          },
          { index: 1, name: "logs", panes: [{ id: "%2", pid: 102, command: "tail" }] }
        ]
      },
      {
        id: "$1",
        name: "dev",
        attached: false,
        serverPid: 4242,
        windows: [{ index: 0, name: "sh", panes: [{ id: "%3", pid: 103, command: "bash" }] }]
      }
    ])
  })
  it("returns [] for empty output", () => expect(parseListPanes("")).toEqual([]))
  it("skips lines with 8 fields", () => expect(parseListPanes(BAD_LINE_FIXTURE)).toEqual([]))
  it("handles a trailing newline", () => expect(parseListPanes(LIST_PANES_FIXTURE + "\n")).toHaveLength(2))
})
