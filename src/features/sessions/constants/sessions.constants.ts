export const COMMAND_IDS = {
  create: "tmuxWorkspace.create",
  attach: "tmuxWorkspace.attach",
  newWindow: "tmuxWorkspace.newWindow",
  delete: "tmuxWorkspace.delete",
  killWindow: "tmuxWorkspace.killWindow",
  rename: "tmuxWorkspace.rename",
  openWorkspace: "tmuxWorkspace.openWorkspace"
} as const

/** Product icon (`contributes.icons`, `resources/logo.woff`) shown on tmux terminals. */
export const TERMINAL_ICON_ID = "tmux-workspace-logo"
