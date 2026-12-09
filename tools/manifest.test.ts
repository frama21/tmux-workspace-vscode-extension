import { describe, expect, it } from "vitest"
import { mergeContributes } from "./manifest"

describe("mergeContributes", () => {
  it("merges objects by key and concatenates arrays", () => {
    const merged = mergeContributes(
      { commands: [{ command: "a" }], menus: { "view/title": [{ command: "a" }] } },
      { commands: [{ command: "b" }], menus: { "view/item/context": [{ command: "b" }] } }
    )
    expect(merged).toEqual({
      commands: [{ command: "a" }, { command: "b" }],
      menus: { "view/title": [{ command: "a" }], "view/item/context": [{ command: "b" }] }
    })
  })
  it("rejects two features setting the same scalar", () => {
    expect(() => mergeContributes({ x: { y: 1 } }, { x: { y: 2 } })).toThrow("contributes.x.y")
  })
})
