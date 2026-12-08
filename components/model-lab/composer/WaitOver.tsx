'use client'

import { useState } from 'react'
import { COMPOSER_WAIT_COPY } from '@/lib/state-copy'

/** Where the server's wait stands: none seen yet, counting down, or just ended. */
export type WaitPhase = 'idle' | 'waiting' | 'over'

/** The next phase for the seconds left: only a wait that was counted down can end. */
export function nextWaitPhase(phase: WaitPhase, left: number): WaitPhase {
  if (left > 0) return 'waiting'
  return phase === 'waiting' ? 'over' : phase
}

/** What the live region holds: nothing until a counted wait ends, then one sentence. */
export function waitOverText(phase: WaitPhase): string {
  return phase === 'over' ? COMPOSER_WAIT_COPY.over : ''
}

/**
 * Tells a screen reader that the wait before Try again has ended. The countdown on the
 * button is hidden from it, so without this the button turns on in silence. The region is
 * there from the start and stays empty while waiting; its text changes once when the wait
 * ends, which is what gets announced. Focus is never moved, and nothing is drawn.
 */
export default function WaitOver({ left }: { left: number }) {
  const [phase, setPhase] = useState<WaitPhase>('idle')
  const next = nextWaitPhase(phase, left)
  if (next !== phase) setPhase(next)
  return (
    <span role="status" aria-atomic="true" className="sr-only" data-wait-over="">
      {waitOverText(next)}
    </span>
  )
}
