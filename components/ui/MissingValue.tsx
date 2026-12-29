'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { extraDetail, missingName, type MissingReason } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import styles from './MissingValue.module.css'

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
  /** `label` only: its detail opens as the mark's does. Never inside a link or a hover card, where a label is not a button. */
  tip?: boolean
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
export default function MissingValue({ reason, subject, detail, variant = 'mark', tip = false, className }: MissingValueProps) {
  // A detail that only repeats the reason is said once (the placebo row read "Not built yet. Not built yet.").
  const name = missingName(subject, reason, detail)
  const more = extraDetail(reason, detail)
  if (variant === 'label' && !(tip && more)) {
    return (
      <span className={cn(styles.root, className)} data-missing-value="" data-reason={reason}>
        <span className={cn(styles.mark, styles.labelled)}>
          {subject ? <span className="sr-only">{subject}: </span> : null}
          {reason}
          {more ? <span className="sr-only">. {more}</span> : null}
        </span>
      </span>
    )
  }
  return <MissingMark name={name} reason={reason} detail={more} labelled={variant === 'label'} className={className} />
}

function MissingMark({ name, reason, detail, labelled, className }: { name: string; reason: string; detail?: string | null; labelled: boolean; className?: string }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const tipId = useId()
  const open = hovered || focused || pinned

  // The tip is in the top layer, over the page, so a table that scrolls sideways never cuts it. It sits
  // above the mark, or under it where the screen has no room above, and never past the screen's sides.
  useLayoutEffect(() => {
    const root = rootRef.current
    const tip = tipRef.current
    if (!open || !root || !tip) return
    if (typeof tip.showPopover === 'function' && !tip.matches(':popover-open')) tip.showPopover()
    const place = () => {
      const gap = 8
      const mark = root.getBoundingClientRect()
      const { width, height } = tip.getBoundingClientRect()
      const above = mark.top - gap - height
      // A dialog has the whole window; the page may have less.
      const room = (root.closest('dialog') ? document.documentElement : document.body).clientWidth
      const left = Math.min(mark.left + (mark.width - width) / 2, room - gap - width)
      tip.style.left = `${Math.max(gap, left)}px`
      tip.style.top = `${above < gap ? mark.bottom + gap : above}px`
    }
    place()
    // The mark can move under an open tip: the page, or the table it stands in, scrolls.
    window.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [open])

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
        className={cn(styles.trigger, labelled && styles.labelTrigger)}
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
          // Inside a row that is a link the press is the mark's own: it never opens the page.
          event.preventDefault()
          event.stopPropagation()
          setPinned((value) => !value)
        }}
      >
        <span className={cn(styles.mark, labelled && styles.labelled)} aria-hidden="true">{labelled ? reason : null}</span>
      </button>
      {open ? (
        <span
          ref={tipRef}
          id={tipId}
          role="tooltip"
          popover="manual"
          className={styles.tip}
          data-missing-tip=""
        >
          <span className={styles.tipReason}>{reason}</span>
          {detail ? <span className={styles.tipDetail}>{detail}</span> : null}
        </span>
      ) : null}
    </span>
  )
}
