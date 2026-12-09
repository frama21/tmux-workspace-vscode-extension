const S = "\u001f"
const row = (...f: (string | number)[]) => f.join(S)

export const LIST_PANES_FIXTURE = [
  row("my sess", "$0", 1, 4242, 0, "vim", "%0", 100, "vim"),
  row("my sess", "$0", 1, 4242, 0, "vim", "%1", 101, "zsh"),
  row("my sess", "$0", 1, 4242, 1, "logs", "%2", 102, "tail"),
  row("dev", "$1", 0, 4242, 0, "sh", "%3", 103, "bash")
].join("\n")

export const BAD_LINE_FIXTURE = row("a", "$0", 1, 1, 0, "w", "%0", 1)
export { row }
