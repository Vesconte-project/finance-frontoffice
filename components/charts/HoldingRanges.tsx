import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import type { HoldingRange, HoldingResult } from '@/lib/instruments/charts-time'
import { domainOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './HoldingRanges.module.css'

const PERCENT = { kind: 'percent' } as const
const signed = (value: number) => formatSignedInstrumentValue(value, PERCENT)
const span = (result: HoldingResult) => `${formatInstrumentDate(result.from)} to ${formatInstrumentDate(result.to)}`

/**
 * What waiting has meant: for each length held, the worst, middle and best yearly return of
 * every period in the history, and the share of those periods that ended below zero.
 *
 * All rows share one scale, with zero through them. Every value stands at its mark with its
 * dates, so there is nothing to hover. Narrow (its panel under 40rem): the bar takes the
 * full width and the three results stand under it in three columns.
 *
 * Usage: `<HoldingRanges ariaLabel="Yearly return by years held" rows={ranges} />`
 */
export default function HoldingRanges({ rows, ariaLabel }: {
  /** Shortest first. */
  rows: readonly HoldingRange[]
  ariaLabel: string
}) {
  const drawn = rows.filter((row) => !row.tooFew)
  const [from, to] = domainOf([0, ...drawn.flatMap((row) => [row.worst?.value ?? 0, row.best?.value ?? 0])], 0)
  const at = scaleOf(from, to, 0, 100)
  const zero = at(0)
  return (
    <div className={styles.root}>
      <div className={styles.head} aria-hidden="true">
        <span>Held for</span>
        <span className={styles.headMarks}><i data-key="range" />Worst to best<i data-key="middle" />Middle</span>
        <span className={styles.headShare}>Below zero</span>
      </div>
      <ol className={styles.list} aria-label={ariaLabel}>
        {rows.map((row) => {
          const { worst, middle, best } = row
          if (row.tooFew || !worst || !best || middle === null) {
            return (
              <li key={row.key} className={styles.row}>
                <span className={styles.label}>{row.label}</span>
                <span className={styles.none}><MissingValue variant="label" reason={row.tooFew ?? 'Not known'} /></span>
              </li>
            )
          }
          const left = at(worst.value), right = at(best.value)
          return (
            <li key={row.key} className={styles.row} style={{ '--left': `${left}%`, '--right': `${right}%`, '--middle': `${at(middle)}%`, '--zero': `${zero}%` } as CSSProperties}>
              <span className={styles.label}>{row.label}<small>{row.periods.toLocaleString('en-US')} periods</small></span>
              <span className={styles.plot}>
                <span className={styles.track} aria-hidden="true">
                  <i className={styles.zero} />
                  {worst.value < 0 ? <i className={styles.below} style={{ '--end': `${Math.min(zero, right)}%` } as CSSProperties} /> : null}
                  {best.value > 0 ? <i className={styles.above} style={{ '--start': `${Math.max(zero, left)}%` } as CSSProperties} /> : null}
                  <i className={styles.middleMark} />
                </span>
                <span className={styles.worst}><span className={styles.name}>Worst </span><strong>{signed(worst.value)}</strong><small>{span(worst)}</small></span>
                <span className={styles.middle}><span className={styles.name}>Middle </span><strong>{signed(middle)}</strong></span>
                <span className={styles.best}><span className={styles.name}>Best </span><strong>{signed(best.value)}</strong><small>{span(best)}</small></span>
              </span>
              <span className={styles.share}>
                {row.belowZero === null ? <MissingValue reason="Not known" subject="Below zero" /> : (
                  <>
                    <strong>{formatInstrumentValue(row.belowZero, PERCENT)}</strong>
                    <span className={styles.shareName}> of periods below zero</span>
                    <span className={styles.shareTrack} aria-hidden="true"><i style={{ width: `${row.belowZero}%` }} /></span>
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
