import type { MouseEvent } from 'react'
import type { FigureKey } from '@/lib/companies/contract'
import { COMPANY } from './glide'
import type { Signal } from './signal'

/** How far the pointer moves before it means the place it is over. */
const REST_PX = 6
/** On touch nothing moves between two presses, so the wait is a time. */
const TOUCH_WAIT_MS = 500
/** A second press on the same place this soon is the first one pressed twice. */
const TWICE_MS = 600

const hovers = () => window.matchMedia('(hover: hover)').matches

/**
 * After a choice the page has changed under the pointer and nobody asked for what stands there
 * now: no row lights up and a second press in the same place opens nothing, until the pointer
 * moves. The keyboard is never held.
 */
export function createHeldPress(pointed: Signal<number | null>, explained: Signal<FigureKey | null>) {
  let stage: HTMLElement | null = null
  let last = { x: 0, y: 0, byPointer: false }
  let held: { x: number; y: number; at: number } | null = null
  let wait = 0

  const release = () => {
    held = null
    window.clearTimeout(wait)
    stage?.removeAttribute('data-held')
  }
  const isNear = (event: { clientX: number; clientY: number }) =>
    held !== null && Math.hypot(event.clientX - held.x, event.clientY - held.y) <= REST_PX

  const onPointer = (event: PointerEvent) => {
    if (!held || isNear(event)) return
    release()
    const row = event.pointerType !== 'touch' && event.target instanceof Element ? event.target.closest(`[${COMPANY}]`) : null
    if (row) pointed.set(Number(row.getAttribute('data-place')))
  }
  const onOther = () => {
    if (held) release()
  }

  return {
    isHeld: () => held !== null,
    /** The last press came from a mouse, not from a finger or the keyboard. */
    byMouse: () => last.byPointer && hovers(),
    byKeyboard: () => !last.byPointer,
    /** Called with every click before the page answers it; false when it is not to be answered. */
    admits(event: MouseEvent): boolean {
      // A click from the keyboard has no count.
      const byPointer = event.detail > 0
      const target = event.target as Element
      if (byPointer && held && isNear(event)) {
        const soon = performance.now() - held.at < TWICE_MS
        if (target.closest(`[${COMPANY}]`) || (soon && target.closest('[data-once]'))) return false
      }
      last = { x: event.clientX, y: event.clientY, byPointer }
      return true
    },
    /** What the last press changed is under the pointer now. */
    hold() {
      if (!last.byPointer) return
      held = { x: last.x, y: last.y, at: performance.now() }
      stage?.setAttribute('data-held', '')
      pointed.set(null)
      explained.set(null)
      window.clearTimeout(wait)
      if (!hovers()) wait = window.setTimeout(release, TOUCH_WAIT_MS)
    },
    listen(on: HTMLElement): () => void {
      stage = on
      window.addEventListener('pointermove', onPointer, true)
      window.addEventListener('pointerdown', onPointer, true)
      window.addEventListener('wheel', onOther, { passive: true })
      window.addEventListener('keydown', onOther, true)
      return () => {
        release()
        window.removeEventListener('pointermove', onPointer, true)
        window.removeEventListener('pointerdown', onPointer, true)
        window.removeEventListener('wheel', onOther)
        window.removeEventListener('keydown', onOther, true)
      }
    },
  }
}
