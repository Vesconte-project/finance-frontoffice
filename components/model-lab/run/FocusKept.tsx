'use client'

import { useLayoutEffect, type ReactNode, type RefObject } from 'react'

/** Around a button that goes when the hold-out moves on: focus it held then moves to the sentence that says where it stands (`saidId`). */
export default function FocusKept({ buttonRef, saidId, children }: { buttonRef: RefObject<HTMLButtonElement | null>; saidId: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const button = buttonRef.current
    return () => {
      if (button && document.activeElement === button) document.getElementById(saidId)?.focus()
    }
  }, [buttonRef, saidId])
  return children
}
