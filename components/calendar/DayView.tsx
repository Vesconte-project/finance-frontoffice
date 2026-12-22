'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import DayConstellation from '@/components/calendar/DayConstellation'
import { CompanyRow, EventMark, KindMark, Releases, StarMark } from '@/components/calendar/EventParts'
import { dayGroups, firstOfGroups, KIND_LABEL, tickerIsNumber, type BoardDay, type BoardEvent, type BoardGroup } from '@/lib/calendar-board'
import { daySky } from '@/lib/calendar-sky'
import { formatDayMonth, formatWeekday, formatWeekdayDay } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

const ROWS = 8
const SWIPE = 50

const companyHref = (event: BoardEvent) => `/stocks/${encodeURIComponent(event.symbol ?? '')}/events`

function GroupTitle({ group }: { group: BoardGroup }) {
  return group.label ? <h3>{group.key === 'own' ? <StarMark /> : null}{group.label}</h3> : null
}

/** What is known of the company chosen, and the way to its page. */
function Detail({ event }: { event: BoardEvent }) {
  return (
    <div className={styles.detail}>
      <span>{KIND_LABEL[event.kind]} · {formatWeekdayDay(event.date)}</span>
      {event.eps ?? event.amount ? <span className={styles.amount}>{event.eps ?? event.amount}</span> : null}
      <Link prefetch={false} href={companyHref(event)}>Open company</Link>
    </div>
  )
}

/** Beside a wide sky: columns of links, and the smallest companies of a long day as tickers. */
function WideList({ groups, lit }: { groups: BoardGroup[]; lit: string | null }) {
  return groups.map((group) => (
    <section key={group.key} className={styles.group}>
      <GroupTitle group={group} />
      {group.compact ? (
        <ul className={styles.tickers}>
          {group.events.map((event) => (
            <li key={event.id}>
              <Link prefetch={false} href={companyHref(event)} title={event.name} aria-label={`${KIND_LABEL[event.kind]}: ${event.name}`}>
                <KindMark kind={event.kind} sector={event.sector} />{tickerIsNumber(event.symbol ?? '') ? event.name : event.symbol}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={styles.columns}>{group.events.map((event) => <li key={event.id}><CompanyRow event={event} lit={event.id === lit} /></li>)}</ul>
      )}
    </section>
  ))
}

/** Under a narrow sky: one company a line, opening in place. */
function NarrowList({ groups, total, lit, onPick }: { groups: BoardGroup[]; total: number; lit: string | null; onPick: (event: BoardEvent) => void }) {
  const [all, setAll] = useState(false)
  const shown = firstOfGroups(groups, all ? Infinity : ROWS, lit)
  return (
    <>
      {shown.map((group) => (
        <section key={group.key} className={styles.group}>
          <GroupTitle group={group} />
          <ul className={styles.lines}>
            {group.events.map((event) => {
              const open = event.id === lit
              const symbol = event.symbol ?? ''
              return (
                <li key={event.id} data-open={open || undefined}>
                  <button type="button" className={styles.row} aria-expanded={open} onClick={() => onPick(event)}>
                    <EventMark event={event} />
                    <span className={styles.name}>{event.name}</span>
                    {event.amount && !open ? <span className={styles.amount}>{event.amount}</span> : null}
                    {event.name !== symbol && !tickerIsNumber(symbol) ? <span className={styles.ticker}>{symbol}</span> : null}
                  </button>
                  {open ? <Detail event={event} /> : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {total > ROWS ? <button type="button" className={styles.textButton} aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${total} companies`}</button> : null}
    </>
  )
}

/**
 * One day: its companies as a constellation, and the same companies as a list in the same
 * order. Mounted per day, so the company chosen on one day is not carried to the next.
 */
export default function DayView({ day, wide, filtered, partial, onClose, onStep, keys }: {
  day: BoardDay
  wide: boolean
  filtered: boolean
  /** Part of the week did not load, so an empty day may only look empty. */
  partial: boolean
  onClose: () => void
  onStep: (by: 1 | -1) => void
  keys: ReactNode
}) {
  const [lit, setLit] = useState<string | null>(null)
  // Two fields at most; the styles show the one that fits the screen.
  const skies = useMemo(() => (wide ? ['column', 'field'] as const : ['band', 'column'] as const).map((shape) => ({ shape, sky: daySky(day, shape) })), [day, wide])
  const groups = useMemo(() => dayGroups(day.companies), [day])
  const chosen = day.companies.find((event) => event.id === lit) ?? null
  const pick = (event: BoardEvent) => setLit(event.id === lit ? null : event.id)
  const total = day.companies.length

  // On a narrow screen the line a circle opens can lie below the fold: it comes into view.
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!lit || wide) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    list.current?.querySelector('li[data-open]')?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [lit, wide])

  const start = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (event: TouchEvent) => {
    start.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null
  }
  const onTouchEnd = (event: TouchEvent) => {
    if (wide || !start.current) return
    const x = event.changedTouches[0].clientX - start.current.x
    const y = event.changedTouches[0].clientY - start.current.y
    start.current = null
    if (Math.abs(x) >= SWIPE && Math.abs(x) > 2 * Math.abs(y)) onStep(x < 0 ? 1 : -1)
  }

  return (
    <div className={styles.dayView} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} data-day={day.date}>
      <header className={styles.dayTitle}>
        <h2 tabIndex={-1} data-day-title="">{formatWeekday(day.date, 'long')}, {formatDayMonth(day.date)}</h2>
        <Releases events={day.releases} />
        <button type="button" className={styles.textButton} onClick={onClose}>Back to week</button>
      </header>
      {total || filtered ? (
        <div className={styles.skySide}>
          {total ? skies.map(({ shape, sky }) => <DayConstellation key={shape} sky={sky} shape={shape} lit={lit} onPick={pick} />) : null}
          {wide && chosen ? (
            <div className={styles.chosen} aria-live="polite">
              <p className={styles.row}><EventMark event={chosen} /><span className={styles.name}>{chosen.name}</span></p>
              <Detail event={chosen} />
            </div>
          ) : null}
          {keys}
        </div>
      ) : null}
      <div ref={list} className={styles.list} data-alone={(total === 0 && !filtered) || undefined}>
        <div className={styles.narrowOnly}><Releases events={day.releases} /></div>
        {total ? (wide ? <WideList groups={groups} lit={lit} /> : <NarrowList groups={groups} total={total} lit={lit} onPick={pick} />)
          : day.releases.length ? null : <p className={styles.none}>{filtered ? 'No match' : partial ? 'Events missing' : 'Nothing scheduled'}</p>}
      </div>
    </div>
  )
}
