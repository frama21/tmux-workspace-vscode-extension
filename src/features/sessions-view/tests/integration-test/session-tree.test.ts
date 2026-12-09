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
  it("shows session > window > pane with server and pane PIDs", async () => {
    await run(["new-session", "-d", "-s", "tree", "-n", "editor"])
    await view.refresh()
    const [session] = view.getChildren()
    if (!session) throw new Error("no session node")
    const sessionItem = view.getTreeItem(session)
    expect(sessionItem.label).toBe("tree")
    expect(sessionItem.description).toMatch(/^pid \d+/)
    const [window] = view.getChildren(session)
    if (!window) throw new Error("no window node")
    expect(view.getTreeItem(window).label).toMatch(/^\d+: editor$/)
    const [pane] = view.getChildren(window)
    if (!pane) throw new Error("no pane node")
    expect(view.getTreeItem(pane).description).toMatch(/^pid \d+ · /)
    expect(pane.target).toMatchObject({ session: "tree", windowIndex: expect.any(Number) })
  })
})
