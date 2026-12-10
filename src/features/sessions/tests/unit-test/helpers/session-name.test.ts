import { describe, expect, it } from "vitest"
import { toSessionName, validateSessionName } from "../../../helpers"

describe("validateSessionName", () => {
  it.each(["", "   ", "a:b", "a.b", "a\nb", "$0", " $1", "a#{session_id}", "a#(x)", "a#[x]"])(
    "rejects %j",
    input => expect(validateSessionName(input)).toEqual(expect.any(String))
  )
  it.each(["my sess", "#x", "dev-2", "a$b", "#S"])("accepts %j", input =>
    expect(validateSessionName(input)).toBeUndefined()
  )
})

describe("toSessionName", () => {
  it.each([
    ["my.app", "my_app"],
    ["host:8080", "host_8080"],
    ["$home", "_home"],
    ["a#{b}", "a_{b}"],
    [" api ", "api"]
  ])("turns %j into %j", (folder, name) => {
    expect(toSessionName(folder)).toBe(name)
    expect(validateSessionName(toSessionName(folder))).toBeUndefined()
  })
})
