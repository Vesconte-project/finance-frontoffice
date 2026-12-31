'use client'

import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import Link from 'next/link'
import DateSlider, { dateInForce } from '@/components/charts/DateSlider'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import type { DatedFrame, DatedRow, InstrumentUnit } from '@/lib/instruments/charts'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './DatedBars.module.css'

const MARKS = { entered: 'New', gone: 'Not in the latest list' } as const

function Name({ row, children }: { row: { href?: string; kind?: string }; children: ReactNode }) {
  return row.href && !row.kind ? <Link prefetch={false} href={row.href} className={styles.link}>{children}</Link> : <span className={styles.link}>{children}</span>
}

/**
 * A ranked list as it was on a chosen date. Moving the date slides each bar to its new rank
 * and length, on one scale for every date. A name that came in or is gone today says so, with
 * its fate where one is known; a tick shows what the bar is on the latest date.
 *
 * Phone: the slider goes above the bars, so the first names change under the reader's eyes
 * while the thumb is on it, each bar runs the full width under its name, and five rows open.
 *
 * Usage: `<DatedBars ariaLabel="Largest holdings" unit={{ kind: 'percent' }} frames={frames} dateLabel="Holdings on" />`.
 * Give `date` and `onDateChange` to move it together with another chart (`ShareStream`).
 */
export default function DatedBars({ frames, unit, ariaLabel, dateLabel, date, defaultDate, onDateChange, slider = true }: {
  /** Oldest first; about 15 rows each. */
  frames: readonly DatedFrame[]
  unit: InstrumentUnit
  ariaLabel: string
  /** Reads before the date: "Holdings on". */
  dateLabel: string
  /** The date shown first; the latest by default. */
  defaultDate?: InstrumentDate
  date?: InstrumentDate
  onDateChange?: (date: InstrumentDate) => void
  /** Off when another chart beside it carries the date. */
  slider?: boolean
}) {
  const still = useReducedMotion()
  const dates = frames.map((frame) => frame.date)
  const [own, setOwn] = useState(defaultDate ?? dates.at(-1) ?? '')
  const shown = dateInForce(dates, date ?? own)
  const frame = frames.find((item) => item.date === shown)
  if (!frame || frame.rows.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const latest = dates.at(-1) === shown
  const max = Math.max(...frames.flatMap((item) => item.rows.map((row) => row.value)))
  const width = (value: number) => `${(value / max) * 100}%`
  const ticked = !latest && frame.rows.some((row) => typeof row.latest === 'number')
  const move = still ? { duration: 0 } : { duration: 0.32, ease: [0.4, 0, 0.2, 1] as const }
  const markOf = (row: DatedRow) => (row.mark && !(latest && row.mark === 'gone') ? row.fate ?? MARKS[row.mark] : null)
  const named = frame.rows.filter((row) => !row.kind)
  const late = lateRows(named.length)
  const choose = (next: InstrumentDate) => {
    setOwn(next)
    onDateChange?.(next)
  }

  return (
    <div className={styles.root} data-dated-bars={shown}>
      <div className={styles.head}>
        {slider ? <DateSlider dates={dates} date={frame.date} onChange={choose} label={dateLabel} /> : (
          <p className={styles.date}>{dateLabel} <time dateTime={frame.date}>{formatInstrumentDate(frame.date)}</time></p>
        )}
      </div>
      {ticked ? <p className={styles.key}><i aria-hidden="true" />{formatInstrumentDate(dates.at(-1)!)}</p> : null}
      <ShowAll late={late}>
        <ol className={styles.list} aria-label={`${ariaLabel}, ${formatInstrumentDate(frame.date)}`}>
          {frame.rows.map((row) => (
            <motion.li key={row.key} layout={still ? false : 'position'} transition={move} className={styles.item} data-kind={row.kind} data-late={row.kind ? undefined : late[named.indexOf(row)]} data-mark={markOf(row) ? row.mark : undefined}>
              <Name row={row}>
                <span className={styles.name}>
                  {row.name}
                  {markOf(row) ? <span className={styles.mark}>{markOf(row)}</span> : null}
                </span>
                <span className={styles.track} aria-hidden="true">
                  <motion.i className={styles.bar} initial={false} animate={{ width: width(row.value) }} transition={move} />
                  {ticked && typeof row.latest === 'number' ? <i className={styles.tick} style={{ left: width(row.latest) }} /> : null}
                </span>
                <span className={styles.value}>
                  {formatInstrumentValue(row.value, unit)}
                  {ticked && typeof row.latest === 'number' ? <span className="sr-only">, {formatInstrumentValue(row.latest, unit)} on {formatInstrumentDate(dates.at(-1)!)}</span> : null}
                </span>
              </Name>
            </motion.li>
          ))}
        </ol>
      </ShowAll>
      {frame.left?.length ? (
        <section className={styles.left} aria-label="Left since the date before">
          <h4>Left the list since {formatInstrumentDate(dates[Math.max(0, dates.indexOf(frame.date) - 1)])}</h4>
          <ul>
            {frame.left.map((row) => (
              <li key={row.key}><Name row={row}>{row.name}</Name><span>{[row.fate, `was ${formatInstrumentValue(row.value, unit)}`].filter(Boolean).join(', ')}</span></li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
