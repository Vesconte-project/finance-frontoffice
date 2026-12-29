import type { CSSProperties } from 'react'
import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { DotItem, DotMeasure } from '@/lib/instruments/charts-funds'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './MeasureDots.module.css'

/**
 * A few of one kind side by side, one line each and one scale for each measure: where a dot
 * stands says cheap or dear, small or large, without a rank. The page's own has the first
 * line, filled; a hairline carries its place down through the others.
 *
 * Narrow: each one's name above its measures.
 *
 * Usage: `<MeasureDots ariaLabel="Cost and size" measures={measures} own={fund} others={shown} />`
 */
export default function MeasureDots({ measures, own, others, ariaLabel }: {
  /** One to four. */
  measures: readonly DotMeasure[]
  own: DotItem
  others: readonly DotItem[]
  ariaLabel: string
}) {
  const place = (value: number, { from, to }: DotMeasure) => `${Math.max(0, Math.min(1, (value - from) / (to - from))) * 100}%`
  return (
    <div className={styles.root}>
      <table className={styles.table} style={{ '--measures': measures.length } as CSSProperties}>
        <caption className="sr-only">{ariaLabel}</caption>
        <thead>
          <tr><th scope="col"><span className="sr-only">Name</span></th>{measures.map((measure) => <th key={measure.key} scope="col">{measure.label}</th>)}</tr>
        </thead>
        <tbody>
          {[own, ...others].map((item) => (
            <tr key={item.key} data-own={item.key === own.key ? 'true' : undefined}>
              <th scope="row"><span>{item.href && item.key !== own.key ? <Link prefetch={false} href={item.href}>{item.name}</Link> : item.name}{item.code && item.code !== item.name ? <> <small>{item.code}</small></> : null}</span></th>
              {measures.map((measure, index) => {
                const value = item.values[index], reference = own.values[index]
                return (
                  <td key={measure.key} data-label={measure.label}>
                    <span className={styles.scale} aria-hidden="true">
                      {reference !== null ? <i className={styles.guide} style={{ left: place(reference, measure) }} /> : null}
                      {value !== null ? <i className={styles.dot} style={{ left: place(value, measure) }} /> : null}
                    </span>
                    <span className={styles.value}>{value === null ? <MissingValue reason={item.missing ?? measure.missing ?? 'Not known'} subject={item.name} /> : measure.signed ? formatSignedInstrumentValue(value, measure.unit) : formatInstrumentValue(value, measure.unit)}</span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
