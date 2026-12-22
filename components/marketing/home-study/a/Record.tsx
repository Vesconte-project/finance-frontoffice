'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { formatFullDay } from '@/lib/format-date'
import Flow from './Flow'
import Rail from './Rail'
import Readings from './Readings'
import { AMOUNT, LAST, LINES, SHARE, YEARS, heightsOf, lineOf, money, percent, railOf, shareOf, type LineId, type Unit } from './record'
import { useTween } from './useTween'
import styles from './Record.module.css'

/** Long enough to see a band grow, short enough to follow a finger. */
const MOVE_MS = 280
/** The years run while the panel's top climbs from here, in parts of the screen, to where its title still stands over it. */
const RUN_FROM = 0.54
const RUN_TO = 128

/**
 * Twenty filed years of one company. The rail holds every year of one line; the chosen year is
 * a tab, and its folder opens below: the whole year as a flow, its readings, and the filing it
 * was read from.
 *
 * The instrument comes into view at its first year, and the years run by to the latest with the
 * reader's own scroll, while the drawing is on screen. It never holds the page, and it stops for
 * good at the latest year or at the first touch.
 */
export default function Record() {
  const { runtime } = useScrollRuntime()
  /** The year being read, and whether the tab slides to it (a press, a key) or clicks to it (a run, a drag). */
  const [{ index, slide }, setPlace] = useState({ index: LAST, slide: false })
  const [picked, setLine] = useState<LineId>('sales')
  const [unit, setUnit] = useState<Unit>(AMOUNT)
  // Every year's sales are the whole of its sales; as a share, what is left of them is read.
  const line = unit === SHARE && picked === 'sales' ? 'netIncome' : picked
  const plate = useRef<HTMLDivElement>(null)
  const ran = useRef(false)

  const read = (at: number, slides = true) => {
    ran.current = true
    setPlace((now) => (now.index === at ? now : { index: at, slide: slides }))
  }

  useEffect(() => {
    const element = plate.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const stop = runtime.subscribeScroll(() => {
      if (ran.current) return
      const from = window.innerHeight * RUN_FROM
      const along = Math.min(1, Math.max(0, (from - element.getBoundingClientRect().top) / (from - RUN_TO)))
      if (along === 1) ran.current = true
      const at = Math.round(along * LAST)
      setPlace((now) => (now.index === at ? now : { index: at, slide: false }))
    })
    return () => { stop() }
  }, [runtime])

  const year = YEARS[index]
  const target = useMemo(
    () => [...heightsOf(year, unit), ...LINES.map(({ id }) => shareOf(year, id)), ...railOf(line, unit)],
    [year, unit, line],
  )
  const shown = useTween(target, MOVE_MS)
  const count = LINES.length
  // Only the drawing moves. A figure is always the one that was filed, never one on its way to it.
  const heights = shown.slice(0, count), shares = shown.slice(count, count * 2), bars = shown.slice(count * 2)

  const chosen = lineOf(line)
  const valueIn = (at: number, id: LineId) => (unit === SHARE ? percent(shareOf(YEARS[at], id)) : money(YEARS[at][id]))
  const phrase = unit === SHARE ? `of sales ${chosen.role === 'cost' ? 'went' : 'kept'} ${chosen.share}` : chosen.phrase
  const extra = Math.abs(year.otherIncome)
  const other = `${year.otherIncome < 0 ? 'after' : 'with'} ${unit === SHARE ? percent(extra / year.sales) : money(extra)} other ${year.otherIncome < 0 ? 'expense' : 'income'}`

  return (
    <section className={styles.record} aria-labelledby="record-title">
      <header className={styles.head}>
        <h2 id="record-title" className={styles.title}>Apple’s accounts, as filed</h2>
        <SegmentedControl options={[AMOUNT, SHARE] as const} value={unit} onChange={setUnit} ariaLabel="Unit" analyticsId="home_record_unit" className={styles.switch} />
        <p className={styles.lead}>
          <span className={styles.figure}>{valueIn(index, line)}</span>
          <span className={styles.phrase}>{phrase}, fiscal {year.fiscalYear}</span>
        </p>
      </header>

      {/* The field behind the page opens a company at a press near a dot; it leaves editable regions alone, set or not. */}
      <div ref={plate} className={styles.plate} contentEditable={false}>
        <Rail index={index} slide={slide} line={chosen} bars={bars} valueOf={(at) => valueIn(at, line)} share={unit === SHARE} onRead={read} />
        <div className={styles.folder}>
          <Flow heights={heights} line={line} outlined={index !== LAST && unit === AMOUNT} unit={unit} write={(id) => valueIn(index, id)} other={other} onLine={setLine} />
          <aside className={styles.aside} aria-label={`Fiscal ${year.fiscalYear}`}>
            <Readings year={year} shares={shares} line={line} onLine={setLine} />
            <div className={styles.slip}>
              <dl>
                <div><dt className="sr-only">Filing</dt><dd>Form {year.form}, filed {formatFullDay(year.filed)}</dd></div>
                <div><dt className="sr-only">Accession number</dt><dd>{year.accession}</dd></div>
              </dl>
              <Link prefetch={false} href="/stocks/AAPL/financials" className={styles.link}>Open Apple <span aria-hidden="true">→</span></Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
