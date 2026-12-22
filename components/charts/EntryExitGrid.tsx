'use client'

import { useId, useMemo, useState, type CSSProperties } from 'react'
import { Reading, useCells } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import Select from '@/components/ui/Select'
import { formatDayMonth } from '@/lib/format-date'
import type { EntryExitCell, EntryExitData } from '@/lib/instruments/charts-time'
import { strengthOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './EntryExitGrid.module.css'

const PERCENT = { kind: 'percent' } as const
const MINUS = '\u2212'

/** Whole points in a cell; the tenth waits for the reading. */
const short = (value: number) => {
  const whole = Math.round(Math.abs(value))
  return whole === 0 ? '0' : `${value < 0 ? MINUS : '+'}${whole}`
}
const signOf = (value: number) => (value < 0 ? 'down' : value > 0 ? 'up' : 'flat')

/**
 * What an owner earned a year, for every year bought and every year sold. The diagonal is
 * each single year; the reader's own year is outlined. A loss carries a small corner mark, so
 * that losses stand out without colour.
 *
 * Wide: the whole triangle, one real table. A year's name stands at the start of its row,
 * and the key takes the empty corner. Narrow (its panel under 44rem): one row for the
 * chosen year, as bars, because forty columns on a phone have no room for a number.
 *
 * Reading: hover, tap or drag; arrow keys inside the table with one tab stop.
 *
 * Usage: `<EntryExitGrid ariaLabel="Return a year, by year bought and sold" data={grid} ownYear={2015} />`
 */
export default function EntryExitGrid({ data, ariaLabel, ownYear, onOwnYearChange, full = 25 }: {
  data: EntryExitData
  ariaLabel: string
  /** The reader's year at first; the first year by default. */
  ownYear?: number
  onOwnYearChange?: (year: number) => void
  /** The yearly return, in percent, that takes the strongest tint. */
  full?: number
}) {
  const id = useId()
  const [own, setOwn] = useState(ownYear ?? data.from)
  const [all, setAll] = useState(false)
  const years = useMemo(() => Array.from({ length: data.to - data.from + 1 }, (_, index) => data.from + index), [data.from, data.to])
  const cells = useMemo(() => new Map(data.cells.map((cell) => [`${cell.bought}-${cell.sold}`, cell])), [data.cells])
  const cellAt = (r: number, c: number): EntryExitCell => cells.get(`${years[r]}-${years[c]}`) ?? { bought: years[r], sold: years[c], value: null, missing: 'Not known' }
  const { ref, place, stop, handlers } = useCells({
    rows: years.length,
    columns: years.length,
    exists: (r, c) => c >= r && c < years.length,
    rest: { r: Math.max(0, years.indexOf(own)), c: years.length - 1 },
  })
  const choose = (year: number) => {
    setOwn(year)
    setAll(false)
    onOwnYearChange?.(year)
  }

  const soldAt = (year: number) => (year === data.to && data.lastDate ? formatInstrumentDate(data.lastDate) : `end of ${year}`)
  const titleOf = (cell: EntryExitCell) => `Start of ${cell.bought} to ${soldAt(cell.sold)}`
  const spoken = (cell: EntryExitCell) =>
    `${titleOf(cell)}: ${cell.value === null ? cell.missing : `${formatSignedInstrumentValue(cell.value, PERCENT)}${cell.sold > cell.bought ? ' a year' : ''}`}`
  // Its number is read on it: 4.5:1 in both themes.
  const tint = (value: number) => ({ '--tint': `${(10 + strengthOf(value, full) * 34).toFixed(1)}%` }) as CSSProperties

  const read = place ? cellAt(place.r, place.c) : null
  // Newest sale first: the row's most asked-for number opens the list.
  const row = years.filter((year) => year >= own).reverse().map((year) => cellAt(own - data.from, year - data.from))
  const listed = all || row.length <= 14 ? row : row.slice(0, 12)
  const values = row.flatMap((cell) => (cell.value === null ? [] : [cell.value]))
  const low = Math.min(0, ...values), high = Math.max(0, ...values)
  const span = high - low || 1
  const picker = (name: string) => (
    <label className={styles.own} htmlFor={`${id}-${name}`}>
      <span>Your year</span>
      <Select id={`${id}-${name}`} value={own} onChange={(event) => choose(Number(event.target.value))} className={styles.select}>
        {years.map((year) => <option key={year} value={year}>{year}</option>)}
      </Select>
    </label>
  )

  return (
    <div className={styles.root} data-entry-exit="">
      <div ref={ref} className={styles.wide} {...handlers}>
        <table role="grid" aria-label={ariaLabel} className={styles.grid} data-dense={years.length > 40 ? 'true' : undefined} style={{ '--columns': years.length + 1 } as CSSProperties}>
          <thead>
            <tr>
              <th scope="col" className={styles.corner}><span className="sr-only">Bought</span></th>
              {years.map((year, index) => (
                <th key={year} scope="col" className={styles.sold} data-lit={place?.c === index ? 'true' : undefined}>
                  <span className="sr-only">Sold </span>
                  {years.length <= 40 || year % 5 === 0 ? <span aria-hidden="true"><span className={styles.long}>{year}</span><span className={styles.brief}>{`’${String(year).slice(2)}`}</span></span> : null}
                  <span className="sr-only">{year}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {years.map((year, r) => (
              <tr key={year} data-own={year === own ? 'true' : undefined}>
                {r > 0 ? <td colSpan={r} className={styles.void} aria-hidden="true" /> : null}
                <th scope="row" className={styles.bought} data-lit={place?.r === r ? 'true' : undefined}>
                  <span className="sr-only">Bought </span>{years.length <= 40 || year === own || (year % 5 === 0 && Math.abs(year - own) > 2) ? <span className={styles.boughtYear}>{year}</span> : <span className="sr-only">{year}</span>}
                </th>
                {years.slice(r).map((_, offset) => {
                  const c = r + offset
                  const cell = cellAt(r, c)
                  return (
                    <td
                      key={c}
                      role="gridcell"
                      className={styles.cell}
                      data-r={r}
                      data-c={c}
                      data-sign={cell.value === null ? 'missing' : signOf(cell.value)}
                      data-lit={place?.r === r && place.c === c ? 'true' : undefined}
                      data-first={offset === 0 ? 'true' : undefined}
                      data-last={c === years.length - 1 ? 'true' : undefined}
                      tabIndex={stop.r === r && stop.c === c ? 0 : -1}
                      aria-label={spoken(cell)}
                      style={cell.value === null ? undefined : tint(cell.value)}
                    >
                      <i aria-hidden="true">{cell.value === null ? null : short(cell.value)}</i>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.key}>
          <p className={styles.axes}><span>Down: bought, start of year</span><span>Across: sold, end of year</span></p>
          <div className={styles.scale} aria-hidden="true">
            <span>{MINUS}{full}%</span>
            {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((share) => <i key={share} data-sign={share < 0 ? 'down' : 'up'} style={tint(share * full)} />)}
            <span>+{full}% a year</span>
          </div>
          {picker('wide')}
        </div>
        {place && read ? (
          <Reading
            at={place}
            bounds={place.bounds}
            title={titleOf(read)}
            rows={read.value === null
              ? [{ key: 'value', value: <MissingValue variant="label" reason={read.missing ?? 'Not known'} /> }]
              : [
                  { key: 'value', label: read.sold > read.bought ? 'A year' : 'That year', value: formatSignedInstrumentValue(read.value, PERCENT) },
                  ...(read.total === undefined || read.sold === read.bought ? [] : [{ key: 'total', label: 'In all', value: formatSignedInstrumentValue(read.total, PERCENT) }]),
                ]}
          />
        ) : null}
      </div>

      <div className={styles.narrow}>
        {picker('narrow')}
        <p className={styles.listHead}><span>Sold at the end of</span><span>Return a year</span></p>
        <ol className={styles.list} aria-label={`${ariaLabel}. Bought at the start of ${own}`} style={{ '--zero': `${(-low / span) * 100}%` } as CSSProperties}>
          {listed.map((cell) => (
            <li key={cell.sold}>
              <span className={styles.year}>{cell.sold === data.to && data.lastDate ? <>{cell.sold}<small>to {formatDayMonth(data.lastDate)}</small></> : cell.sold}</span>
              <span className={styles.track} aria-hidden="true">
                <i className={styles.zero} />
                {cell.value === null ? null : <i className={styles.bar} data-sign={signOf(cell.value)} style={{ '--size': `${(Math.abs(cell.value) / span) * 100}%` } as CSSProperties} />}
              </span>
              <span className={styles.value}>{cell.value === null ? <MissingValue variant="label" reason={cell.missing ?? 'Not known'} /> : formatSignedInstrumentValue(cell.value, PERCENT)}</span>
            </li>
          ))}
        </ol>
        {listed.length < row.length ? <button type="button" className={styles.more} onClick={() => setAll(true)}>All {row.length} years</button> : null}
      </div>
    </div>
  )
}
