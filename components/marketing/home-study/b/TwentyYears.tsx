'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatFullDay } from '@/lib/format-date'
import { useAccountsReading } from './AccountsReading'
import YearReadings from './YearReadings'
import YearRecord, { edgeOf } from './YearRecord'
import YearSplit from './YearSplit'
import { LAST, LINES, UNITS, YEARS, percent, shareOf, type Unit } from './accounts'
import story from './Story.module.css'
import styles from './TwentyYears.module.css'

/** The lead: twenty years of one company on one scale, the year on show opened into where its sales went. */
export default function TwentyYears() {
  const { picked, shown, line, setYear, preview } = useAccountsReading()
  const [unit, setUnit] = useState<Unit>('Amount')
  const year = YEARS[shown]
  const { phrase } = LINES.find((item) => item.key === line)!

  return (
    <section className={story.story} aria-labelledby="b-accounts" data-b-story="accounts">
      <header className={`${story.head} ${styles.head}`}>
        <h2 id="b-accounts" className={story.title}>One company, twenty years</h2>
        <p className={story.lead}>
          <strong className={styles.figure}>{percent(shareOf(year, line))}</strong>
          <span>of Apple’s sales {phrase}<span className={styles.tail}>, fiscal {year.fiscalYear}</span></span>
        </p>
        <div className={styles.choose}>
          <span id="b-fiscal-year" className={styles.label}>Fiscal year</span>
          <div className={styles.stepper} role="group" aria-labelledby="b-fiscal-year">
            <button type="button" aria-label="Year before" disabled={picked === 0} onClick={() => setYear(picked - 1)}><ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" /></button>
            <span aria-live="polite">{year.fiscalYear}</span>
            <button type="button" aria-label="Year after" disabled={picked === LAST} onClick={() => setYear(picked + 1)}><ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" /></button>
          </div>
          <div className={styles.unit}><SegmentedControl options={UNITS} value={unit} onChange={setUnit} ariaLabel="Show amounts or share of sales" /></div>
        </div>
      </header>

      <div className={styles.plot} onPointerLeave={(event) => { if (event.pointerType === 'mouse') preview(null) }}>
        <YearRecord unit={unit} />
        <YearSplit unit={unit} column={edgeOf(shown)} />
        <YearReadings />
      </div>

      <footer className={story.foot}>
        <p className={story.source}>Form {year.form}, filed {formatFullDay(year.filed)} <span>{year.accession}</span></p>
        <Link prefetch={false} href="/stocks/AAPL/financials" className={story.open}>Open Apple’s accounts</Link>
      </footer>
    </section>
  )
}
