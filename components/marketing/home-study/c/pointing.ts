import type { PointerEvent } from 'react'

/**
 * Whether the reader moved the mouse. A page scrolled under a resting mouse sends the same events
 * with no distance in them, and must not change a drawing by itself.
 */
export const pointing = (event: PointerEvent): boolean => event.pointerType === 'mouse' && (event.movementX !== 0 || event.movementY !== 0)
