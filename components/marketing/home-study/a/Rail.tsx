'use client'

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { LAST, YEARS, type Line } from './record'
import styles from './Record.module.css'

const KEYS: Record<string, (index: number) => number> = {
  ArrowRight: (index) => index + 1, ArrowUp: (index) => index + 1,
  ArrowLeft: (index) => index - 1, ArrowDown: (index) => index - 1,
  PageUp: (index) => index + 5, PageDown: (index) => index - 5,
  Home: () => 0, End: () => LAST,
}
const within = (at: number) => Math.min(LAST, Math.max(0, at))

/** Twenty years of one line. The chosen year stands in a tab: press a year, or drag the tab along. */
export default function Rail({ index, slide, line, bars, valueOf, share, onRead }: {
  index: number
  /** The tab slides to the year; otherwise it is there at once, as under a pointer that holds it. */
  slide: boolean
  line: Line
  /** Two parts a year, of the tallest bar: the line, and what was kept of it. */
  bars: readonly number[]
  valueOf: (index: number) => string
  share: boolean
  onRead: (at: number, slide?: boolean) => void
}) {
  const track = useRef<HTMLDivElement>(null)
  const touched = useRef<number | null>(null)
  const [held, setHeld] = useState(false)
  const [pointed, setPointed] = useState<number | null>(null)

  /** The year a pointer is over. */
  const at = (event: PointerEvent) => {
    const { left, width } = track.current!.getBoundingClientRect()
    return within(Math.floor(((event.clientX - left) / width) * YEARS.length))
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setPointed(null)
    // A finger may be on its way down the page: it reads a year once it moves along the rail, or lifts.
    if (event.pointerType === 'touch') {
      touched.current = event.clientX
      return
    }
    setHeld(true)
    onRead(at(event))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (touched.current !== null && Math.abs(event.clientX - touched.current) > 6) {
      touched.current = null
      setHeld(true)
    }
    if (held) onRead(at(event), false)
    else if (event.pointerType === 'mouse') setPointed(at(event))
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (held || touched.current !== null) onRead(at(event), !held)
    letGo()
  }
  const letGo = () => {
    touched.current = null
    setHeld(false)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = KEYS[event.key]
    if (!next || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    onRead(within(next(index)))
  }

  const year = YEARS[index].fiscalYear
  return (
    <div className={styles.rail} data-role={line.role}>
      <div className={styles.railHead}>
        <p className={styles.legend}>
          <span><i data-part="whole" />{line.label}{share ? ', % of sales' : ''}</span>
          {line.id === 'sales' ? <span><i data-part="kept" />Net income</span> : null}
        </p>
        <div className={styles.step}>
          <button type="button" aria-label="Year before" disabled={index === 0} onClick={() => onRead(within(index - 1))}><ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" /></button>
          <span aria-hidden="true">{year}</span>
          <button type="button" aria-label="Year after" disabled={index === LAST} onClick={() => onRead(within(index + 1))}><ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" /></button>
        </div>
      </div>
      <div
        ref={track}
        className={styles.track}
        role="slider"
        tabIndex={0}
        aria-label={`${line.label}, fiscal year`}
        aria-valuemin={YEARS[0].fiscalYear}
        aria-valuemax={YEARS[LAST].fiscalYear}
        aria-valuenow={year}
        aria-valuetext={`Fiscal ${year}: ${valueOf(index)}`}
        data-held={held ? '' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={letGo}
        onPointerLeave={() => setPointed(null)}
        onKeyDown={onKeyDown}
      >
        <div className={styles.tab} data-slide={slide ? '' : undefined} style={{ '--at': index } as CSSProperties} aria-hidden="true">
          <svg className={styles.shoulder} viewBox="0 0 9 9" data-side="left"><path d="M0,9V8Q8,8 8,0H9V9Z" className={styles.shoulderFill} /><path d="M0,8.5Q8.5,8.5 8.5,0" className={styles.shoulderLine} /></svg>
          <i className={styles.grip} />
          <svg className={styles.shoulder} viewBox="0 0 9 9" data-side="right"><path d="M9,9V8Q1,8 1,0H0V9Z" className={styles.shoulderFill} /><path d="M9,8.5Q0.5,8.5 0.5,0" className={styles.shoulderLine} /></svg>
        </div>
        {YEARS.map(({ fiscalYear }, at) => (
          <div key={fiscalYear} className={styles.year} data-now={at === index ? '' : undefined} data-pointed={at === pointed ? '' : undefined} aria-hidden="true">
            <span className={styles.column}>
              <span className={styles.barValue} style={{ transform: `translate(-50%, ${((1 - bars[at * 2]) * 100).toFixed(2)}cqh)` }}>{valueOf(at)}</span>
              <span className={styles.bar} style={{ transform: `scaleY(${bars[at * 2].toFixed(4)})` }} />
              <span className={styles.kept} style={{ transform: `scaleY(${bars[at * 2 + 1].toFixed(4)})` }} />
            </span>
            <span className={styles.yearName}><b>{String(fiscalYear).slice(0, 2)}</b>{String(fiscalYear).slice(2)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
