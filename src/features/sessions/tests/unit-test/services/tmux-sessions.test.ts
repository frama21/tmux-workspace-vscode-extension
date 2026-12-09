import { describe, expect, it } from "vitest"
import { TmuxCommandError, TmuxNotFoundError } from "../../../api"
import { createSessionsService } from "../../../services"
import type { TmuxRunner } from "../../../types"

const recorder = (fail?: Error) => {
  const calls: (readonly string[])[] = []
  const run: TmuxRunner = async args => {
    calls.push(args)
    if (fail) throw fail
    return ""
  }
  return { calls, run }
}

describe("sessions service", () => {
  it("kill uses exact match", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).kill("dev")
    expect(calls).toEqual([["kill-session", "-t", "=dev"]])
  })
  it("kill uses the session id when known", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).kill("$0", "$7")
    expect(calls).toEqual([["kill-session", "-t", "$7"]])
  })
  it("select-window uses the session id when known", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).select({ session: "s", sessionId: "$2", windowIndex: 1 })
    expect(calls).toEqual([["select-window", "-t", "$2:1"]])
  })
  it.each(["error connecting to /tmp/x (No such file or directory)", "no server running on /tmp/x"])(
    "list treats %j as empty",
    async stderr => {
      const { run } = recorder(new TmuxCommandError(stderr))
      expect(await createSessionsService(run).list()).toEqual({ raw: "", sessions: [] })
    }
  )
  it("list propagates other command errors", async () => {
    const { run } = recorder(new TmuxCommandError("boom"))
    await expect(createSessionsService(run).list()).rejects.toBeInstanceOf(TmuxCommandError)
  })
  it("list propagates TmuxNotFoundError", async () => {
    const { run } = recorder(new TmuxNotFoundError("x"))
    await expect(createSessionsService(run).list()).rejects.toBeInstanceOf(TmuxNotFoundError)
  })
  it("create runs new-session", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).create("my sess")
    expect(calls).toEqual([["new-session", "-d", "-s", "my sess"]])
  })
  it("select window then pane", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).select({ session: "s", windowIndex: 1, paneId: "%3" })
    expect(calls).toEqual([
      ["select-window", "-t", "=s:1"],
      ["select-pane", "-t", "%3"]
    ])
  })
  it("select with only a session does nothing", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).select({ session: "s" })
    expect(calls).toEqual([])
  })
})
