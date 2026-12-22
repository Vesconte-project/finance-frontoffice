import type { CSSProperties } from 'react'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentRange } from '@/lib/instruments/view'
import styles from './RangeMark.module.css'

/**
 * Where a value sits between its low and its high: a track, a mark and the two ends
 * written under it. `label` names the period ("10 years") for a reader who cannot see it.
 *
 * Usage: `<RangeMark label="5 years" range={range} />`
 */
export default function RangeMark({ label, range }: { label: string; range: InstrumentRange }) {
  const low = formatInstrumentValue(range.low, range.unit, true)
  const high = formatInstrumentValue(range.high, range.unit, true)
  const place = Math.round(Math.min(1, Math.max(0, range.position)) * 100)
  return (
    <span className={styles.range} role="img" aria-label={`${label}: ${place}% of the way from ${low} to ${high}`} data-range-mark="">
      <span className={styles.track} style={{ '--place': `${place}%` } as CSSProperties}><i className={styles.mark} /></span>
      <span className={styles.ends}><span>{low}</span><span>{high}</span></span>
    </span>
  )
}
