import * as assert from "node:assert"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import * as vscode from "vscode"

const run = promisify(execFile)
const env = { ...process.env, TMUX: "", TMUX_TMPDIR: process.env["TMUX_TMPDIR"] }

async function sessionNames(): Promise<string[]> {
  try {
    const { stdout } = await run("tmux", ["list-sessions", "-F", "#{session_name}"], { env })
    return stdout.split("\n").filter(Boolean)
  } catch {
    return []
  }
}

suite("sessions", () => {
  test("create, attach (idempotent) and delete", async () => {
    assert.ok(process.env["TMUX_TMPDIR"]?.includes("ti-e2e-"), "must not touch the real tmux server")
    const win = vscode.window as unknown as Record<string, unknown>
    win["showInputBox"] = async () => "e2e"
    win["showWarningMessage"] = async () => "Kill"

    await vscode.commands.executeCommand("workbench.view.extension.tmuxIntegrated")
    await vscode.commands.executeCommand("tmuxIntegrated.create")
    assert.ok((await sessionNames()).includes("e2e"))

    const arg = { target: { session: "e2e" } }
    await vscode.commands.executeCommand("tmuxIntegrated.attach", arg)
    await vscode.commands.executeCommand("tmuxIntegrated.attach", arg)
    assert.strictEqual(vscode.window.terminals.filter(t => t.name === "tmux: e2e").length, 1)

    await vscode.commands.executeCommand("tmuxIntegrated.delete", arg)
    assert.ok(!(await sessionNames()).includes("e2e"))
  })
})
