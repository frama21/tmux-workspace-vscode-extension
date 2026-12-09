export const COMMAND_IDS = {
  create: "tmuxWorkspace.create",
  attach: "tmuxWorkspace.attach",
  newWindow: "tmuxWorkspace.newWindow",
  delete: "tmuxWorkspace.delete",
  killWindow: "tmuxWorkspace.killWindow",
  rename: "tmuxWorkspace.rename"
} as const

/** Terminal icon files, relative to the extension root. */
export const TERMINAL_ICON = {
  light: "resources/terminal-light.svg",
  dark: "resources/terminal-dark.svg"
} as const
