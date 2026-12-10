import { mkdtempSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { TmuxCommandError, createTmuxRunner } from "../../api"
import { viewSessionArgs } from "../../helpers"
import { createSessionsService } from "../../services"

const run = createTmuxRunner({ socketName: "tmux-workspace-test" })
const service = createSessionsService(run)
const names = async () => (await service.list()).sessions.map(s => s.name)

afterAll(async () => {
  await run(["kill-server"]).catch(() => undefined)
})

describe("tmux sessions (isolated socket)", () => {
  it("lists nothing before a server exists", async () => {
    expect((await service.list()).sessions).toEqual([])
  })
  it("creates, rejects duplicates, kills by exact name", async () => {
    await service.create("dev")
    await service.create("dev2")
    await service.create("my sess")
    const { sessions } = await service.list()
    expect(sessions).toHaveLength(3)
    for (const s of sessions) {
      expect(s.serverPid).toBeGreaterThan(0)
      expect(s.windows[0]?.panes[0]?.pid).toBeGreaterThan(0)
    }
    await expect(service.create("dev")).rejects.toBeInstanceOf(TmuxCommandError)
    await service.kill("dev")
    expect(await names()).toEqual(expect.arrayContaining(["dev2", "my sess"]))
    expect(await names()).not.toContain("dev")
    await service.kill("my sess")
    expect(await names()).toEqual(["dev2"])
  })
  it("round-trips #x and kills a $-named session by id without touching others", async () => {
    await service.create("#x")
    await service.create("keepme")
    // tmux allows a literal "$0" name via raw args (the extension validator rejects it)
    await run(["new-session", "-d", "-s", "$0"])
    const dollar = (await service.list()).sessions.find(s => s.name === "$0")
    expect(dollar).toBeDefined()
    expect(await names()).toContain("#x")
    await service.kill("$0", dollar?.id)
    expect(await names()).toEqual(expect.arrayContaining(["keepme", "#x"]))
    expect(await names()).not.toContain("$0")
    await service.kill("#x")
    await service.kill("keepme")
  })
  it("starts a session in a folder and captures its screen", async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "tw-cwd-")))
    await service.create("cwd", dir)
    const index = (await service.list()).sessions.find(s => s.name === "cwd")?.windows[0]?.index ?? 0
    await run(["send-keys", "-t", "=cwd:", "echo at:$PWD", "Enter"])
    let screen = ""
    for (let i = 0; i < 50 && !screen.includes(`at:${dir}`); i++) {
      await new Promise(resolve => setTimeout(resolve, 100))
      screen = await service.capture("cwd", index)
    }
    expect(screen).toContain(`at:${dir}`)
    await service.kill("cwd")
    rmSync(dir, { recursive: true })
  })
  it("a window terminal's arguments do nothing for an id of another server or a gone session", async () => {
    await service.create("live")
    const live = (await service.list()).sessions.find(s => s.name === "live")
    if (!live) throw new Error("no session")
    // Every session, hidden view sessions included: a stray view session would be hidden from list().
    const all = async () => (await run(["list-sessions", "-F", "#{session_name}"])).trim().split("\n").toSorted()
    const before = await all()
    // As after a tmux restart: same id, other server pid. Then an id that no longer exists on this server.
    await run(viewSessionArgs(live.id, 0, live.serverPid + 1))
    await run(viewSessionArgs("$999", 0, live.serverPid))
    expect(await all()).toEqual(before)
    await service.kill("live")
  })
  it("lists a grouped session with the same pane under both sessions", async () => {
    await run(["new-session", "-d", "-s", "ga"])
    await run(["new-session", "-d", "-t", "ga", "-s", "gb"])
    const { sessions } = await service.list()
    const panes = (n: string) => sessions.find(s => s.name === n)?.windows.flatMap(w => w.panes.map(p => p.id))
    expect(panes("ga")).toEqual(panes("gb"))
    await service.kill("ga")
    await service.kill("gb")
  })
  it("hides view sessions and kills them with their session", async () => {
    await run(["new-session", "-d", "-s", "base", "-n", "one"])
    await run(["new-window", "-d", "-t", "=base", "-n", "two"])
    const base = (await service.list()).sessions.find(s => s.name === "base")
    if (!base) throw new Error("no base session")
    // Detached here, so destroy-unattached is left out: it would end the view at once.
    await run(["new-session", "-d", "-t", base.id, ";", "set-option", "@tmux-workspace-view", base.id])
    const groupOf = async () =>
      (await run(["list-sessions", "-F", "#{session_group}"])).split("\n").filter(g => g === "base")
    expect(await groupOf()).toHaveLength(2)
    expect(await names()).toContain("base")
    expect((await names()).filter(n => n.startsWith("base"))).toEqual(["base"])
    await service.kill("base")
    expect(await groupOf()).toEqual([])
  })
})
