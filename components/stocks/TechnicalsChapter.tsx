'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { hasAverages, type TechnicalHistory, type TechnicalReadings, type TechnicalTimeframe } from '@/lib/technical-readings'
import TechnicalHistoryPanel, { drawnFor } from './TechnicalHistoryPanel'
import { AveragesBoard, differenceRows, pastOf, priceUnit, pricesThrough, rangeOf, ReadingList, scaledRows, UNIT } from './TechnicalReadings'
import styles from './TechnicalReadings.module.css'

const TIMEFRAMES: TechnicalTimeframe[] = ['1D', '1W', '1M']
/** What the bar at the top of the page may cover, and room to breathe. */
const HEADER = 108
/** The lines of the section, each with what it says: the history never cuts through one. */
const LINES = '#signals :is([data-technical-board] tbody tr, [data-technical-list] > li)'

const rowOf = (key: string | null) => (key ? document.querySelector<HTMLElement>(`#signals [data-technical-key="${key}"]`) : null)

/** The lines of the averages leave the stem once, when the reader gets to them; if they are in sight already they stay drawn. */
function useEntrance() {
  useEffect(() => {
    const board = document.querySelector<HTMLElement>('#signals [data-technical-board]')
    if (!board || typeof IntersectionObserver === 'undefined' || board.getBoundingClientRect().top < window.innerHeight) return
    board.dataset.entrance = 'waits'
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      board.dataset.entrance = 'plays'
      observer.disconnect()
    }, { rootMargin: '0px 0px -20% 0px' })
    observer.observe(board)
    return () => { observer.disconnect(); delete board.dataset.entrance }
  }, [])
}

/**
 * The history is drawn far from its row in the document, so the keyboard goes from one to the
 * other: Tab on the pressed row reaches the chart, the next Tab the row after it, Shift and Tab the
 * row itself, and Escape closes.
 */
function useHistoryKeys(open: string | null, panel: RefObject<HTMLDivElement | null>, settle: () => void, close: () => void) {
  /** The row the chart was reached from. */
  const from = useRef<string | null>(null)
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      const here = event.target as HTMLElement, section = here.closest('#signals'), row = rowOf(open)
      // A missing mark closes its own tip with Escape.
      if (event.key === 'Escape' && section && !here.closest('[data-missing-value]')) return close()
      const chart = panel.current?.querySelector<HTMLElement>('[role="slider"]')
      if (event.key !== 'Tab' || !section || !row || !chart) return
      if (here === row && !event.shiftKey) {
        from.current = open
        event.preventDefault()
        chart.focus({ preventScroll: true })
        return
      }
      // The browser brings the next stop into view; a page still moving to the pressed row would undo it.
      settle()
      if (here === chart && from.current === open) {
        from.current = null
        const stops = [...section.querySelectorAll<HTMLElement>('button, a[href]')].filter((stop) => !panel.current?.contains(stop))
        const next = event.shiftKey ? row : stops[stops.indexOf(row) + 1]
        if (!next) return
        event.preventDefault()
        next.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
}

/**
 * The Technicals of a company: the last close and its averages as one drawing, beside it the
 * readings on their scales, and the history of whichever row is pressed. Nothing is chosen for
 * the reader: the history opens on a press, stays beside what was pressed, and closes on another.
 *
 * Usage: `<TechnicalsChapter history={history} readings={readings} timeframe="1D" … />`
 */
export default function TechnicalsChapter({ history, readings, timeframe, onTimeframe, currency, through, weekly, olderWeekly, failed, unavailable, children }: {
  history: TechnicalHistory
  readings: TechnicalReadings
  timeframe: TechnicalTimeframe
  onTimeframe: (timeframe: TechnicalTimeframe) => void
  currency: string | null
  through: string | null
  weekly: boolean
  /** Prices older than a year came by the week. */
  olderWeekly: boolean
  /** The prices did not load, which is not a short history. */
  failed: boolean
  /** Takes the place of the averages when the history is too short for them. */
  unavailable: ReactNode
  /** Under the readings: a notice, a way on. */
  children?: ReactNode
}) {
  const [chosen, setChosen] = useState<string | null>(null)
  const area = useRef<HTMLDivElement>(null), { runtime, reducedMotion } = useScrollRuntime()
  const drawnHere = hasAverages(readings), unit = UNIT[timeframe]
  const { money, scaled, differences, past } = useMemo(() => {
    const money = priceUnit(readings, currency)
    return { money, scaled: scaledRows(history, timeframe), differences: differenceRows(history, timeframe, money), past: pastOf(history, timeframe) }
  }, [history, readings, timeframe, currency])
  const drawn = useMemo(() => drawnFor(chosen, history, timeframe, [...scaled, ...differences]), [chosen, history, timeframe, scaled, differences])
  const choose = (key: string) => setChosen((now) => (now === key ? null : key))
  const close = () => { rowOf(chosen)?.focus({ preventScroll: true }); setChosen(null) }

  // The row that was pressed stays in sight: the page moves only as far as the history covers it.
  const open = drawn ? chosen : null
  useLayoutEffect(() => {
    // The history rises into its place, which is its holder's: measured there, the rise moves nothing.
    const row = rowOf(open), dock = area.current?.closest('[data-chapter-dock]'), grid = dock?.closest<HTMLElement>('[data-has-dock]')
    if (!row || !dock || !grid) return
    const at = (row.closest('tr') ?? row).getBoundingClientRect(), over = dock.getBoundingClientRect(), edge = window.innerHeight - over.height
    const under = (line: DOMRect) => line.right > over.left && line.left < over.right
    const covered = under(at) && over.top <= at.bottom ? at.bottom - edge : 0
    const move = Math.max(0, Math.min(Math.max(covered, over.bottom - window.innerHeight), at.top - HEADER))
    // Its edge falls between two lines, never through one.
    const between = [...document.querySelectorAll(LINES)].map((line) => line.getBoundingClientRect()).filter(under)
      .flatMap((line) => [line.top - move, line.bottom - move]).filter((end) => Math.abs(end - edge) <= 32).sort((a, b) => Math.abs(a - edge) - Math.abs(b - edge))[0]
    if (move > 1) runtime.scrollTo(window.scrollY + move, { smooth: !reducedMotion })
    if (between === undefined) return
    grid.style.setProperty('--chapter-dock', `${Math.round(window.innerHeight - between)}px`)
    return () => { grid.style.removeProperty('--chapter-dock') }
  }, [open, timeframe, runtime, reducedMotion])
  useHistoryKeys(open, area, () => runtime.scrollTo(window.scrollY, { smooth: false }), close)
  useEntrance()

  const choice = { chosen: open, onChoose: choose }
  // Said once, for both cards.
  const usual = [...scaled, ...(drawnHere ? differences : [])].some((row) => row.now !== null && rangeOf(row)) ? `Usual range: 8 ${unit}s in 10, ${past}` : undefined
  const date = pricesThrough({ through, weekly })
  return (
    <ResearchChapter
      id="signals"
      label="Technicals"
      drawing="wide"
      actions={<SegmentedControl options={TIMEFRAMES} value={timeframe} onChange={onTimeframe} ariaLabel="Technical timeframe" analyticsId="ticker_technical_timeframe" />}
      aside={(
        <>
          <div className={styles.side}><ChapterCard title="Key readings" meta={`14 ${unit}s`}>
            <div data-key-readings="">
              <ReadingList label="Key readings" rows={scaled} ends={['0', '100']} usual={usual} failed={failed} {...choice} />
            </div>
            {!drawnHere && date ? <p className={styles.through}>{weekly ? date : `Prices to ${date}`}</p> : null}
            {children}
          </ChapterCard></div>
          {drawnHere ? (
            <div className={styles.side}><ChapterCard title="Differences" meta={past}>
              <ReadingList label="Differences" rows={differences} ends={['Lowest', 'Highest']} failed={failed} {...choice} />
            </ChapterCard></div>
          ) : null}
        </>
      )}
      dock={drawn ? (
        <div ref={area} className={styles.dock}>
          <TechnicalHistoryPanel key={`${open}-${timeframe}`} history={history} timeframe={timeframe} drawn={drawn} money={money} onClose={close} />
        </div>
      ) : null}
    >
      {drawnHere ? <AveragesBoard history={history} readings={readings} timeframe={timeframe} currency={currency} through={through} weekly={weekly} olderWeekly={olderWeekly} failed={failed} {...choice} /> : unavailable}
    </ResearchChapter>
  )
}
