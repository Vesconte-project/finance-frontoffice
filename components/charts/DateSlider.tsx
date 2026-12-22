'use client'

import type { CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { offersChoice } from '@/lib/choice'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { indexAt } from '@/lib/instruments/parts'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './DateSlider.module.css'

/** Years to write under the track: every one that fits, by where its first date falls. */
function yearMarks(dates: readonly InstrumentDate[], limit: number) {
  const firsts = dates.flatMap((date, index) => (index > 0 && date.slice(0, 4) !== dates[index - 1].slice(0, 4) ? [{ index, year: Number(date.slice(0, 4)) }] : []))
  const step = [1, 2, 5, 10, 20, 50].find((years) => firsts.filter(({ year }) => year % years === 0).length <= limit) ?? 100
  return firsts.filter(({ year }) => year % step === 0)
}

/**
 * One date out of a list, as a slider with a step to each side. Each date is one place on
 * the track, whatever the days between them, so a list can hold month ends for the far past
 * and every day of the last year. Drawn only when there are two dates or more.
 *
 * Two sliders that make one period keep their order: give each the other's date in
 * `notBefore` or `notAfter`, and the thumb stops there. Neither ever moves the other.
 *
 * Usage: `<DateSlider dates={dates} date={date} onChange={setDate} label="Holdings on" />`
 */
export default function DateSlider({ dates, date, onChange, label, showDate = true, notBefore, notAfter }: {
  /** Oldest first. */
  dates: readonly InstrumentDate[]
  date: InstrumentDate
  onChange: (date: InstrumentDate) => void
  /** What the date is: "Holdings on". */
  label: string
  /** Off when the chart already writes the chosen date. */
  showDate?: boolean
  /** The first and the last date that can be chosen now; the track past them is drawn faint. */
  notBefore?: InstrumentDate
  notAfter?: InstrumentDate
}) {
  if (!offersChoice(dates)) return null
  const last = dates.length - 1
  const index = Math.max(0, dates.indexOf(date))
  const first = notBefore === undefined ? 0 : Math.max(0, dates.findIndex((item) => item >= notBefore))
  const end = notAfter === undefined ? last : Math.max(first, dates.findLastIndex((item) => item <= notAfter))
  const choose = (next: number) => {
    const to = Math.max(first, Math.min(end, next))
    if (to !== index) onChange(dates[to])
  }
  // At an end the button stays where it is, so the keyboard keeps its place.
  const step = (by: number) => ({ type: 'button' as const, className: styles.step, 'aria-disabled': index + by < first || index + by > end || undefined, onClick: () => choose(index + by) })
  return (
    <div className={styles.root} data-date-slider="" data-swipe-ignore="">
      {showDate ? (
        <p className={styles.label}>{label} <time dateTime={date}>{formatInstrumentDate(date)}</time></p>
      ) : null}
      <div className={styles.controls}>
        <button {...step(-1)} aria-label="Earlier date"><ChevronLeft size={18} aria-hidden="true" /></button>
        <div className={styles.track}>
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-label={label}
            aria-valuetext={formatInstrumentDate(date)}
            style={{ '--progress': `${(index / last) * 100}%`, '--from': `${(first / last) * 100}%`, '--to': `${(end / last) * 100}%` } as CSSProperties}
            onChange={(event) => choose(Number(event.target.value))}
          />
          <span className={styles.marks} aria-hidden="true">
            {yearMarks(dates, 4).map((mark) => <i key={mark.year} style={{ left: `${(mark.index / last) * 100}%` }}>{mark.year}</i>)}
          </span>
        </div>
        <button {...step(1)} aria-label="Later date"><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

/** The date of the list in force on `date`: the last one not after it, or the first. */
export function dateInForce(dates: readonly InstrumentDate[], date: InstrumentDate): InstrumentDate | undefined {
  return dates[indexAt(dates, date)]
}
