import { describe, expect, it } from "vitest"
import { toRowName, toTarget, validateWindowName } from "../../../helpers"

describe("toTarget", () => {
  it("keeps sessionId", () =>
    expect(toTarget({ target: { session: "a", sessionId: "$3", windowIndex: 1 } })).toEqual({
      session: "a",
      sessionId: "$3",
      windowIndex: 1
    }))
  it("accepts a tree node", () => expect(toTarget({ target: { session: "a" } })).toEqual({ session: "a" }))
  it("keeps the window and drops unknown keys", () =>
    expect(toTarget({ target: { session: "a", windowIndex: 1, paneId: "%2" } })).toEqual({
      session: "a",
      windowIndex: 1
    }))
  it.each([undefined, null, {}, { target: { session: 1 } }, "x"])("rejects %j", arg =>
    expect(toTarget(arg)).toBeUndefined()
  )
})

describe("toRowName", () => {
  it("prefers the window name, then the session name", () => {
    expect(toRowName({ window: { name: "bash" }, session: { name: "dev" } })).toBe("bash")
    expect(toRowName({ session: { name: "dev" } })).toBe("dev")
  })
  it.each([undefined, null, {}, { window: { name: 1 } }])("returns undefined for %j", arg =>
    expect(toRowName(arg)).toBeUndefined()
  )
})

describe("validateWindowName", () => {
  it("accepts names tmux allows in a window", () => expect(validateWindowName("api: logs.v2")).toBeUndefined())
  it.each(["", "  ", "a\u0007b"])("rejects %j", name => expect(validateWindowName(name)).toBeDefined())
})
