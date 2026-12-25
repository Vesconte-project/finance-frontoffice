'use client'

import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { headerMenuOpen, onHeaderMenuChange } from '@/components/header-menu/menu-open-signal'
import { ROOM_FROM } from '@/components/page-room/room-from'

/** Under this height, in pixels, the panel has room for little but its field and its list. */
const LOW = 420
/** Let go past this part of its height, or this fast (pixels a millisecond), the sheet closes. */
const FAR = 0.25
const FAST = 0.5

/** A phone's keyboard covers the foot of the page: the panel stands on it, with less around it when little is left. */
export function useKeyboardFit(root: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!open || !viewport) return
    const element = root.current
    const fit = () => {
      const seen = viewport.height * viewport.scale
      element?.style.setProperty('--covered', `${Math.max(0, Math.round(window.innerHeight - seen - viewport.offsetTop))}px`)
      element?.toggleAttribute('data-low', seen < LOW)
    }
    fit()
    viewport.addEventListener('resize', fit)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      viewport.removeEventListener('scroll', fit)
      element?.style.removeProperty('--covered')
      element?.removeAttribute('data-low')
    }
  }, [root, open])
}

/** While the sheet has the page to itself, nothing of the page takes the focus or is read. */
export function useModal(root: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    if (!on) return
    const quiet: Element[] = []
    for (let node: Element | null = root.current; node && node !== document.body; node = node.parentElement) {
      for (const other of node.parentElement?.children ?? []) {
        if (other !== node && !other.hasAttribute('inert') && !other.matches('script, style, link')) quiet.push(other)
      }
    }
    const set = (still: boolean) => quiet.forEach((other) => other.toggleAttribute('inert', still))
    set(!headerMenuOpen())
    // A search or a menu opened from the keyboard has the page, and the sheet steps aside.
    const forget = onHeaderMenuChange((open) => set(!open))
    return () => {
      forget()
      set(false)
    }
  }, [root, on])
}

/** The sheet follows the finger down from its handle and head: let go far or fast enough it closes, and early it goes back. */
export function useSheetDrag(sheet: RefObject<HTMLElement | null>, onClose: () => void) {
  const drag = useRef<{ id: number; start: number; last: number; at: number; speed: number } | null>(null)

  const end = (event: PointerEvent, cancelled: boolean) => {
    const { current } = drag
    const element = sheet.current
    if (!current || !element || event.pointerId !== current.id) return
    drag.current = null
    // A finger that rested before it let go was not throwing the sheet.
    const speed = event.timeStamp - current.at > 100 ? 0 : current.speed
    const down = current.last - current.start
    const closes = !cancelled && down > 0 && (down > element.offsetHeight * FAR || speed > FAST)
    element.removeAttribute('data-dragged')
    element.style.removeProperty('--dragged')
    if (closes) onClose()
  }

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (drag.current || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('button') || window.matchMedia(ROOM_FROM).matches) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, start: event.clientY, last: event.clientY, at: event.timeStamp, speed: 0 }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const { current } = drag
      if (!current || event.pointerId !== current.id) return
      const speed = (event.clientY - current.last) / Math.max(1, event.timeStamp - current.at)
      Object.assign(current, { last: event.clientY, at: event.timeStamp, speed })
      sheet.current?.setAttribute('data-dragged', '')
      sheet.current?.style.setProperty('--dragged', `${Math.max(0, event.clientY - current.start)}px`)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => end(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event, true),
  }
}
