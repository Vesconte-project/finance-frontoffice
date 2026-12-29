import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import type { InstrumentUnit, MirrorRow, MirrorSeries } from '@/lib/instruments/charts'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import { cn } from '@/lib/utils'
import styles from './MirrorBars.module.css'

/**
 * Two sides of one thing from a shared centre: bought and sold, exports and imports, men and
 * women by age, long and short. Both sides share one scale and every size is written, so the
 * chart needs no hover. A side can stack two measures ("costs" and "debt").
 *
 * Short names (ages) stand in the centre at every width. Long ones stand left of the bars on
 * a wide screen; on a phone the name stands above the bars and the figures under them, so
 * the two sides keep the whole width, and the list opens on five rows. Ages are all drawn: their
 * shape is what is read.
 *
 * Moving a date (a `DateSlider` beside it) slides the bars to their new sizes; `projected`
 * draws them hollow, for years that have not happened.
 *
 * Usage: `<MirrorBars ariaLabel="Trade by product" unit={{ kind: 'percent' }} series={[{ key: 'in', name: 'Bought', side: 'left' }, { key: 'out', name: 'Sold', side: 'right' }]} rows={rows} />`
 */
export default function MirrorBars({ series, rows, unit, ariaLabel, projected = false, max, leads = 'right', tone, rowsName }: {
  /** One or two a side. */
  series: readonly MirrorSeries[]
  /** In drawing order; up to about 25. */
  rows: readonly MirrorRow[]
  unit: InstrumentUnit
  ariaLabel: string
  projected?: boolean
  /** Fixes the scale, so that a chart moved by date does not rescale under the reader. */
  max?: number
  /** The side drawn in the measure's colour; the other is ink. */
  leads?: 'left' | 'right'
  /** Losses on the left and gains on the right, in the colours of price. */
  tone?: 'price'
  /** Over names that stand in the centre and do not say what they are: "Days". */
  rowsName?: string
}) {
  if (rows.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />
  const sides = (['left', 'right'] as const).map((side) => ({ side, items: series.flatMap((item, index) => (item.side === side ? [{ item, index }] : [])) }))
  const sizes = rows.flatMap((row) => sides.map(({ items }) => items.reduce((sum, { index }) => sum + (row.values[index] ?? 0), 0)))
  const most = Math.max(max ?? 0, ...sizes) || 1
  const text = (value: number) => formatInstrumentValue(value, unit)
  const written = (row: MirrorRow, side: 0 | 1) => sides[side].items.map(({ index }) => row.values[index])
  // Each side's figures get the room its longest line needs, so the bars keep the rest.
  const room = (side: 0 | 1) => `${Math.max(3, ...rows.map((row) => written(row, side).map((value) => (value === null ? '000' : text(value))).join('00').length)) * 0.47 + 0.1}rem`
  const centred = rows.every((row) => row.name.length <= 9 && !row.basis)

  const late = centred ? [] : lateRows(rows.length)

  const bars = (row: MirrorRow, side: 0 | 1): ReactNode => (
    <span className={styles.track} data-side={sides[side].side} aria-hidden="true">
      {sides[side].items.map(({ item, index }, order) => {
        const value = row.values[index]
        return value === null ? null : <i key={item.key} className={styles.bar} data-tone={`${sides[side].side}-${order}`} data-kind={item.kind} style={{ width: `${(value / most) * 100}%` }} />
      })}
    </span>
  )
  const values = (row: MirrorRow, side: 0 | 1): ReactNode => (
    <span className={styles.value} data-side={sides[side].side}>
      {sides[side].items.map(({ item, index }) => {
        const value = row.values[index]
        return (
          <span key={item.key}>
            <span className="sr-only">{item.name} </span>
            {value === null ? <MissingValue reason={row.missing ?? 'Not known'} subject={item.name} /> : text(value)}
          </span>
        )
      })}
    </span>
  )

  return (
    <div className={styles.root} data-spread-path={centred ? undefined : ''} data-mirror-bars={projected ? 'projected' : ''} data-leads={leads} data-price={tone ? '' : undefined}>
      <div className={cn(styles.grid, centred ? styles.centred : styles.named)} data-spread-path={centred ? undefined : ''} style={{ '--left-room': room(0), '--right-room': room(1) } as CSSProperties}>
        <div className={styles.head} aria-hidden="true">
          {sides.map(({ side, items }) => (
            <p key={side} data-side={side}>
              {items.map(({ item }, order) => <span key={item.key}><i className={styles.swatch} data-tone={`${side}-${order}`} data-kind={item.kind} />{item.name}</span>)}
            </p>
          ))}
          {centred && rowsName ? <p data-side="centre">{rowsName}</p> : null}
        </div>
        <ShowAll late={late}>
          <ul className={styles.rows} aria-label={ariaLabel} data-spreads={centred ? undefined : ''} style={{ '--rows': rows.length } as CSSProperties}>
            {rows.map((row, index) => {
              const body = (
                <>
                  <span className={styles.name}>{row.name}{row.basis ? <small>{row.basis}</small> : null}</span>
                  {values(row, 0)}
                  {bars(row, 0)}
                  {bars(row, 1)}
                  {values(row, 1)}
                </>
              )
              return <li key={row.key} data-late={late[index]}>{row.href ? <Link prefetch={false} href={row.href} className={styles.row}>{body}</Link> : <div className={styles.row}>{body}</div>}</li>
            })}
          </ul>
        </ShowAll>
      </div>
      {projected ? <p className={styles.projected}><i aria-hidden="true" />Projected</p> : null}
    </div>
  )
}
