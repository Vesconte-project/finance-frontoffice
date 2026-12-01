'use client'

import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'

/** Why a tab cannot open while a listing is suspended: every tab would show the same paused view. */
export const PAUSED_TAB_REASON = 'Paused for review'

/**
 * A company tab that cannot open while the listing is suspended (design-system.md,
 * "States": a control that cannot work yet stays visible, disabled, with its reason).
 * The reason reaches every reader: in the accessible description, and in a tip on
 * hover, keyboard focus or a tap, since touch has no hover. The header band clips
 * what overflows it, so the tip is drawn on the page, under the tab.
 */
export default function PausedResearchTab({ label, className, labelClassName, tipClassName }: {
  label: string
  className: string
  labelClassName: string
  tipClassName: string
}) {
  const reasonId = useId()
  const [tip, setTip] = useState<{ left: number; top: number } | null>(null)
  useEffect(() => {
    if (!tip) return
    const close = () => setTip(null)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    window.addEventListener('scroll', close, { passive: true, capture: true })
    window.addEventListener('resize', close)
    document.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('scroll', close, { capture: true })
      window.removeEventListener('resize', close)
      document.removeEventListener('keydown', escape)
    }
  }, [tip])
  const show = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect()
    setTip({ left: Math.min(Math.max(8, rect.left), window.innerWidth - 168), top: rect.bottom + 4 })
  }
  const hide = () => setTip(null)

  return (
    <>
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={reasonId}
        className={className}
        data-paused-tab=""
        onClick={(event) => show(event.currentTarget)}
        onFocus={(event) => show(event.currentTarget)}
        onMouseEnter={(event) => show(event.currentTarget)}
        onMouseLeave={hide}
        onBlur={hide}
      >
        <span className={labelClassName}>{label}</span>
      </button>
      <span id={reasonId} hidden>{PAUSED_TAB_REASON}</span>
      {tip ? createPortal(
        <span className={tipClassName} aria-hidden="true" data-paused-tip="" style={{ left: tip.left, top: tip.top }}>
          {PAUSED_TAB_REASON}
        </span>,
        document.body,
      ) : null}
    </>
  )
}
