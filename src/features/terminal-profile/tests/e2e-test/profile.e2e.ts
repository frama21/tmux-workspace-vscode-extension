import * as assert from "node:assert"
import * as vscode from "vscode"

suite("terminal profile", () => {
  test("is contributed", () => {
    const ext = vscode.extensions.getExtension("local.tmux-integrated")
    assert.strictEqual(ext?.packageJSON.contributes.terminal.profiles[0].id, "tmuxIntegrated.profile")
  })
})
