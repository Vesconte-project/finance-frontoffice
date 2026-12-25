import type { InstrumentUnit } from '@/lib/instruments/view'

/** How the pages of government bonds write and colour what they measure. */
export const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
export const POINTS: InstrumentUnit = { kind: 'points' }
/** A yield; and what lies between two of them, or what time does to a bond. */
export const RATE = 'var(--accent)'
export const GAP = 'color-mix(in oklch, var(--accent) 55%, var(--up))'
