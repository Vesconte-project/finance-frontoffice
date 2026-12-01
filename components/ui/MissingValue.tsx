'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { cn } from '@/lib/utils'
import styles from './MissingValue.module.css'

/** Reasons a value can be missing, in the reader's words. One term per reason across the site. */
export const MISSING_REASON = {
  notScored: 'Not scored',
  notReported: 'Not reported',
  notPublished: 'Not published',
  noData: 'No figure',
  notCalculated: 'Not calculated',
  noDate: 'No date',
} as const

export type MissingReason = (typeof MISSING_REASON)[keyof typeof MISSING_REASON] | (string & {})

type MissingValueProps = {
  /** Why the value is missing, 1–3 words ("Not scored", "Not reported"). */
  reason: MissingReason
  /** What is missing ("QAS", "Revenue"); it starts the accessible name. */
  subject?: string
  /** A longer reason from the source, shown in the tip only. */
  detail?: string | null
  /**
   * `mark` (default): the dashed mark alone where a short value would sit; its reason
   * opens on hover, keyboard focus or a tap. `label`: the dashed mark carries its reason
   * as visible text, where the space allows it.
   */
  variant?: 'mark' | 'label'
  className?: string
}

/**
 * One missing value, in that value's place (founder decision FV-19, 2026-12-01).
 *
 * A dashed empty mark in the same dashed language as "Being built", never "—", a blank
 * or 0, always with its reason: visible beside the mark (`label`), or in a tip that opens
 * on hover, focus and tap (`mark`), and in the accessible name either way. It keeps the
 * width of a short value so the layout does not move. It is not `BeingBuilt`, which marks
 * a feature that has not arrived; this marks one value a company or a source does not have.
 */
export default function MissingValue({ reason, subject, detail, variant = 'mark', className }: MissingValueProps) {
  const name = [subject, reason].filter(Boolean).join(': ') + (detail && detail !== reason ? `. ${detail}` : '')
  if (variant === 'label') {
    return (
      <span className={cn(styles.root, className)} data-missing-value="" data-reason={reason}>
        <span className={cn(styles.mark, styles.labelled)}>
          {subject ? <span className="sr-only">{subject}: </span> : null}
          {reason}
          {detail && detail !== reason ? <span className="sr-only">. {detail}</span> : null}
        </span>
      </span>
    )
  }
  return <MissingMark name={name} reason={reason} detail={detail} className={className} />
}

function MissingMark({ name, reason, detail, className }: { name: string; reason: string; detail?: string | null; className?: string }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [shift, setShift] = useState(0)
  const rootRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const tipId = useId()
  const open = hovered || focused || pinned

  // Keep the tip inside the screen: it is drawn only while open, then nudged in.
  useLayoutEffect(() => {
    if (!open) return
    const tip = tipRef.current
    if (!tip) return
    const rect = tip.getBoundingClientRect()
    const gutter = 8
    const width = document.documentElement.clientWidth
    const next = rect.left - shift < gutter ? gutter - (rect.left - shift) : rect.right - shift > width - gutter ? width - gutter - (rect.right - shift) : 0
    if (next !== shift) setShift(next)
  }, [open, shift])

  // A tap pins the tip; a press anywhere else or Escape closes it.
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

  const onEnter = useCallback((event: PointerEvent) => {
    if (event.pointerType === 'mouse') setHovered(true)
  }, [])

  return (
    <span ref={rootRef} className={cn(styles.root, className)} data-missing-value="" data-reason={reason} data-open={open ? 'true' : undefined}>
      <button
        type="button"
        className={styles.trigger}
        aria-label={name}
        aria-describedby={open ? tipId : undefined}
        onPointerEnter={onEnter}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => {
          setFocused(false)
          setPinned(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setFocused(false)
            setPinned(false)
          }
        }}
        onClick={(event) => {
          event.stopPropagation()
          setPinned((value) => !value)
        }}
      >
        <span className={styles.mark} aria-hidden="true" />
      </button>
      {open ? (
        <span
          ref={tipRef}
          id={tipId}
          role="tooltip"
          className={styles.tip}
          style={shift ? { translate: `${shift}px 0` } : undefined}
          data-missing-tip=""
        >
          <span className={styles.tipReason}>{reason}</span>
          {detail && detail !== reason ? <span className={styles.tipDetail}>{detail}</span> : null}
        </span>
      ) : null}
    </span>
  )
}
