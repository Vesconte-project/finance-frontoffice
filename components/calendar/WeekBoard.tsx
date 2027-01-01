'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import DayView from '@/components/calendar/DayView'
import { CompanyRow, ReleaseMark, Releases } from '@/components/calendar/EventParts'
import { Miniature, SkeletonSky } from '@/components/calendar/Sky'
import { useReaderDay } from '@/hooks/useNow'
import { openingDay, type BoardDay, type BoardEvent } from '@/lib/calendar-board'
import { humanDate, weekDays } from '@/lib/calendar-model'
import { miniatures } from '@/lib/calendar-sky'
import { formatWeekday } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

const WIDE = '(min-width: 1024px)'

function subscribe(change: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}

/** Whether the five days fit side by side. The server answers no; the layout itself is CSS. */
function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false)
}

const COLUMN_ROWS = 9
/** Rows past this one give way on a short screen, so the week stays in one view. */
const SHORT_ROWS = 7

const isWeekend = (index: number) => index > 4

function Column({ day, empty, onOpen }: { day: BoardDay; empty: string; onOpen: (event?: BoardEvent) => void }) {
  const { companies, releases } = day
  const rows = companies.slice(0, Math.max(3, COLUMN_ROWS - Math.ceil(releases.length * 0.9)))
  const own = rows.filter((event) => event.own)
  const rest = rows.filter((event) => !event.own)
  const list = (events: BoardEvent[], from: number) => events.length ? (
    <ul>{events.map((event, index) => <li key={event.id} data-late={from + index >= SHORT_ROWS || undefined}><CompanyRow event={event} /></li>)}</ul>
  ) : null
  return (
    <div className={styles.body} data-date={day.date}>
      {list(own, 0)}
      {own.length && rest.length ? <hr /> : null}
      {list(rest, own.length)}
      {companies.length + releases.length === 0 ? <p className={styles.none}>{empty}</p> : null}
      <div className={styles.foot}>
        <Releases events={releases} onOpen={onOpen} />
        {companies.length > rows.length || rows.length > SHORT_ROWS ? (
          <button type="button" className={styles.textButton} data-only-short={companies.length === rows.length || undefined} onClick={() => onOpen()} data-analytics-id="calendar_show_all">
            Show all {companies.length}
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** On a wide screen the reader's own day says `Today` in place of its name. */
function DayHead({ date }: { date: string }) {
  return (
    <span className={styles.when}>
      <span className={styles.weekday}><span className={styles.dayName}>{formatWeekday(date)}</span><span className={styles.todayName}>Today</span></span>
      <time dateTime={date}>{Number(date.slice(8))}</time>
    </span>
  )
}

/**
 * The week. On a wide screen five days stand side by side and one of them opens in place; on a
 * narrow one the days are a strip that chooses the day under it. The days are the same buttons
 * in both, each with its miniature, all on one scale.
 */
export default function WeekBoard({ days, today, filtered, partial, empty, day, onDay, keys }: {
  days: BoardDay[]
  /** The day that a narrow screen opens on, when the week has it. */
  today: string
  filtered: boolean
  /** Part of the week did not load, so an empty day may only look empty. */
  partial: boolean
  /** What a day without events says. */
  empty: (date: string) => string
  /** The day in the address: open on a wide screen, chosen on a narrow one. */
  day: string | null
  /** `step` when the reader opened a day over the week, so that the browser's back returns to it. */
  onDay: (day: string | null, step?: boolean) => void
  /** What the colours mean: under the open day's constellation, else under the week. */
  keys: ReactNode
}) {
  const wide = useWide(), readerDay = useReaderDay()
  /** The release or the meeting whose name opened the day. */
  const [opened, setOpened] = useState<string | null>(null)
  const strip = useMemo(() => days.filter((item, index) => !isWeekend(index) || item.companies.length + item.releases.length > 0 || item.date === day), [days, day])
  const small = useMemo(() => miniatures(strip, 'small'), [strip])
  const large = useMemo(() => miniatures(strip, 'large'), [strip])

  const has = (item: BoardDay | undefined) => Boolean(item && item.companies.length + item.releases.length)
  const asked = day ?? openingDay(strip, today)
  // A filter that empties the chosen day moves to the first day it does not.
  const chosen = filtered && !has(strip.find((item) => item.date === asked)) ? strip.find(has)?.date ?? asked : asked
  const open = wide ? strip.find((item) => item.date === day) ?? null : strip.find((item) => item.date === chosen) ?? strip[0]
  const weekend = strip.filter((item) => isWeekend((new Date(`${item.date}T12:00:00Z`).getUTCDay() + 6) % 7) && has(item))

  // The button that opened or closed a day goes with it, so the keyboard is handed on.
  const board = useRef<HTMLDivElement>(null)
  const title = useRef(false)
  const before = useRef(day)
  useEffect(() => {
    const closed = before.current
    before.current = day
    if (title.current) board.current?.querySelector<HTMLElement>('[data-day-title]')?.focus({ preventScroll: true })
    // Closed by its button, by Escape or by the browser's back: the day's own button, wherever it now stands.
    else if (wide && closed && !day && document.activeElement === document.body) {
      const heads = board.current?.parentElement?.querySelectorAll<HTMLElement>(`button[data-date="${closed}"]`) ?? []
      for (const head of heads) if (head.offsetParent) head.focus({ preventScroll: true })
    }
    title.current = false
  }, [day, wide])
  const openDay = (date: string, event?: BoardEvent) => {
    setOpened(event?.id ?? null)
    title.current = wide
    onDay(date, wide)
  }
  const close = () => onDay(null)
  // A circle takes no focus, so Escape is heard on the page while a day is open. It is heard
  // first, while a dialog or a header menu it also closes still shows that it is open.
  useEffect(() => {
    if (!wide || !day) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('[role="dialog"], dialog[open], header [aria-expanded="true"]')) return
      if (event.target instanceof HTMLInputElement) return
      onDay(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const step = (by: 1 | -1) => {
    const beside = strip[strip.findIndex((item) => item.date === chosen) + by]
    if (beside) onDay(beside.date)
  }

  return (
    <>
      <div ref={board} className={styles.week} data-open={day ? '' : undefined}>
        <div className={styles.heads} role="group" data-one-of="" aria-label="Days of the week" style={{ '--days': strip.length } as CSSProperties}>
          {strip.map((item, index) => {
            const count = item.companies.length + item.releases.length
            const current = wide ? item.date === day : item.date === chosen
            return (
              <button
                key={item.date}
                type="button"
                className={styles.dayHead}
                data-date={item.date}
                data-weekend={weekend.includes(item) || undefined}
                aria-current={item.date === readerDay ? 'date' : undefined}
                aria-pressed={current}
                aria-label={`${humanDate(item.date, true)}${count || !partial ? `, ${count} ${count === 1 ? 'event' : 'events'}` : ''}`}
                onClick={() => {
                  setOpened(null)
                  onDay(wide && current ? null : item.date, wide && !day)
                }}
                data-analytics-id="calendar_day"
              >
                <DayHead date={item.date} />
                {item.releases.length ? <ReleaseMark /> : null}
                <Miniature size="small" paths={small[index]} />
                <Miniature size="large" paths={large[index]} />
              </button>
            )
          })}
        </div>
        {day && wide ? null : (
          <div className={styles.bodies}>
            {strip.filter((item) => !weekend.includes(item)).map((item) => <Column key={item.date} day={item} empty={empty(item.date)} onOpen={(event) => openDay(item.date, event)} />)}
          </div>
        )}
        {open ? <DayView key={open.date} day={open} wide={wide} filtered={filtered} empty={empty(open.date)} opened={opened} onClose={close} onStep={step} keys={keys} /> : null}
      </div>
      {weekend.length ? (
        <div className={styles.weekend} data-open={day ? '' : undefined}>
          {weekend.map((item) => (
            <section key={item.date} aria-label={humanDate(item.date, true)}>
              <h2><button type="button" data-date={item.date} onClick={() => openDay(item.date)}>{formatWeekday(item.date)} {Number(item.date.slice(8))}</button></h2>
              <ul>{item.companies.slice(0, 6).map((event) => <li key={event.id}><CompanyRow event={event} /></li>)}</ul>
              <Releases events={item.releases} onOpen={(event) => openDay(item.date, event)} />
              {item.companies.length > 6 ? <button type="button" className={styles.textButton} onClick={() => openDay(item.date)}>Show all {item.companies.length}</button> : null}
            </section>
          ))}
        </div>
      ) : null}
      {day ? null : <div className={styles.weekKeys}>{keys}</div>}
    </>
  )
}

const WIDTHS = [70, 88, 62, 80, 54, 74]

/** The week's shape while its events are on their way: the real days, and nothing counted. */
export function WeekSkeleton({ week }: { week: string }) {
  const days = weekDays(week).slice(0, 5)
  const rows = <ul>{WIDTHS.map((width) => <li key={width} className={styles.ghostRow}><span style={{ width: `${width}%` }} /></li>)}</ul>
  return (
    <div className={styles.week} data-loading="">
      <div className={styles.heads} style={{ '--days': 5 } as CSSProperties}>
        {days.map((date) => (
          <div key={date} className={styles.dayHead} data-date={date}>
            <DayHead date={date} />
            <SkeletonSky />
          </div>
        ))}
      </div>
      <div className={styles.bodies} aria-hidden="true">{days.map((date) => <div key={date} className={styles.body} data-date={date}>{rows}</div>)}</div>
      <div className={styles.dayView} aria-hidden="true">
        <div className={styles.skySide}><SkeletonSky band /></div>
        <div className={styles.list}>{rows}</div>
      </div>
    </div>
  )
}
