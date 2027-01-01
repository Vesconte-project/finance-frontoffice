'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState, useTransition, type ReactNode } from 'react'
import CalendarHead from '@/components/calendar/CalendarHead'
import SectorKeys from '@/components/calendar/SectorKeys'
import WeekBoard, { WeekSkeleton } from '@/components/calendar/WeekBoard'
import Button from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { useReaderDay } from '@/hooks/useNow'
import { boardDays, countKinds, filterDays, namedCompany, type BoardEvent, type BoardKind } from '@/lib/calendar-board'
import { calendarFocus, calendarHorizon, calendarHref, humanWeek, shiftDay, shiftMonth, weekStart, type CalendarCategory, type CalendarFocusQuery, type CalendarView, type SectorKey } from '@/lib/calendar-model'
import { formatMonth } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

export type CalendarFrameBase = {
  view: CalendarView
  /** The Monday of the week shown. */
  week: string
  month: string
  /** The week of an address that names none. */
  thisWeek: string
  /** What the server took the reader's day to be. */
  today: string
  category: CalendarCategory
  signedIn: boolean
}

type CalendarFrameProps = CalendarFrameBase & {
  /** The week's events; null while they are on their way. */
  events: BoardEvent[] | null
  /** The reader's watchlist, as read for this page; null when it was not asked for. */
  watchlist?: 'ok' | 'empty' | 'unavailable' | null
  /** Whether any company here has a sector: without one the colours name nothing. */
  sectors?: boolean
  /** The month's filters leave nothing in it. */
  emptyMonth?: boolean
  note?: ReactNode
  /** One sentence when the read is known to be incomplete. */
  missing?: string | null
  /** The types that did not load, so that none of them is counted as nothing. */
  missingKinds?: CalendarCategory[]
  /** The read was cut short, so any type may lack events. */
  truncated?: boolean
  failed?: ReactNode
  after?: ReactNode
  /** The month's grid. */
  children?: ReactNode
}

type Target = { view: CalendarView; week: string; month: string }

/**
 * A day opened over its week is its own entry in the browser's history, and that entry carries
 * the address under it. Kept there and not in the page, it is gone or back with the entry itself.
 */
type DayEntry = { openedFrom?: string }
const openedFrom = () => (window.history.state as DayEntry | null)?.openedFrom

const KINDS = new Set<string>(['earnings', 'dividends', 'macro'])

/**
 * The calendar's controls and the window under them. Moving to another week or month is a
 * navigation, and its name and an empty frame show at once; the type, the watchlist and the
 * open day only filter what is already here, and live in the address so that a link or the
 * back button returns to the same view.
 */
export default function CalendarFrame({ view, week, month, thisWeek, today, signedIn, events, watchlist = null, sectors = true, emptyMonth = false, note, missing, missingKinds = [], truncated = false, failed, after, children }: CalendarFrameProps) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const [moving, startMoving] = useTransition()
  const [asked, setAsked] = useState<Target & { kind: BoardKind; focus: CalendarFocusQuery } | null>(null)
  // Where the reader is going, with all that was chosen on the way: each choice is added to it.
  const target = moving ? asked : null
  const [find, setFind] = useState('')

  const segment = pathname.split('/')[2] ?? ''
  const kind: BoardKind = target?.kind ?? (KINDS.has(segment) ? segment as BoardKind : 'all')
  const drawnFocus = useMemo(() => calendarFocus({ list: search.get('list'), around: search.get('around'), sector: search.get('sector') }), [search])
  const focus = target?.focus ?? drawnFocus
  const own = signedIn && focus.list === 'watchlist'
  // A list that did not load, or is empty, narrows nothing: the note says why.
  const ownOnly = own && watchlist !== 'unavailable' && watchlist !== 'empty'
  const openDay = search.get('day')
  const sector = sectors ? focus.sector ?? null : null
  const inSector = focus.sector ? { sector: focus.sector } : {}

  const shown: Target = target ?? { view, week, month }
  const isMonth = shown.view === 'month'
  const loading = events === null || moving

  const days = useMemo(() => events && view === 'week' ? boardDays(week, events) : null, [events, view, week])
  const visible = useMemo(() => days && filterDays(days, { kind, own: ownOnly, find, sector }), [days, kind, ownOnly, find, sector])
  // Each type counts what pressing it would show, under the other filters.
  const counts = useMemo(() => {
    if (!days || failed) return null
    const counted: Partial<Record<BoardKind, number>> = countKinds(filterDays(days, { kind: 'all', own: ownOnly, find, sector }))
    for (const missed of missingKinds) delete counted[missed]
    return counted
  }, [days, failed, ownOnly, find, sector, missingKinds])

  const hrefTo = (to: Target, overrides: { kind?: BoardKind; focus?: CalendarFocusQuery } = {}) => calendarHref({
    category: overrides.kind ?? kind,
    view: to.view,
    week: to.view === 'week' && to.week !== thisWeek ? to.week : null,
    month: to.month,
    focus: overrides.focus ?? focus,
  })
  const move = ({ view, week, month }: Target, overrides: { kind?: BoardKind; focus?: CalendarFocusQuery } = {}) => {
    const to = { view, week, month, kind, focus, ...overrides }
    setAsked(to)
    startMoving(() => router.push(hrefTo(to, overrides), { scroll: false }))
  }
  /** The view of the week already here, written in the address without a request. */
  const show = (next: { kind?: BoardKind; own?: boolean; sector?: SectorKey | null; day?: string | null }, step = false) => {
    const within = next.sector === undefined ? inSector : next.sector ? { sector: next.sector } : {}
    const address: Parameters<typeof calendarHref>[0] = {
      category: next.kind ?? kind,
      view: 'week',
      week: week !== thisWeek ? week : null,
      day: next.day === undefined ? openDay : next.day,
      focus: (next.own ?? own) ? { ...within, list: 'watchlist' } : { ...within, ...(focus.around ? { around: focus.around } : {}) },
    }
    const href = calendarHref(address)
    if (step) {
      window.history.pushState({ openedFrom: calendarHref({ ...address, day: null }) } satisfies DayEntry, '', href)
      return
    }
    // Closing the day undoes the step that opened it, unless the filters moved on in between.
    const under = openedFrom()
    if (next.day === null && under === href) window.history.back()
    else window.history.replaceState(address.day && under ? { openedFrom: under } satisfies DayEntry : null, '', href)
  }

  const readerDay = useReaderDay() ?? today, currentWeek = weekStart(readerDay)
  const here: Target = { view, week, month }
  const { firstWeek, lastWeek, firstMonth, lastMonth } = calendarHorizon(today)
  /** A step the calendar has. */
  const within = (to: Target) => to.view === 'month'
    ? to.month >= firstMonth && to.month <= lastMonth ? to : null
    : to.week >= firstWeek && to.week <= lastWeek ? to : null
  const steps: { unit: string; previous: Target | null; next: Target | null; current: Target | null } = isMonth
    ? { unit: 'month', previous: within({ ...shown, month: shiftMonth(shown.month, -1) }), next: within({ ...shown, month: shiftMonth(shown.month, 1) }), current: shown.month === readerDay.slice(0, 7) ? null : { ...shown, month: readerDay.slice(0, 7) } }
    : { unit: 'week', previous: within({ ...shown, week: shiftDay(shown.week, -7) }), next: within({ ...shown, week: shiftDay(shown.week, 7) }), current: shown.week === currentWeek ? null : { ...shown, week: currentWeek } }

  const link = (to: Target | null) => to ? { href: hrefTo(to), go: () => move(to) } : null
  const related = signedIn && days ? namedCompany(days, find) : null
  // Whether what the filters ask for may be incomplete: a type that did not load, or a read cut short.
  const partial = truncated || (kind === 'all' ? missingKinds.length > 0 : missingKinds.includes(kind))
  // What pays nobody yet is not known, which is not the same as none.
  const dividendsAhead = kind === 'dividends' && (isMonth ? shown.month >= today.slice(0, 7) : shiftDay(shown.week, 6) >= today)
  const filtered = kind !== 'all' || ownOnly || sector !== null || find.trim() !== ''
  const empty = (date: string) => (partial ? 'Events missing' : dividendsAhead && date >= today ? 'Not known yet' : filtered ? 'No match' : 'Nothing we know of')
  const nothing = visible !== null && !visible.some((day) => day.companies.length + day.releases.length > 0)

  return (
    <div className={styles.page}>
      <div className={styles.band} data-rankings-band="">
        <CalendarHead
          label={isMonth ? formatMonth(shown.month) ?? shown.month : humanWeek(shown.week, today)}
          view={shown.view}
          onView={(next) => {
            if (next === shown.view) return
            move(next === 'month'
              // The month of the day in view; a week across two months belongs to its Thursday's.
              ? { ...shown, view: 'month', month: (openDay ?? (shown.week === currentWeek ? readerDay : shiftDay(shown.week, 3))).slice(0, 7) }
              : { ...shown, view: 'week', week: shown.month === readerDay.slice(0, 7) ? currentWeek : weekStart(`${shown.month}-01`) })
          }}
          unit={steps.unit}
          previous={link(steps.previous)}
          next={link(steps.next)}
          current={link(steps.current)}
          kind={kind}
          counts={loading ? null : counts}
          onKind={(next) => view === 'week' && !moving ? show({ kind: next }) : move(shown, { kind: next })}
          own={signedIn ? own : null}
          onOwn={() => {
            // Around one company the server sent only that group, so the list needs a new read.
            if (view === 'week' && !moving && !focus.around) show({ own: !own })
            else move(shown, { focus: own ? inSector : { ...inSector, list: 'watchlist' } })
          }}
          find={isMonth || failed ? null : find}
          onFind={setFind}
          related={related && related !== focus.around ? {
            symbol: related,
            go: () => {
              setFind('')
              move(here, { focus: { around: related } })
            },
          } : null}
        />
        {isMonth && sectors ? <SectorKeys sector={sector} onSector={(next) => move(shown, { focus: { ...focus, sector: next ?? undefined } })} /> : null}
        {note}
        {own && watchlist === 'unavailable' ? <p className={styles.note}>Your watchlist didn’t load. Every company is shown.</p> : null}
        {own && watchlist === 'empty' ? <p className={styles.note}>Your watchlist is empty. Add companies with the star on their page.</p> : null}
      </div>

      <section className={styles.calendar} aria-label="Event calendar" aria-busy={loading || undefined}>
        {loading ? (
          isMonth ? <MonthSkeleton /> : <WeekSkeleton week={shown.week} />
        ) : failed ?? (
          <>
            {missing ? <p className={styles.note}>{missing}</p> : null}
            {dividendsAhead ? <p className={styles.note}>We only have dividends once they start.</p> : null}
            {emptyMonth && !missing ? (
              <StatePrompt
                id="calendar.no-event"
                headingLevel="h2"
                actions={(copy) => <Button variant="primary" size="sm" onClick={() => move(shown, { kind: 'all', focus: {} })}>{copy.primary}</Button>}
              />
            ) : children}
            {visible && nothing && !partial && (find || ownOnly || sector) ? (
              <StatePrompt
                id={kind !== 'all' ? 'calendar.no-event' : find || sector ? 'calendar.no-match' : 'calendar.watchlist.none'}
                headingLevel="h2"
                actions={(copy) => <Button variant="primary" size="sm" onClick={() => { setFind(''); show({ kind: 'all', own: (find || sector) && kind === 'all' ? own : false, sector: null }) }}>{copy.primary}</Button>}
              />
            ) : visible ? (
              <WeekBoard
                days={visible}
                today={today}
                filtered={filtered}
                partial={partial}
                empty={empty}
                day={visible.some((item) => item.date === openDay) ? openDay : null}
                onDay={(day, step) => show({ day }, step)}
                keys={sectors && kind !== 'macro' ? <SectorKeys sector={sector} onSector={(next) => show({ sector: next })} /> : null}
              />
            ) : null}
            {/* The next large reports answer for everyone, not for what the reader narrowed to. */}
            {(kind === 'all' || kind === 'earnings') && !ownOnly && !sector && !find ? after : null}
          </>
        )}
      </section>
    </div>
  )
}

function MonthSkeleton() {
  return (
    <div className={styles.monthSkeleton} aria-hidden="true">
      {Array.from({ length: 25 }, (_, index) => <span key={index} />)}
    </div>
  )
}
