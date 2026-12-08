'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import styles from './HeadTip.module.css'

/**
 * A mark at the head of the Lab home with its facts one hover away: the tip opens on
 * hover, on keyboard focus and, for a mark that is not a link, on a tap (a second tap,
 * a press elsewhere or Escape closes it). The mark keeps its full accessible name, so
 * the tip adds nothing a screen reader has not been told.
 */
export default function HeadTip({ tip, pin = false, children }: { tip: ReactNode; pin?: boolean; children: ReactNode }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const id = useId()
  const open = hovered || focused || pinned

  // Keep the tip inside the screen: drawn only while open, then nudged in before paint.
  useLayoutEffect(() => {
    const el = tipRef.current
    if (!open || !el) return
    el.style.translate = ''
    const rect = el.getBoundingClientRect()
    const gutter = 8
    const width = document.documentElement.clientWidth
    const shift = rect.left < gutter ? gutter - rect.left : rect.right > width - gutter ? width - gutter - rect.right : 0
    el.style.translate = shift ? `${shift}px 0` : ''
  }, [open])

  useEffect(() => {
    if (!pinned) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      if (event.type === 'pointerdown' && rootRef.current?.contains(event.target as Node)) return
      setPinned(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [pinned])

  return (
    <span
      ref={rootRef}
      className={styles.root}
      data-head-tip={open ? 'open' : ''}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused((event.target as HTMLElement).matches(':focus-visible'))}
      onBlur={() => { setFocused(false); setPinned(false) }}
      onKeyDown={(event) => { if (event.key === 'Escape') { setFocused(false); setPinned(false) } }}
      onClick={pin ? () => setPinned((value) => !value) : undefined}
    >
      {children}
      {open ? <span ref={tipRef} id={id} role="tooltip" className={styles.tip}>{tip}</span> : null}
    </span>
  )
}
