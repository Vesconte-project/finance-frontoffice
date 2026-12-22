'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState, useTransition, type ReactNode } from 'react'
import CalendarHead from '@/components/calendar/CalendarHead'
import SectorKeys from '@/components/calendar/SectorKeys'
import WeekBoard, { WeekSkeleton } from '@/components/calendar/WeekBoard'
import Button from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardDays, countKinds, filterDays, namedCompany, type BoardEvent, type BoardKind } from '@/lib/calendar-board'
import { calendarFocus, calendarHref, humanWeek, shiftDay, shiftMonth, weekStart, type CalendarCategory, type CalendarView, type SectorKey } from '@/lib/calendar-model'
import { formatMonth } from '@/lib/format-date'
import styles from './CalendarWeek.module.css'

export type CalendarFrameBase = {
  view: CalendarView
  /** The Monday of the week shown. */
  week: string
  month: string
  thisWeek: string
  today: string
  category: CalendarCategory
  signedIn: boolean
}

type CalendarFrameProps = CalendarFrameBase & {
  /** The week's events; null while they are on their way. */
  events: BoardEvent[] | null
  note?: ReactNode
  /** One sentence when the read is known to be incomplete. */
  missing?: string | null
  failed?: ReactNode
  after?: ReactNode
  /** The month's grid. */
  children?: ReactNode
}

type Target = { view: CalendarView; week: string; month: string }

const KINDS = new Set<string>(['earnings', 'dividends', 'macro'])

/**
 * The calendar's controls and the window under them. Moving to another week or month is a
 * navigation, and its name and an empty frame show at once; the type, the watchlist and the
 * open day only filter what is already here, and live in the address so that a link or the
 * back button returns to the same view.
 */
export default function CalendarFrame({ view, week, month, thisWeek, today, signedIn, events, note, missing, failed, after, children }: CalendarFrameProps) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const [moving, startMoving] = useTransition()
  const [target, setTarget] = useState<Target | null>(null)
  const [find, setFind] = useState('')

  const segment = pathname.split('/')[2] ?? ''
  const kind: BoardKind = KINDS.has(segment) ? segment as BoardKind : 'all'
  const focus = useMemo(() => calendarFocus({ list: search.get('list'), around: search.get('around'), sector: search.get('sector') }), [search])
  const own = signedIn && focus.list === 'watchlist'
  const openDay = search.get('day')
  const sector = focus.sector ?? null
  const inSector = focus.sector ? { sector: focus.sector } : {}

  const shown = moving && target ? target : { view, week, month }
  const isMonth = shown.view === 'month'
  const loading = events === null || moving

  const days = useMemo(() => events && view === 'week' ? boardDays(week, events) : null, [events, view, week])
  const visible = useMemo(() => days && filterDays(days, { kind, own, find, sector }), [days, kind, own, find, sector])
  const counts = useMemo(() => days && !failed ? countKinds(days) : null, [days, failed])

  const hrefTo = (to: Target, overrides: { kind?: BoardKind; focus?: typeof focus } = {}) => calendarHref({
    category: overrides.kind ?? kind,
    view: to.view,
    week: to.view === 'week' && to.week !== thisWeek ? to.week : null,
    month: to.month,
    focus: overrides.focus ?? focus,
  })
  const move = (to: Target, href = hrefTo(to)) => {
    setTarget(to)
    startMoving(() => router.push(href, { scroll: false }))
  }
  /** The view of the week already here, written in the address without a request. */
  const show = (next: { kind?: BoardKind; own?: boolean; sector?: SectorKey | null; day?: string | null }) => {
    const within = next.sector === undefined ? inSector : next.sector ? { sector: next.sector } : {}
    window.history.replaceState(null, '', calendarHref({
      category: next.kind ?? kind,
      view: 'week',
      week: week !== thisWeek ? week : null,
      day: next.day === undefined ? openDay : next.day,
      focus: (next.own ?? own) ? { ...within, list: 'watchlist' } : { ...within, ...(focus.around ? { around: focus.around } : {}) },
    }))
  }

  const here: Target = { view, week, month }
  const steps: { unit: string; previous: Target; next: Target; current: Target | null } = isMonth
    ? { unit: 'month', previous: { ...shown, month: shiftMonth(shown.month, -1) }, next: { ...shown, month: shiftMonth(shown.month, 1) }, current: shown.month === today.slice(0, 7) ? null : { ...shown, month: today.slice(0, 7) } }
    : { unit: 'week', previous: { ...shown, week: shiftDay(shown.week, -7) }, next: { ...shown, week: shiftDay(shown.week, 7) }, current: shown.week === thisWeek ? null : { ...shown, week: thisWeek } }

  const present = steps.current
  const related = signedIn && days ? namedCompany(days, find) : null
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
              ? { ...shown, view: 'month', month: shown.week.slice(0, 7) }
              : { ...shown, view: 'week', week: shown.month === today.slice(0, 7) ? thisWeek : weekStart(`${shown.month}-01`) })
          }}
          unit={steps.unit}
          previous={{ href: hrefTo(steps.previous), go: () => move(steps.previous) }}
          next={{ href: hrefTo(steps.next), go: () => move(steps.next) }}
          current={present ? { href: hrefTo(present), go: () => move(present) } : null}
          kind={kind}
          counts={loading ? null : counts}
          onKind={(next) => view === 'week' && !moving ? show({ kind: next }) : move(shown, hrefTo(shown, { kind: next }))}
          own={signedIn ? own : null}
          onOwn={() => {
            // Around one company the server sent only that group, so the list needs a new read.
            if (view === 'week' && !moving && !focus.around) show({ own: !own })
            else move(shown, hrefTo(shown, { focus: own ? inSector : { ...inSector, list: 'watchlist' } }))
          }}
          find={isMonth || failed ? null : find}
          onFind={setFind}
          related={related && related !== focus.around ? {
            symbol: related,
            go: () => {
              setFind('')
              move(here, hrefTo(here, { focus: { around: related } }))
            },
          } : null}
        />
        {isMonth ? <SectorKeys sector={sector} onSector={(next) => move(shown, hrefTo(shown, { focus: { ...focus, sector: next ?? undefined } }))} /> : null}
        {note}
      </div>

      <section className={styles.calendar} aria-label="Event calendar" aria-busy={loading || undefined}>
        {loading ? (
          isMonth ? <MonthSkeleton /> : <WeekSkeleton week={shown.week} today={today} />
        ) : failed ?? (
          <>
            {missing ? <p className={styles.note}>{missing}</p> : null}
            {children}
            {visible && nothing && (find || own) ? (
              <StatePrompt
                id={find ? 'calendar.no-match' : 'calendar.watchlist.none'}
                headingLevel="h2"
                actions={(copy) => <Button variant="primary" size="sm" onClick={() => { setFind(''); show({ own: find ? own : false, sector: null }) }}>{copy.primary}</Button>}
              />
            ) : visible ? (
              <WeekBoard
                days={visible}
                today={today}
                filtered={kind !== 'all' || own || sector !== null || find.trim() !== ''}
                day={visible.some((item) => item.date === openDay) ? openDay : null}
                onDay={(day) => show({ day })}
                keys={<SectorKeys sector={sector} onSector={(next) => show({ sector: next })} />}
              />
            ) : null}
            {after}
          </>
        )}
      </section>
    </div>
  )
}

function MonthSkeleton() {
  return (
    <div className={styles.monthSkeleton} aria-hidden="true">
      {Array.from({ length: 35 }, (_, index) => <span key={index} />)}
    </div>
  )
}
