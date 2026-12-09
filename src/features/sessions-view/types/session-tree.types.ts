import type { TmuxSession, TmuxTarget, TmuxWindow } from "@/features/sessions"

export type SessionTreeNode =
  | { readonly kind: "session"; readonly session: TmuxSession; readonly target: TmuxTarget }
  | {
      readonly kind: "window"
      readonly window: TmuxWindow
      readonly session: TmuxSession
      readonly target: TmuxTarget
    }
