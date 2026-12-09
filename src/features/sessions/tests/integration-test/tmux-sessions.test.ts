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
})
