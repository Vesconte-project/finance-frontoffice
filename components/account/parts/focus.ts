'use client'

import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'

/** Where focus may land when a control disappears with its row. `data-account-focus` lets a design choose. */
const PLACES = '[data-account-focus], li, tr, dl, ul, ol, table, article, section, main'

/**
 * A press can remove the control that was pressed: the device signed out, the address removed.
 * Focus then falls to the page's start. `hold` when the press is made; if the control is gone when
 * it is answered, focus moves to `successor` (a selector: the control that does the same job from
 * then on) when one is there, else to the nearest list or section still there. `release` when nothing changed.
 */
export function useFocusAfterRemoval(control: RefObject<HTMLElement | null>, successor?: string): Readonly<{ hold(): void; release(): void }> {
  const places = useRef<HTMLElement[]>([])
  useEffect(() => () => {
    const around = places.current
    if (around.length === 0) return
    window.setTimeout(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      const there = around.filter((node) => node.isConnected)
      const next = successor ? there.map((node) => node.querySelector<HTMLElement>(successor)).find(Boolean) : null
      if (next) next.focus({ preventScroll: true })
      else if (there[0]) focusPlace(there[0])
    }, 0)
  }, [successor])
  const hold = useCallback(() => {
    const around: HTMLElement[] = []
    for (let node = control.current?.parentElement?.closest<HTMLElement>(PLACES); node; node = node.parentElement?.closest<HTMLElement>(PLACES)) around.push(node)
    places.current = around
  }, [control])
  const release = useCallback(() => { places.current = [] }, [])
  return useMemo(() => ({ hold, release }), [hold, release])
}

function focusPlace(place: HTMLElement): void {
  if (!place.hasAttribute('tabindex')) {
    place.setAttribute('tabindex', '-1')
    place.addEventListener('blur', () => place.removeAttribute('tabindex'), { once: true })
  }
  place.focus({ preventScroll: true })
}
