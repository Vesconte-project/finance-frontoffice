import Link from 'next/link'
import { Suspense } from 'react'
import CalendarFrame, { type CalendarFrameBase } from '@/components/calendar/CalendarFrame'
import EventCalendar from '@/components/calendar/EventCalendar'
import NextReports from '@/components/calendar/NextReports'
import SectorSelect from '@/components/calendar/SectorSelect'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { boardEvent } from '@/lib/calendar-board'
import { getPublicCalendarRange, getWholeCalendarRange, type CalendarResult } from '@/lib/calendar-events'
import { focusSymbols, resolveCalendarFocus, type CalendarFocus } from '@/lib/calendar-focus'
import { calendarFocus, calendarHref, focusParams, keepCompanies, keepSector, monthBounds, sectorCounts, shiftDay } from '@/lib/calendar-model'
import { getCalendarNames } from '@/lib/calendar-names'
import { getCalendarSectors } from '@/lib/calendar-sectors'
import { marketLimitWait } from '@/lib/market-limit'
import styles from './CalendarWeek.module.css'

export type CalendarQuery = { view?: string; week?: string; month?: string; day?: string; list?: string; around?: string; sector?: string }

/** A week with fewer companies than this also says when the next large ones report. */
const LIGHT_WEEK = 12

function FailedCalendar({ result, signedIn, here }: { result: CalendarResult; signedIn: boolean; here: string }) {
  if (!result.limit) {
    return (
      <StatePrompt
        id="calendar.failed"
        headingLevel="h2"
        actions={(copy) => <RetryButton feedback={false} variant="primary" size="sm" analyticsId="calendar_retry">{copy.primary}</RetryButton>}
      />
    )
  }
  const params = { wait: marketLimitWait(result.limit) }
  if (signedIn) {
    return <StatePrompt id="calendar.limit.plan" params={params} headingLevel="h2" actions={(copy) => <Link prefetch={false} href="/pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>} />
  }
  const back = encodeURIComponent(here)
  return (
    <StatePrompt
      id="calendar.limit.signed-out"
      params={params}
      headingLevel="h2"
      actions={(copy) => (
        <>
          <Link prefetch={false} href={`/sign-up?redirect_url=${back}`} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="calendar_limit_sign_up" data-analytics-event="auth_start" data-analytics-intent="sign_up">{copy.primary}</Link>
          <Link prefetch={false} href={`/sign-in?redirect_url=${back}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.secondary}</Link>
        </>
      )}
    />
  )
}

/** One line on what the calendar is narrowed to, when that is not plain from the controls. */
function FocusNote({ focus, names, everyone, signUp }: { focus: CalendarFocus; names: Record<string, string>; everyone: string; signUp: string }) {
  if (focus.kind === 'all') return null
  const all = <Link prefetch={false} href={everyone}>Show all companies</Link>
  if (focus.kind === 'watchlist') {
    if (focus.status === 'signed-out') return <p className={styles.note}>Your watchlist opens with a free account. <Link prefetch={false} href={signUp}>Create account</Link> {all}</p>
    if (focus.status === 'unavailable') return <p className={styles.note}>Your watchlist didn’t load. {all}</p>
    return focus.symbols.length === 0 ? <p className={styles.note}>Your watchlist is empty. Add companies with the star on their page. {all}</p> : null
  }
  if (focus.status === 'signed-out') {
    return <p className={styles.note}>Companies related to <strong>{focus.center}</strong> open with a free account. <Link prefetch={false} href={signUp} data-analytics-id="calendar_related_sign_up" data-analytics-event="auth_start" data-analytics-intent="sign_up">Create free account</Link> {all}</p>
  }
  const related = Object.keys(focus.relations).length
  return (
    <p className={styles.note}>
      <strong>{names[focus.center] ?? focus.center}</strong>
      {focus.status === 'ok' ? ` and the ${related} ${related === 1 ? 'company' : 'companies'} whose price moves most with it.` : ' only: its related companies didn’t load.'} {all}
    </p>
  )
}

export default async function CalendarLanding({ frame, query }: { frame: CalendarFrameBase; query: CalendarQuery }) {
  const { view, week, month, thisWeek, category, signedIn } = frame
  const isMonth = view === 'month'
  const focusQuery = calendarFocus(query)
  const range = isMonth ? monthBounds(month) : { start: week, end: shiftDay(week, 6) }
  const [fetched, focus, sectors, watchlist] = await Promise.all([
    // The week is read whole and filtered in the browser; a month is read one type at a time.
    isMonth ? getPublicCalendarRange(range, category) : getWholeCalendarRange(range, 'all'),
    resolveCalendarFocus(focusQuery, signedIn),
    getCalendarSectors(),
    // Signed in, the week marks the reader's own companies whether or not it is narrowed to them.
    signedIn && !isMonth && focusQuery.list !== 'watchlist' ? resolveCalendarFocus({ list: 'watchlist' }, true) : null,
  ])
  const own = focus.kind === 'watchlist' ? focus : watchlist?.kind === 'watchlist' ? watchlist : null

  // A company and those around it are narrowed here, on the server. So is a month's watchlist;
  // in the week the watchlist is a filter over the events already there.
  const kept = focus.kind === 'watchlist' && !isMonth ? null : focusSymbols(focus)
  const companies = keepCompanies(fetched.events, kept)
  const sector = sectors ? focusQuery.sector ?? null : null
  const events = keepSector(companies, sector, sectors)
  const names = await getCalendarNames([...events.flatMap((event) => event.symbol ? [event.symbol] : []), ...(focus.kind === 'around' ? [focus.center] : [])])

  const here = calendarHref({ category, view, week, month, focus: focusQuery })
  const window: Record<string, string> = isMonth ? { view: 'month', month } : { week }
  const note = (
    <FocusNote
      focus={focus}
      names={names}
      everyone={calendarHref({ category, view, week, month, focus: sector ? { sector } : {} })}
      signUp={`/sign-up?redirect_url=${encodeURIComponent(here)}`}
    />
  )
  const missing = fetched.available && (fetched.truncated || fetched.unavailableDomains.length > 0)
  const reporting = events.filter((event) => event.symbol).length

  return (
    <CalendarFrame
      {...frame}
      events={isMonth || !fetched.available ? [] : events.map((event) => boardEvent(event, names, new Set(own?.symbols)))}
      note={note}
      missing={missing ? (isMonth ? 'Some events of this month are missing. Pick a type to see more.' : 'Some events of this week are missing.') : null}
      region={sectors && fetched.available ? (
        <SectorSelect
          className={styles.region}
          action={calendarHref({ category, view })}
          hidden={{ ...window, ...focusParams({ ...focusQuery, sector: undefined }) }}
          sectors={sectorCounts(companies, sectors)}
          value={sector}
        />
      ) : null}
      failed={fetched.available ? null : <FailedCalendar result={fetched} signedIn={signedIn} here={here} />}
      after={!isMonth && fetched.available && !kept && !sector && week >= thisWeek && reporting < LIGHT_WEEK ? <Suspense fallback={null}><NextReports week={week} /></Suspense> : null}
    >
      {isMonth && fetched.available ? (
        <EventCalendar
          bare
          month={month}
          selectedDay={query.day}
          category={category}
          events={events}
          names={names}
          scope="global"
          basePath="/calendar"
          extraParams={{ view: 'month', ...focusParams(focusQuery) }}
          available
        />
      ) : null}
    </CalendarFrame>
  )
}
