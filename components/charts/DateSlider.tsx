'use client'

import type { CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { offersChoice } from '@/lib/choice'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { timeOf } from '@/lib/instruments/series'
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
 * the track, whatever the days between them. Drawn only when there are two dates or more.
 *
 * Usage: `<DateSlider dates={dates} date={date} onChange={setDate} label="Holdings on" />`
 */
export default function DateSlider({ dates, date, onChange, label, showDate = true }: {
  /** Oldest first. */
  dates: readonly InstrumentDate[]
  date: InstrumentDate
  onChange: (date: InstrumentDate) => void
  /** What the date is: "Holdings on". */
  label: string
  /** Off when the chart already writes the chosen date. */
  showDate?: boolean
}) {
  if (!offersChoice(dates)) return null
  const last = dates.length - 1
  const index = Math.max(0, dates.indexOf(date))
  const choose = (next: number) => onChange(dates[Math.max(0, Math.min(last, next))])
  return (
    <div className={styles.root} data-date-slider="" data-swipe-ignore="">
      {showDate ? (
        <p className={styles.label}>{label} <time dateTime={date}>{formatInstrumentDate(date)}</time></p>
      ) : null}
      <div className={styles.controls}>
        <button type="button" className={styles.step} aria-label="Earlier date" disabled={index === 0} onClick={() => choose(index - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
        <div className={styles.track}>
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-label={label}
            aria-valuetext={formatInstrumentDate(date)}
            style={{ '--progress': `${(index / last) * 100}%` } as CSSProperties}
            onChange={(event) => choose(Number(event.target.value))}
          />
          <span className={styles.marks} aria-hidden="true">
            {yearMarks(dates, 4).map((mark) => <i key={mark.year} style={{ left: `${(mark.index / last) * 100}%` }}>{mark.year}</i>)}
          </span>
        </div>
        <button type="button" className={styles.step} aria-label="Later date" disabled={index === last} onClick={() => choose(index + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

/** The date of the list in force on `date`: the last one not after it, or the first. */
export function dateInForce(dates: readonly InstrumentDate[], date: InstrumentDate): InstrumentDate | undefined {
  return dates.findLast((item) => timeOf(item) <= timeOf(date)) ?? dates[0]
}
