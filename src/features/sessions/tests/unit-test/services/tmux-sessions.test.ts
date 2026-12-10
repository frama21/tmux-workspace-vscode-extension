import { describe, expect, it } from "vitest"
import { TmuxCommandError, TmuxNotFoundError } from "../../../api"
import { createSessionsService } from "../../../services"
import type { TmuxRunner } from "../../../types"

const recorder = (fail?: Error, out = "") => {
  const calls: (readonly string[])[] = []
  const run: TmuxRunner = async args => {
    calls.push(args)
    if (fail) throw fail
    return out
  }
  return { calls, run }
}
const killCalls = (calls: (readonly string[])[]) => calls.filter(c => c[0] === "kill-session")
const S = "\u001f"

describe("sessions service", () => {
  it("create starts the session in the given folder", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).create("app", "/work/app")
    await createSessionsService(run).create("tmp")
    expect(calls).toEqual([
      ["new-session", "-d", "-s", "app", "-c", "/work/app"],
      ["new-session", "-d", "-s", "tmp"]
    ])
  })
  it("capture prints the window's active pane", async () => {
    const { calls, run } = recorder(undefined, "screen")
    expect(await createSessionsService(run).capture("dev", 2, "$4")).toBe("screen")
    await createSessionsService(run).capture("dev", 0)
    expect(calls).toEqual([
      ["capture-pane", "-p", "-t", "$4:2"],
      ["capture-pane", "-p", "-t", "=dev:0"]
    ])
  })
  it("kill uses exact match", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).kill("dev")
    expect(killCalls(calls)).toEqual([["kill-session", "-t", "=dev"]])
  })
  it("kill uses the session id when known", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).kill("$0", "$7")
    expect(killCalls(calls)).toEqual([["kill-session", "-t", "$7"]])
  })
  it("kill also kills the view sessions of that session, found by name", async () => {
    const out = [`$0${S}dev${S}`, `$1${S}dev-1${S}$0`, `$2${S}other${S}`, `$3${S}other-1${S}$2`].join("\n")
    const { calls, run } = recorder(undefined, out)
    await createSessionsService(run).kill("dev")
    expect(killCalls(calls)).toEqual([
      ["kill-session", "-t", "$1"],
      ["kill-session", "-t", "=dev"]
    ])
  })
  it.each(["error connecting to /tmp/x (No such file or directory)", "no server running on /tmp/x"])(
    "list treats %j as empty",
    async stderr => {
      const { run } = recorder(new TmuxCommandError(stderr))
      expect(await createSessionsService(run).list()).toEqual({ sessions: [] })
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
  it("newWindow appends a window without switching to it", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).newWindow("dev")
    await createSessionsService(run).newWindow("dev", "$4")
    expect(calls).toEqual([
      ["new-window", "-d", "-t", "=dev:"],
      ["new-window", "-d", "-t", "$4:"]
    ])
  })
  it("killWindow targets the window of the session", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).killWindow("dev", 2)
    await createSessionsService(run).killWindow("dev", 2, "$4")
    expect(calls).toEqual([
      ["kill-window", "-t", "=dev:2"],
      ["kill-window", "-t", "$4:2"]
    ])
  })
  it("rename targets the session or its window", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).renameSession("dev", "api")
    await createSessionsService(run).renameSession("dev", "api", "$4")
    await createSessionsService(run).renameWindow("dev", 1, "logs", "$4")
    expect(calls).toEqual([
      ["rename-session", "-t", "=dev", "api"],
      ["rename-session", "-t", "$4", "api"],
      ["rename-window", "-t", "$4:1", "logs"]
    ])
  })
  it("create runs new-session", async () => {
    const { calls, run } = recorder()
    await createSessionsService(run).create("my sess")
    expect(calls).toEqual([["new-session", "-d", "-s", "my sess"]])
  })
})
