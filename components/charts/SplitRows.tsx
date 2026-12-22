'use client'

import Link from 'next/link'
import ChartTable from '@/components/charts/ChartTable'
import { Reading, useCells } from '@/components/charts/chartKit'
import ShowAll from '@/components/instruments/ShowAll'
import shades from '@/components/charts/PartShades.module.css'
import type { SplitRow } from '@/lib/instruments/country'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './SplitRows.module.css'

const PERCENT = { kind: 'percent' } as const
const WIDE = 10

/**
 * Several wholes cut into the same parts, one bar each: where companies sell, who owns them.
 * Every bar is 100% long, or with `money` as long as its amount on the companies' own scale.
 * It opens on ten rows, five on a phone. The part named by `written` ends each row as a figure; a hover or a tap reads the others.
 *
 * Usage: `<SplitRows ariaLabel="Sales by region" itemName="Company" parts={regions} rows={rows} written={0} />`
 */
export default function SplitRows({ rows, parts, ariaLabel, itemName, written, unknown, money }: {
  /** Rows with `whole` stand apart from the others. */
  rows: readonly SplitRow[]
  /** Names of the parts, in the order of each row's shares. */
  parts: readonly string[]
  ariaLabel: string
  itemName: string
  /** The part whose share ends the row. */
  written: number
  /** The part a source does not disclose: hatched. */
  unknown?: number
  /** Bars take the length of each row's amount, in this unit. */
  money?: InstrumentUnit
}) {
  const { ref, place, stop, handlers, home } = useCells({ rows: rows.length, columns: parts.length, exists: (r, c) => (rows[r]?.shares[c] ?? 0) > 0, rest: { r: 0, c: 0 } })
  const most = Math.max(...rows.flatMap((row) => (row.whole ? [] : [row.money ?? 0])))
  const shade = (part: number) => (part === unknown ? 'unknown' : String(part))
  const text = (value: number) => formatInstrumentValue(value, PERCENT)
  const named = rows.filter((row) => !row.whole)
  const late = lateRows(named.length, { wide: WIDE })
  const read = place ? rows[place.r] : null
  return (
    <div className={styles.root}>
      <ul className={styles.legend} aria-label="Parts">
        {parts.map((part, index) => <li key={part}><i className={`${shades.shade} ${shades.swatch}`} data-shade={shade(index)} aria-hidden="true" />{part}</li>)}
      </ul>
      <ShowAll late={late} onFewer={home}>
        <div ref={ref} className={styles.plot} {...handlers} data-swipe-ignore="">
          <ol className={styles.list} aria-label={ariaLabel}>
            {rows.map((row, r) => (
              <li key={row.key} className={cn(styles.row, row.whole && styles.whole)} data-late={row.whole ? undefined : late[named.indexOf(row)]}>
                <span className={styles.name}>
                  {row.href ? <Link prefetch={false} href={row.href} className={styles.link}>{row.name}</Link> : row.name}
                </span>
                <span className={styles.track}>
                  {money && row.whole ? <span className={styles.amount}>{formatInstrumentValue(row.money ?? 0, money)} in all</span> : (
                    <span className={styles.bar} style={{ width: money ? `${((row.money ?? 0) / most) * 100}%` : '100%' }}>
                      {row.shares.map((share, c) => (share > 0 ? (
                        <span
                          key={parts[c]}
                          role="img"
                          aria-label={`${row.name}, ${parts[c]}: ${text(share)}`}
                          tabIndex={stop.r === r && stop.c === c ? 0 : -1}
                          data-r={r}
                          data-c={c}
                          className={cn(shades.shade, styles.part)}
                          data-shade={shade(c)}
                          data-on={place?.r === r && place.c === c ? '' : undefined}
                          style={{ width: `${share}%` }}
                        />
                      ) : null))}
                    </span>
                  )}
                </span>
                <span className={styles.value}>{money && !row.whole ? formatInstrumentValue(row.money ?? 0, money) : text(row.shares[written])}</span>
              </li>
            ))}
          </ol>
          {place && read ? (
            <Reading
              at={place}
              bounds={place.bounds}
              title={read.name}
              rows={[{ key: 'part', label: parts[place.c], value: text(read.shares[place.c]) }, ...(money && read.money ? [{ key: 'money', label: 'Amount', value: formatInstrumentValue((read.money * read.shares[place.c]) / 100, money) }] : [])]}
            />
          ) : null}
        </div>
      </ShowAll>
      <ChartTable caption={ariaLabel} head={[itemName, ...parts]} rows={() => rows.map((row) => ({ key: row.key, cells: [row.name, ...row.shares.map(text)] }))} />
    </div>
  )
}
