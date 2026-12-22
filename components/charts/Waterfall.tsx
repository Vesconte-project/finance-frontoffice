import type { CSSProperties } from 'react'
import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { InstrumentUnit, SplitPart, SplitTotal } from '@/lib/instruments/charts'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { checkedParts, waterfallSpans } from '@/lib/instruments/parts'
import styles from './Waterfall.module.css'

/**
 * Many signed parts, one after the other, each starting where the last one ended, down to
 * the total. Rows, not columns, so that a company's whole name stands beside its bar.
 *
 * With `start` it runs from one level to another (an index, an inflation rate): the two ends
 * are then points on the scale, not bars, because the scale does not begin at zero.
 *
 * Phone: the name and the value share a line and the bar runs the full width under them, so
 * the steps keep the whole width to be compared on.
 *
 * Usage: `<Waterfall ariaLabel="What moved the fund" unit={{ kind: 'percent' }} parts={parts} total={{ name: 'Fund', value: 4.2 }} tone="price" />`
 */
export default function Waterfall({ parts, total, start, unit, stepUnit = unit, ariaLabel, tone = 'neutral' }: {
  parts: readonly SplitPart[]
  total: SplitTotal
  /** The level it starts from, for a move between two levels. */
  start?: SplitTotal
  unit: InstrumentUnit
  /** The unit of the steps when it is not the total's: points between two percentages. */
  stepUnit?: InstrumentUnit
  ariaLabel: string
  /** `price` colours steps up and down; `neutral` for rates, inflation and yields. */
  tone?: 'price' | 'neutral'
}) {
  if (parts.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />
  const steps = checkedParts(parts, total.value - (start?.value ?? 0), start ? unit.kind : stepUnit.kind)
  const { spans, low, high } = waterfallSpans(steps.map((step) => step.value), start?.value ?? null, total.value)
  const span = high - low || 1
  const at = (value: number) => `${((value - low) / span) * 100}%`
  const size = (value: number) => `${(Math.abs(value) / span) * 100}%`
  const end = (item: SplitTotal, key: string) => (
    <li key={key} className={styles.total}>
      <div className={styles.row}>
        <span className={styles.name}>{item.name}</span>
        <span className={styles.track} aria-hidden="true">
          {start
            ? <i className={styles.point} style={{ left: at(item.value) }} />
            : <i className={styles.sum} style={{ left: at(Math.min(0, item.value)), width: size(item.value) }} />}
        </span>
        <span className={styles.value}>{start ? formatInstrumentValue(item.value, unit) : formatSignedInstrumentValue(item.value, unit)}</span>
      </div>
    </li>
  )
  return (
    <ol className={styles.list} aria-label={ariaLabel} style={{ '--zero': at(0) } as CSSProperties} data-waterfall={tone} data-zero={start ? undefined : 'true'}>
      {start ? end(start, 'start') : null}
      {steps.map((step, index) => {
        const { from, to } = spans[index]
        const body = (
          <>
            <span className={styles.name}>{step.name}</span>
            <span className={styles.track} aria-hidden="true">
              <i className={styles.step} data-side={step.value < 0 ? 'down' : 'up'} style={{ left: at(Math.min(from, to)), width: size(step.value) }} />
              <i className={styles.join} style={{ left: at(to) }} />
            </span>
            <span className={styles.value}>{formatSignedInstrumentValue(step.value, stepUnit)}</span>
          </>
        )
        return (
          <li key={step.key} data-kind={step.kind}>
            {step.href && !step.kind ? <Link prefetch={false} href={step.href} className={styles.row}>{body}</Link> : <div className={styles.row}>{body}</div>}
          </li>
        )
      })}
      {end(total, 'total')}
    </ol>
  )
}
