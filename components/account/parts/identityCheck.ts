'use client'

import { useEffect, useState } from 'react'

/*
 * Some changes make Clerk ask the reader to prove who they are, in a window of its own that it
 * adds to the page. Our dialogs are modal, so everything outside them is inert: the check would
 * open behind the dialog, unreachable. While an action is pending the dialog watches for that
 * window and steps aside until the action is answered; what was typed stays in the form.
 *
 * `cl-modalBackdrop` is Clerk's public styling name for it (`modalBackdrop` in
 * `lib/clerk-appearance.ts`).
 */
const CHECK = '.cl-modalBackdrop'
const CONTROL = 'input:not([type="hidden"]), button:not([disabled])'

/** True from the moment an identity check opens during `attempt` until that attempt is answered. */
export function useStepAside(attempt: number | null): boolean {
  const [seen, setSeen] = useState<number | null>(null)
  const aside = attempt !== null && seen === attempt

  useEffect(() => {
    if (attempt === null) return
    const look = () => {
      if (document.querySelector(CHECK)) setSeen(attempt)
    }
    const observer = new MutationObserver(look)
    observer.observe(document.body, { childList: true, subtree: true })
    const first = window.setTimeout(look, 0)
    return () => {
      observer.disconnect()
      window.clearTimeout(first)
    }
  }, [attempt])

  // The check asked for focus while it was still inert, so it is given again once it can take it.
  useEffect(() => {
    if (!aside) return
    const enter = () => {
      const check = document.querySelector(CHECK)
      if (!check || check.contains(document.activeElement)) return
      check.querySelector<HTMLElement>(CONTROL)?.focus()
    }
    const observer = new MutationObserver(enter)
    observer.observe(document.body, { childList: true, subtree: true })
    const first = window.setTimeout(enter, 0)
    return () => {
      observer.disconnect()
      window.clearTimeout(first)
    }
  }, [aside])

  return aside
}
