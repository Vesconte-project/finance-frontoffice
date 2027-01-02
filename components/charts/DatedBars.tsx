'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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

const MOVE = { duration: 320, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' } as const
type Stood = { top: number; width: number; moves: readonly Animation[] }

/**
 * Slides each row from where it stood to its new rank, and its bar from the length it had. A row that is still on its way
 * goes on from where it is. One that was not there, or was hidden, is simply in its place. The browser's own animations
 * and not a transition of the stylesheet: React moves a row in the page, and that ends its transitions.
 */
function useSlides(drawn: DatedFrame | undefined) {
  const list = useRef<HTMLOListElement>(null), stood = useRef(new Map<string, Stood>())
  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches, before = stood.current, now = new Map<string, Stood>()
    for (const row of list.current?.querySelectorAll<HTMLElement>('[data-row]') ?? []) {
      const bar = row.querySelector<HTMLElement>('[data-bar]'), was = before.get(row.dataset.row!)
      if (!bar || !row.offsetParent) continue
      // Where the reader sees them, before what moves them is taken away.
      const moving = was?.moves.some((move) => move.playState === 'running'), shift = moving ? new DOMMatrix(getComputedStyle(row).transform).m42 : 0, seen = moving ? bar.getBoundingClientRect().width : was?.width
      was?.moves.forEach((move) => move.cancel())
      const top = row.offsetTop - list.current!.offsetTop, { width } = bar.getBoundingClientRect(), by = was ? was.top + shift - top : 0
      now.set(row.dataset.row!, { top, width, moves: still || !was ? [] : [
        ...(Math.abs(by) < 1 ? [] : [row.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], MOVE)]),
        ...(Math.abs(seen! - width) < 1 ? [] : [bar.animate([{ width: `${seen}px` }, { width: `${width}px` }], MOVE)]),
      ] })
    }
    stood.current = now
  }, [drawn])
  return list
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
  const dates = frames.map((frame) => frame.date)
  const [own, setOwn] = useState(defaultDate ?? dates.at(-1) ?? '')
  const shown = dateInForce(dates, date ?? own)
  const frame = frames.find((item) => item.date === shown), list = useSlides(frame)
  if (!frame || frame.rows.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />

  const latest = dates.at(-1) === shown
  const max = Math.max(...frames.flatMap((item) => item.rows.map((row) => row.value)))
  const width = (value: number) => `${(value / max) * 100}%`
  const ticked = !latest && frame.rows.some((row) => typeof row.latest === 'number')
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
        <ol ref={list} className={styles.list} aria-label={`${ariaLabel}, ${formatInstrumentDate(frame.date)}`}>
          {frame.rows.map((row) => (
            <li key={row.key} data-row={row.key} className={styles.item} data-kind={row.kind} data-late={row.kind ? undefined : late[named.indexOf(row)]} data-mark={markOf(row) ? row.mark : undefined}>
              <Name row={row}>
                <span className={styles.name}>
                  {row.name}
                  {markOf(row) ? <span className={styles.mark}>{markOf(row)}</span> : null}
                </span>
                <span className={styles.track} aria-hidden="true">
                  <i className={styles.bar} data-bar="" style={{ width: width(row.value) }} />
                  {ticked && typeof row.latest === 'number' ? <i className={styles.tick} style={{ left: width(row.latest) }} /> : null}
                </span>
                <span className={styles.value}>
                  {formatInstrumentValue(row.value, unit)}
                  {ticked && typeof row.latest === 'number' ? <span className="sr-only">, {formatInstrumentValue(row.latest, unit)} on {formatInstrumentDate(dates.at(-1)!)}</span> : null}
                </span>
              </Name>
            </li>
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
