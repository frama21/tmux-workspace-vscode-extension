import type { TmuxPane, TmuxSession, TmuxTarget, TmuxWindow } from "@/features/sessions"

export type SessionTreeNode =
  | { readonly kind: "session"; readonly session: TmuxSession; readonly target: TmuxTarget }
  | { readonly kind: "window"; readonly window: TmuxWindow; readonly target: TmuxTarget }
  | { readonly kind: "pane"; readonly pane: TmuxPane; readonly target: TmuxTarget }
