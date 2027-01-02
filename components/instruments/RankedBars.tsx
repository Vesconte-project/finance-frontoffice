import type { CSSProperties } from 'react'
import Link from 'next/link'
import shades from '@/components/charts/PartShades.module.css'
import MiniLine from '@/components/instruments/MiniLine'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { afterGap, lateRows } from '@/lib/instruments/rows'
import { cn } from '@/lib/utils'
import type { InstrumentUnit, RankedRow } from '@/lib/instruments/view'
import styles from './RankedBars.module.css'

/**
 * Rows ranked by a value, in the order given: a name that opens its page, what the row
 * rests on, a bar and the value. With `signed` the bars leave a shared zero line, losses to
 * the left; `price` colours them up and down, `neutral` keeps the measure's colour.
 *
 * A `rest` row ("Everything else") is written as a value with no bar: it is often larger than
 * every row above it, and would flatten them. With a link it is one of the list all the same, apart
 * from its order: a country whose month is an older one. A short list never leaves it out.
 *
 * A phone opens on five rows; the rest and the chosen one are always drawn. `wide` opens a wide
 * screen on that many too, for a list that can run to dozens.
 *
 * Bars share one scale from zero. `max` fixes it, for two lists read together, and `min` its other side.
 *
 * With `onSelect` a row is chosen instead of opened, for a list that leads another chart; the
 * chosen one is marked. Rows then carry no link, and one without a value is chosen only where it is `selectable`. Without it, `selected` marks the row the page is of, or the one that holds a value of today.
 *
 * `reference` stands one named level across every bar ("Ordinary day"). Rows with a `mini`
 * draw it beside the bar, all on `miniDomain`; `miniLabel` names what it shows, once.
 * A row with a `before` has a mark across its bar at what it was, and `beforeLabel` says when. The row's own words say the figure.
 * `ends` says what a bar to the left and one to the right mean: "Euro fell", "Euro rose".
 *
 * On a wide page the rows share the height of a card that a neighbour makes taller.
 *
 * `flows` runs a list across two columns where the panel has the width, down the first and then
 * the second: a list whose length varies then never leaves a tall empty card.
 *
 * `even` keeps every bar as thick as the others, for a list that stands alone and whose rows run to
 * different heights: a longer note is then no thicker bar.
 *
 * Rows with a `shade` take that of their part in a chart of the same whole, and are its legend.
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
  beforeLabel,
  flows = false,
  even = false,
  ends,
  bothEnds = false,
  opens,
  wide,
}: {
  rows: readonly RankedRow[]
  unit: InstrumentUnit
  ariaLabel: string
  signed?: 'price' | 'neutral'
  max?: number
  min?: number
  selected?: string
  onSelect?: (key: string) => void
  /** One value to hold every row against, named and written above them: "Trade basket". */
  reference?: { value: number; label: string }
  miniDomain?: readonly [number, number]
  miniLabel?: string
  beforeLabel?: string
  /** Two columns on a wide panel. */
  flows?: boolean
  even?: boolean
  ends?: readonly [left: string, right: string]
  /** On a phone the list opens on its first and its last rows: for one that runs from one side to the other. */
  bothEnds?: boolean
  /** How many rows a phone opens on with `bothEnds`, those that always stay among them: a room can then be kept for them. */
  opens?: number
  wide?: number
}) {
  const values = rows.flatMap((row) => (row.value === null || row.rest ? [] : [row.value, ...(row.before === undefined ? [] : [row.before])]))
  const high = Math.max(0, max ?? 0, reference?.value ?? 0, ...values)
  const low = Math.min(0, min ?? 0, reference?.value ?? 0, ...values)
  const span = high - low || 1
  const zero = (-low / span) * 100
  const named = rows.filter((row) => !row.rest || row.href)
  const late = lateRows(named.length, { bothEnds, opens, wide, keep: (index) => named[index].rest === true || named[index].key === selected })
  const minis = rows.some((row) => row.mini)
  const list = (
    <ShowAll late={late}>
      <ol data-spreads={flows || even ? undefined : ''} className={styles.list} aria-label={ariaLabel} style={{ '--zero': `${zero}%`, '--rows': rows.length } as CSSProperties} data-ranked-bars={signed ?? 'plain'} data-minis={minis ? 'true' : undefined} data-flows={flows ? 'true' : undefined} data-under={rows.some((row) => row.under) ? 'true' : undefined} data-some-missing={rows.some((row) => row.value === null) ? 'true' : undefined}>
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
                    className={cn(styles.bar, row.shade && shades.shade)}
                    data-shade={row.shade}
                    data-side={bar < 0 ? 'below' : 'above'}
                    style={{ '--size': `${(Math.abs(bar) / span) * 100}%` } as CSSProperties}
                  />
                )}
                {row.before === undefined ? null : <i className={styles.before} data-before="" style={{ left: `${((row.before - low) / span) * 100}%` }} />}
                {reference ? <i className={styles.reference} style={{ left: `${((reference.value - low) / span) * 100}%` }} /> : null}
              </span>
              {row.mini ? <MiniLine values={row.mini} domain={miniDomain} className={styles.mini} /> : null}
              <span className={styles.value}>
                {row.value === null
                  ? <MissingValue variant="label" reason={row.missing ?? 'Not known'} />
                  : row.written ?? (signed ? formatSignedInstrumentValue(row.value, unit) : formatInstrumentValue(row.value, unit))}
              </span>
              {row.under ? <span className={styles.under}>{row.under}</span> : null}
            </>
          )
          return (
            <li key={row.key} className={styles.item} data-rest={row.rest ? 'true' : undefined} data-late={late[named.indexOf(row)]} data-after-gap={bothEnds && afterGap(late, named.indexOf(row)) ? '' : undefined}>
              {onSelect && !row.rest && (row.value !== null || row.selectable)
                ? <button type="button" className={styles.row} aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>{body}</button>
                : row.href
                ? <Link prefetch={false} href={row.href} className={styles.row} aria-current={row.key === selected || undefined}>{body}</Link>
                : <div className={styles.row} data-current={row.key === selected || undefined}>{body}</div>}
            </li>
          )
        })}
      </ol>
    </ShowAll>
  )
  if (!reference && !miniLabel && !beforeLabel && !ends) return list
  return (
    <div className={styles.keyed} data-spread-path="">
      {reference || miniLabel || beforeLabel ? <p className={styles.key}>
        {reference ? <span className={styles.referenceName}><i aria-hidden="true" />{reference.label} <strong>{signed ? formatSignedInstrumentValue(reference.value, unit) : formatInstrumentValue(reference.value, unit)}</strong></span> : null}
        {miniLabel ? <span>{miniLabel}</span> : null}
        {beforeLabel ? <span className={styles.beforeName}><i aria-hidden="true" />{beforeLabel}</span> : null}
      </p> : null}
      {ends ? <p className={styles.ends}><span>← {ends[0]}</span><span>{ends[1]} →</span></p> : null}
      {list}
    </div>
  )
}
