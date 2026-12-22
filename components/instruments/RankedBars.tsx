import type { CSSProperties } from 'react'
import Link from 'next/link'
import MiniLine from '@/components/instruments/MiniLine'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { afterGap, lateRows } from '@/lib/instruments/rows'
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
 * A phone opens on five rows; the rest and the chosen one are always drawn.
 *
 * Bars share one scale from zero. `max` fixes it, for two lists read together.
 *
 * With `onSelect` a row is chosen instead of opened, for a list that leads another chart; the
 * chosen one is marked. Rows then carry no link.
 *
 * `reference` stands one named level across every bar ("Ordinary day"). Rows with a `mini`
 * draw it beside the bar, all on `miniDomain`; `miniLabel` names what it shows, once.
 * `ends` says what a bar to the left and one to the right mean: "Euro fell", "Euro rose".
 *
 * On a wide page the rows share the height of a card that a neighbour makes taller.
 *
 * `flows` runs a list across two columns where the panel has the width, down the first and then
 * the second: a list whose length varies then never leaves a tall empty card.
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
  reference,
  miniDomain,
  miniLabel,
  flows = false,
  ends,
  bothEnds = false,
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
  /** One value to hold every row against, named and written above them: "Trade basket". */
  reference?: { value: number; label: string }
  miniDomain?: readonly [number, number]
  miniLabel?: string
  /** Two columns on a wide panel. */
  flows?: boolean
  ends?: readonly [left: string, right: string]
  /** On a phone the list opens on its first and its last rows: for one that runs from one side to the other. */
  bothEnds?: boolean
}) {
  const values = rows.flatMap((row) => (row.value === null || row.rest ? [] : [row.value]))
  const high = Math.max(0, max ?? 0, reference?.value ?? 0, ...values)
  const low = Math.min(0, min ?? 0, reference?.value ?? 0, ...values)
  const span = high - low || 1
  const zero = (-low / span) * 100
  const named = rows.filter((row) => !row.rest)
  const late = lateRows(named.length, { bothEnds, keep: (index) => named[index].key === selected })
  const minis = rows.some((row) => row.mini)
  const list = (
    <ShowAll late={late}>
      <ol data-spreads={flows ? undefined : ''} className={styles.list} aria-label={ariaLabel} style={{ '--zero': `${zero}%`, '--rows': rows.length } as CSSProperties} data-ranked-bars={signed ?? 'plain'} data-minis={minis ? 'true' : undefined} data-flows={flows ? 'true' : undefined} data-some-missing={rows.some((row) => row.value === null) ? 'true' : undefined}>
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
                {bar === null ? null : (
                  <i
                    className={styles.bar}
                    data-side={bar < 0 ? 'below' : 'above'}
                    style={{ '--size': `${(Math.abs(bar) / span) * 100}%` } as CSSProperties}
                  />
                )}
                {reference ? <i className={styles.reference} style={{ left: `${((reference.value - low) / span) * 100}%` }} /> : null}
              </span>
              {row.mini ? <MiniLine values={row.mini} domain={miniDomain} className={styles.mini} /> : null}
              <span className={styles.value}>
                {row.value === null
                  ? <MissingValue variant="label" reason={row.missing ?? 'Not known'} />
                  : signed ? formatSignedInstrumentValue(row.value, unit) : formatInstrumentValue(row.value, unit)}
              </span>
            </>
          )
          return (
            <li key={row.key} className={styles.item} data-rest={row.rest ? 'true' : undefined} data-late={row.rest ? undefined : late[named.indexOf(row)]} data-after-gap={bothEnds && afterGap(late, named.indexOf(row)) ? '' : undefined}>
              {onSelect && !row.rest && row.value !== null
                ? <button type="button" className={styles.row} aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>{body}</button>
                : row.href && !row.rest
                ? <Link prefetch={false} href={row.href} className={styles.row}>{body}</Link>
                : <div className={styles.row}>{body}</div>}
            </li>
          )
        })}
      </ol>
    </ShowAll>
  )
  if (!reference && !miniLabel && !ends) return list
  return (
    <div className={styles.keyed} data-spread-path="">
      {reference || miniLabel ? <p className={styles.key}>
        {reference ? <span className={styles.referenceName}><i aria-hidden="true" />{reference.label} <strong>{signed ? formatSignedInstrumentValue(reference.value, unit) : formatInstrumentValue(reference.value, unit)}</strong></span> : null}
        {miniLabel ? <span>{miniLabel}</span> : null}
      </p> : null}
      {ends ? <p className={styles.ends}><span>← {ends[0]}</span><span>{ends[1]} →</span></p> : null}
      {list}
    </div>
  )
}
