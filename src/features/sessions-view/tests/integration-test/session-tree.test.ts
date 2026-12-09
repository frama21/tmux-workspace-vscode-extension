import { afterAll, describe, expect, it } from "vitest"
import { createSessionsService, createTmuxRunner } from "@/features/sessions"
import { SessionTreeView } from "../../views"

// Own socket: integration files run in parallel with the sessions feature's tests.
const run = createTmuxRunner({ socketName: "tmux-integrated-test-view" })
const view = new SessionTreeView(createSessionsService(run))

afterAll(async () => {
  view.dispose()
  await run(["kill-server"]).catch(() => undefined)
})

describe("sessions tree on a real tmux server (isolated socket)", () => {
  it("is empty when no server is running", async () => {
    await view.refresh()
    expect(view.getChildren()).toEqual([])
  })
  it("shows a one-window session as one row, then groups its windows after a new window", async () => {
    await run(["new-session", "-d", "-s", "server", "-n", "bash"])
    await view.refresh()
    const [session] = view.getChildren()
    if (!session) throw new Error("no session node")
    const row = view.getTreeItem(session)
    expect(row.label).toBe("server")
    expect(row.description).toMatch(/^pid \d+ · /)
    expect(view.getChildren(session)).toEqual([])

    await createSessionsService(run).newWindow("server", session.target.sessionId)
    await view.refresh()
    const [group] = view.getChildren()
    if (!group) throw new Error("no session node")
    expect(view.getTreeItem(group).description).toMatch(/^pid \d+$/)
    const windows = view.getChildren(group)
    expect(windows).toHaveLength(2)
    expect(view.getTreeItem(windows[0] ?? group).label).toBe("bash")

    const service = createSessionsService(run)
    await service.renameSession("server", "apps", group.target.sessionId)
    await service.renameWindow("apps", windows[1]?.target.windowIndex ?? -1, "logs", group.target.sessionId)
    await view.refresh()
    const [renamed] = view.getChildren()
    if (!renamed) throw new Error("no session node")
    expect(view.getTreeItem(renamed).label).toBe("apps")
    expect(view.getChildren(renamed).map(w => view.getTreeItem(w).label)).toEqual(["bash", "logs"])
  })
})
