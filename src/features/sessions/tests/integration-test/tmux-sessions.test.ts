import { afterAll, describe, expect, it } from "vitest"
import { TmuxCommandError, createTmuxRunner } from "../../api"
import { createSessionsService } from "../../services"

const run = createTmuxRunner({ socketName: "tmux-integrated-test" })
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
  it("lists a grouped session with the same pane under both sessions", async () => {
    await run(["new-session", "-d", "-s", "ga"])
    await run(["new-session", "-d", "-t", "ga", "-s", "gb"])
    const { sessions } = await service.list()
    const panes = (n: string) => sessions.find(s => s.name === n)?.windows.flatMap(w => w.panes.map(p => p.id))
    expect(panes("ga")).toEqual(panes("gb"))
    await service.kill("ga")
    await service.kill("gb")
  })
})
