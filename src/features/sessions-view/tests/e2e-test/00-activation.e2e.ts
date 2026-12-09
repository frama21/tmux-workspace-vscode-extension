import * as assert from "node:assert"
import * as vscode from "vscode"

suite("activation", () => {
  test("activates lazily when the view opens", async () => {
    const ext = vscode.extensions.getExtension("frama21.tmux-workspace")
    assert.ok(ext)
    assert.strictEqual(ext.isActive, false)
    await vscode.commands.executeCommand("workbench.view.extension.tmuxWorkspace")
    const deadline = Date.now() + 5000
    while (!ext.isActive && Date.now() < deadline) await new Promise(r => setTimeout(r, 50))
    assert.strictEqual(ext.isActive, true)
  })
})
