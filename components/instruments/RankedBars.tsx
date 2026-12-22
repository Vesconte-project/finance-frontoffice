import type { CSSProperties } from 'react'
import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit, RankedRow } from '@/lib/instruments/view'
import styles from './RankedBars.module.css'

/**
 * Rows ranked by a value, in the order given: a name that opens its page, what the row
 * rests on, a bar and the value. With `signed` the bars leave a shared zero line, losses to
 * the left; `price` colours them up and down, `neutral` keeps the measure's colour.
 *
 * A `rest` row ("Everything else") is written as a value with no bar: it is often larger than
 * every row above it, and would flatten them.
 *
 * Bars share one scale from zero. `max` fixes it, for two lists read together.
 *
 * With `onSelect` a row is chosen instead of opened, for a list that leads another chart; the
 * chosen one is marked. Rows then carry no link.
 *
 * Usage: `<RankedBars ariaLabel="Largest holdings" unit={{ kind: 'percent' }} rows={rows} />`
 */
export default function RankedBars({
  rows,
  unit,
  ariaLabel,
  signed,
  max,
  min,
  selected,
  onSelect,
  mark,
}: {
  rows: readonly RankedRow[]
  unit: InstrumentUnit
  ariaLabel: string
  signed?: 'price' | 'neutral'
  max?: number
  /** Lowest value of the scale, so that a list of falls shares it with a list of rises. */
  min?: number
  selected?: string
  onSelect?: (key: string) => void
  /** One value to hold every row against, a line down through them ("Trade basket"), named above. */
  mark?: { value: number; label: string }
}) {
  const values = rows.flatMap((row) => (row.value === null || row.rest ? [] : [row.value]))
  const high = Math.max(0, max ?? 0, mark?.value ?? 0, ...values)
  const low = Math.min(0, min ?? 0, mark?.value ?? 0, ...values)
  const span = high - low || 1
  const zero = (-low / span) * 100
  const at = mark ? `${((mark.value - low) / span) * 100}%` : null
  const list = (
    <ol className={styles.list} aria-label={ariaLabel} style={{ '--zero': `${zero}%` } as CSSProperties} data-ranked-bars={signed ?? 'plain'} data-some-missing={rows.some((row) => row.value === null) ? 'true' : undefined}>
      {rows.map((row) => {
        const bar = row.rest ? null : row.value
        const body = (
          <>
            <span className={styles.name}>
              <span className={styles.nameText}>{row.name}</span>
              {row.basis ? <span className={styles.basis}>{row.basis}</span> : null}
            </span>
            <span className={styles.track} aria-hidden="true" data-empty={bar === null ? 'true' : undefined}>
              {low < 0 ? <i className={styles.zero} /> : null}
              {at ? <i className={styles.mark} style={{ left: at }} /> : null}
              {bar === null ? null : (
                <i
                  className={styles.bar}
                  data-side={bar < 0 ? 'below' : 'above'}
                  style={{ '--size': `${(Math.abs(bar) / span) * 100}%` } as CSSProperties}
                />
              )}
            </span>
            <span className={styles.value}>
              {row.value === null
                ? <MissingValue variant="label" reason={row.missing ?? 'Not known'} />
                : signed ? formatSignedInstrumentValue(row.value, unit) : formatInstrumentValue(row.value, unit)}
            </span>
          </>
        )
        return (
          <li key={row.key} className={styles.item} data-rest={row.rest ? 'true' : undefined}>
            {onSelect && !row.rest && row.value !== null
              ? <button type="button" className={styles.row} aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>{body}</button>
              : row.href && !row.rest
              ? <Link prefetch={false} href={row.href} className={styles.row}>{body}</Link>
              : <div className={styles.row}>{body}</div>}
          </li>
        )
      })}
    </ol>
  )
  if (!mark) return list
  return (
    <div className={styles.marked}>
      <p className={styles.markName}><i aria-hidden="true" />{mark.label} <strong>{signed ? formatSignedInstrumentValue(mark.value, unit) : formatInstrumentValue(mark.value, unit)}</strong></p>
      {list}
    </div>
  )
}
