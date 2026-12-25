import type { DensityRow } from '@/lib/instruments/charts-market'
import { niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './DensityStrips.module.css'

const HIGH = 40

/** The outline of one row in a box 1000 wide: the shape is stretched to its strip. */
function hill(row: DensityRow, x: (value: number) => number): string {
  const step = (row.high - row.low) / Math.max(1, row.density.length - 1)
  const points = row.density.map((often, index) => `${x(row.low + step * index).toFixed(1)} ${(HIGH - often * (HIGH - 3)).toFixed(1)}`)
  return `M${x(row.low).toFixed(1)} ${HIGH}L${points.join('L')}L${x(row.high).toFixed(1)} ${HIGH}Z`
}

/**
 * How usual the latest value is: for each window, how often every level was seen, all on one
 * scale, with one line down through today's value. The share of days below it is written, or the level seen most often.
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
  const low = Math.min(value, ...rows.map((row) => row.low)), high = Math.max(value, ...rows.map((row) => row.high))
  const x = scaleOf(low, high, 0, 1000)
  const at = (number: number) => `${(x(number) / 10).toFixed(2)}%`
  return (
    <div className={styles.root}>
      <p className={styles.today}><i aria-hidden="true" />{valueLabel} <strong>{formatInstrumentValue(value, unit)}</strong></p>
      <ul className={styles.rows} aria-label={ariaLabel}>
        {rows.map((row) => (
          <li key={row.key} className={styles.row}>
            <span className={styles.name}>{row.label}</span>
            <span className={styles.strip} aria-hidden="true">
              <svg viewBox={`0 0 1000 ${HIGH}`} preserveAspectRatio="none"><path d={hill(row, x)} /></svg>
              <i style={{ left: at(value) }} />
            </span>
            <span className={styles.share}>{row.below === undefined ? <><strong>{row.common}</strong>{' most\u00a0common'}</> : <><strong>{row.below}%</strong> of days lower</>}</span>
          </li>
        ))}
        <li className={styles.row} aria-hidden="true">
          <span />
          <span className={styles.axis}>{niceTicks(low, high, 4).map((tick) => <span key={tick} style={{ left: at(tick) }}>{formatAxisValue(tick, unit)}</span>)}</span>
          <span />
        </li>
      </ul>
    </div>
  )
}
