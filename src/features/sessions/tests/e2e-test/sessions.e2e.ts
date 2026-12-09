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

async function waitFor(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 50 && !(await check()); i++) await new Promise(r => setTimeout(r, 100))
}

suite("sessions", () => {
  test("create, open every window split (idempotent) and delete with its view sessions", async () => {
    assert.ok(process.env["TMUX_TMPDIR"]?.includes("ti-e2e-"), "must not touch the real tmux server")
    const win = vscode.window as unknown as Record<string, unknown>
    win["showInputBox"] = async () => "e2e"
    win["showWarningMessage"] = async () => "Kill"

    await vscode.commands.executeCommand("workbench.view.extension.tmuxIntegrated")
    await vscode.commands.executeCommand("tmuxIntegrated.create")
    assert.ok((await sessionNames()).includes("e2e"))

    await run("tmux", ["new-window", "-d", "-t", "=e2e"], { env })
    const arg = { target: { session: "e2e" } }
    await vscode.commands.executeCommand("tmuxIntegrated.attach", arg)
    await vscode.commands.executeCommand("tmuxIntegrated.attach", arg)
    const names = vscode.window.terminals.map(t => t.name).filter(n => n.startsWith("tmux: e2e:"))
    assert.strictEqual(new Set(names).size, 2)
    assert.strictEqual(names.length, 2)

    // One hidden view session per window terminal, next to the real session.
    await waitFor(async () => (await sessionNames()).length === 3)
    assert.strictEqual((await sessionNames()).length, 3)

    // After a rename the open terminals are still found by their tmux arguments: no duplicates.
    win["showInputBox"] = async () => "e2e-renamed"
    await vscode.commands.executeCommand("tmuxIntegrated.rename", {
      session: { name: "e2e" },
      target: { session: "e2e" }
    })
    assert.ok((await sessionNames()).includes("e2e-renamed"))
    const renamed = { target: { session: "e2e-renamed" } }
    await vscode.commands.executeCommand("tmuxIntegrated.attach", renamed)
    assert.strictEqual(vscode.window.terminals.filter(t => t.name.startsWith("tmux: e2e")).length, 2)

    await vscode.commands.executeCommand("tmuxIntegrated.delete", renamed)
    assert.deepStrictEqual(await sessionNames(), [])
  })
})
