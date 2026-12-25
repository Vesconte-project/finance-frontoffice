import type { DensityRow } from '@/lib/instruments/charts-market'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './DensityStrips.module.css'

const HIGH = 40

/** The outline of one row in a box 1000 wide, stretched to its strip: through the middle of each step, and level to the two ends. */
function hill({ density }: DensityRow): string {
  const up = (often: number) => (HIGH - often * (HIGH - 3)).toFixed(1), step = 1000 / density.length
  const middles = density.map((often, index) => `${(step * (index + 0.5)).toFixed(1)} ${up(often)}`)
  return `M0 ${HIGH}V${up(density[0])}L${middles.join('L')}L1000 ${up(density[density.length - 1])}V${HIGH}Z`
}

/**
 * How usual the latest value is: for each window, how often every level was seen, with a line at
 * today's value. Each window has its own scale, from its lowest step to its highest, because one that
 * saw a new money or a crisis would leave the others a sliver on a scale they share. The two ends are
 * written under it. The share of days below today's value is written too, or the level seen most often.
 *
 * `RangeMark` says where a value sits between two ends; this says how many days were there.
 * Every figure is written, so there is nothing to hover.
 *
 * Usage: `<DensityStrips ariaLabel="Days at each rate" unit={{ kind: 'rate' }} value={1.043} valueLabel="Dec 18, 2026" rows={rows} />`
 */
export default function DensityStrips({ rows, value, valueLabel, unit, ariaLabel }: {
  /** Shortest window first. */
  rows: readonly DensityRow[]
  value: number
  /** Whose value the line is: its date. */
  valueLabel: string
  unit: InstrumentUnit
  ariaLabel: string
}) {
  return (
    <div className={styles.root}>
      <p className={styles.today}><i aria-hidden="true" />{valueLabel} <strong>{formatInstrumentValue(value, unit)}</strong></p>
      <ul className={styles.rows} aria-label={ariaLabel}>
        {rows.map((row) => (
          <li key={row.key} className={styles.row}>
            <span className={styles.name}>{row.label}</span>
            <span className={styles.strip} aria-hidden="true">
              <svg viewBox={`0 0 1000 ${HIGH}`} preserveAspectRatio="none"><path d={hill(row)} /></svg>
              <i style={{ left: `${(((value - row.low) / (row.high - row.low)) * 100).toFixed(2)}%` }} />
            </span>
            <span className={styles.share}>{row.below === undefined ? <><strong>{row.common}</strong>{' most\u00a0common'}</> : <><strong>{row.below}%</strong> of days lower</>}</span>
            <span className={styles.ends} aria-hidden="true"><span>{row.ends[0]}</span><span>{row.ends[1]}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
