'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { KindMark, StarMark } from '@/components/calendar/EventParts'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { BoardKind } from '@/lib/calendar-board'
import { CALENDAR_CATEGORIES, type CalendarView } from '@/lib/calendar-model'
import styles from './CalendarWeek.module.css'

type Step = { href: string; go: () => void }

/** The step just pressed. A new week may arrive in a new head, and the keyboard keeps its place in it. */
let pressed: { name: string; at: number } | null = null
const PLACE_KEPT = 15_000

const VIEWS = ['week', 'month'] as const
const VIEW_DETAILS = { week: { label: 'Week' }, month: { label: 'Month' } }

type CalendarHeadProps = {
  label: string
  view: CalendarView
  onView: (view: CalendarView) => void
  unit: string
  /** Null past the last day the calendar serves. */
  previous: Step | null
  next: Step | null
  /** Back to the present; null when it is already shown. */
  current: Step | null
  kind: BoardKind
  /** How many events each type shows; null while they load, and a type left out did not load. */
  counts: Partial<Record<BoardKind, number>> | null
  onKind: (kind: BoardKind) => void
  /** Whether the reader's watchlist is the filter; null without an account. */
  own: boolean | null
  onOwn: () => void
  /** The company typed; null where there is nothing to search. */
  find: string | null
  onFind: (value: string) => void
  /** The company the search names, whose related companies can be shown instead. */
  related: { symbol: string; go: () => void } | null
}

/** The window's name and its controls, the same over the week and the month. */
export default function CalendarHead({ label, view, onView, unit, previous, next, current, kind, counts, onKind, own, onOwn, find, onFind, related }: CalendarHeadProps) {
  // On a narrow screen the search opens over the filters, from its icon.
  const [searching, setSearching] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const head = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!pressed || Date.now() - pressed.at > PLACE_KEPT || document.activeElement !== document.body) return
    head.current?.querySelector<HTMLElement>(`[aria-label="${pressed.name}"]`)?.focus({ preventScroll: true })
  }, [])
  const stepLink = (step: Step | null, name: string, content: ReactNode, className?: string) => step ? (
    <Link prefetch={false} href={step.href} className={className} aria-label={name} onNavigate={(event) => { event.preventDefault(); pressed = { name, at: Date.now() }; step.go() }}>{content}</Link>
  ) : <span aria-hidden="true">{content}</span>

  return (
    <>
      <header ref={head} className={styles.head}>
        {/* Where the universe pivots, as the identity node does on a company page; nothing is drawn here. */}
        <span className={styles.pivot} data-rankings-anchor="" aria-hidden="true" />
        <h1 className={styles.range} aria-live="polite">{label}</h1>
        <div className={styles.stepper}>
          {stepLink(previous, `Previous ${unit}`, <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />)}
          {current ? stepLink(current, `This ${unit}`, `This ${unit}`, styles.current) : null}
          {stepLink(next, `Next ${unit}`, <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />)}
        </div>
        <SegmentedControl options={VIEWS} optionDetails={VIEW_DETAILS} value={view} onChange={onView} ariaLabel="Calendar view" className={styles.views} analyticsId="calendar_view" />
      </header>

      <div className={styles.filters} data-searching={searching || undefined}>
        {find !== null ? (
          <button type="button" className={`${styles.chip} ${styles.icon} ${styles.narrowOnly}`} aria-label="Find a company" onClick={() => {
            setSearching(true)
            requestAnimationFrame(() => input.current?.focus())
          }}><Search size={17} strokeWidth={2} aria-hidden="true" /></button>
        ) : null}
        {own !== null ? (
          <button type="button" className={`${styles.chip} ${styles.watchlist}`} aria-pressed={own} aria-label="Watchlist" onClick={onOwn} data-analytics-id="calendar_focus_watchlist"><StarMark /><span className={styles.wideOnly}>Watchlist</span></button>
        ) : null}
        <div className={styles.kinds} role="group" data-one-of="" aria-label="Event type">
          {CALENDAR_CATEGORIES.map((item) => (
            <button key={item.key} type="button" className={styles.chip} aria-pressed={item.key === kind} onClick={() => onKind(item.key)} data-analytics-id="calendar_type" data-analytics-value={item.key}>
              {item.key === 'all' ? null : <KindMark kind={item.key} />}
              {item.key === 'all' ? 'All' : item.label}
              {counts?.[item.key] !== undefined ? <span className={styles.count}>{counts[item.key]}</span> : null}
            </button>
          ))}
        </div>
        {current ? stepLink(current, `This ${unit}`, `This ${unit}`, `${styles.chip} ${styles.present} ${styles.narrowOnly}`) : null}
        {find !== null ? (
          <div className={styles.find}>
            <input
              ref={input}
              type="search"
              value={find}
              placeholder="Find a company"
              aria-label="Find a company"
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              onChange={(event) => onFind(event.currentTarget.value)}
            />
            {related ? <button type="button" className={`${styles.textButton} ${styles.related}`} onClick={related.go} data-analytics-id="calendar_focus_related">Related to {related.symbol}</button> : null}
            <button type="button" className={`${styles.textButton} ${styles.narrowOnly}`} onClick={() => { setSearching(false); onFind('') }}>Cancel</button>
          </div>
        ) : null}
      </div>
    </>
  )
}
