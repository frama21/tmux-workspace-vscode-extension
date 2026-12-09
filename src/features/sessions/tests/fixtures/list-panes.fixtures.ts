const S = "\u001f"
const row = (...f: (string | number)[]) => f.join(S)

// Fields: session, id, own clients, server pid, window index, window name, pane, pane pid, command, viewed session, window active
export const LIST_PANES_FIXTURE = [
  row("my sess", "$0", 0, 4242, 0, "vim", "%0", 100, "vim", "", 1),
  row("my sess", "$0", 0, 4242, 0, "vim", "%1", 101, "zsh", "", 1),
  row("my sess", "$0", 0, 4242, 1, "logs", "%2", 102, "tail", "", 0),
  row("dev", "$1", 1, 4242, 0, "sh", "%3", 103, "bash", "", 1),
  // An attached view session of $0 showing window 1, and a detached one showing window 0.
  row("my sess-1", "$2", 1, 4242, 0, "vim", "%0", 100, "vim", "$0", 0),
  row("my sess-1", "$2", 1, 4242, 1, "logs", "%2", 102, "tail", "$0", 1),
  row("my sess-2", "$3", 0, 4242, 0, "vim", "%0", 100, "vim", "$0", 1)
].join("\n")

/** One more attached view of $0 showing window 0: now every window of $0 is attached. */
export const ALL_VIEWED_FIXTURE = [
  LIST_PANES_FIXTURE,
  row("my sess-3", "$4", 1, 4242, 0, "vim", "%0", 100, "vim", "$0", 1)
].join("\n")

export const BAD_LINE_FIXTURE = row("a", "$0", 1, 1, 0, "w", "%0", 1)
export { row }
