import { describe, expect, it } from "vitest"
import { validateSessionName } from "../../../helpers"

describe("validateSessionName", () => {
  it.each(["", "   ", "a:b", "a.b", "a\nb", "$0", " $1", "a#{session_id}", "a#(x)", "a#[x]"])(
    "rejects %j",
    input => expect(validateSessionName(input)).toEqual(expect.any(String))
  )
  it.each(["my sess", "#x", "dev-2", "a$b", "#S"])("accepts %j", input =>
    expect(validateSessionName(input)).toBeUndefined()
  )
})
