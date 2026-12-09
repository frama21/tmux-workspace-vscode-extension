import { describe, expect, it } from "vitest"
import { toTarget } from "../../../helpers"

describe("toTarget", () => {
  it("keeps sessionId", () =>
    expect(toTarget({ target: { session: "a", sessionId: "$3", windowIndex: 1 } })).toEqual({
      session: "a",
      sessionId: "$3",
      windowIndex: 1
    }))
  it("accepts a tree node", () => expect(toTarget({ target: { session: "a" } })).toEqual({ session: "a" }))
  it("keeps window and pane", () =>
    expect(toTarget({ target: { session: "a", windowIndex: 1, paneId: "%2" } })).toEqual({
      session: "a",
      windowIndex: 1,
      paneId: "%2"
    }))
  it.each([undefined, null, {}, { target: { session: 1 } }, "x"])("rejects %j", arg =>
    expect(toTarget(arg)).toBeUndefined()
  )
})
