import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Inline editors and the create-folder form push a synthetic history entry so
 * the Back button closes them instead of leaving the folder. `history.state` is
 * untyped, so read the flag through here rather than touching `any` at 3 sites.
 */
export function hasOpenModalHistoryEntry() {
  if (typeof window === "undefined") return false
  const state = window.history.state as { modalOpen?: boolean } | null
  return state?.modalOpen === true
}

/** Pops the synthetic entry pushed for an open inline editor, if there is one. */
export function popModalHistoryEntry() {
  if (hasOpenModalHistoryEntry()) {
    window.history.back()
  }
}
