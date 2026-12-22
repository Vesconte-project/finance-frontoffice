import Link from 'next/link'
import { Suspense } from 'react'
import CalendarFrame, { type CalendarFrameBase } from '@/components/calendar/CalendarFrame'
import MonthBoard from '@/components/calendar/MonthBoard'
import NextReports from '@/components/calendar/NextReports'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { boardEvent } from '@/lib/calendar-board'
import { getWholeCalendarRange, type CalendarResult } from '@/lib/calendar-events'
import { focusSymbols, resolveCalendarFocus, type CalendarFocus } from '@/lib/calendar-focus'
import { CALENDAR_CATEGORIES, calendarFocus, calendarHref, keepCompanies, keepSector, monthBounds, sectorKey, shiftDay } from '@/lib/calendar-model'
import { getCalendarNames } from '@/lib/calendar-names'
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

/** What a read is known to lack, in one sentence. */
function missingText({ missingKinds, truncated }: CalendarResult, period: string): string | null {
  const kinds = CALENDAR_CATEGORIES.flatMap((item) => missingKinds.includes(item.key) ? [item.label] : [])
  if (kinds.length) return `Missing this ${period}: ${kinds.join(', ')}${truncated ? ' and some other events' : ''}.`
  return truncated ? `Some events of this ${period} are missing.` : null
}

/** One line on what the calendar is narrowed to, when that is not plain from the controls. */
function FocusNote({ focus, names, everyone, signUp }: { focus: CalendarFocus; names: Record<string, string>; everyone: string; signUp: string }) {
  if (focus.kind === 'all') return null
  const all = <Link prefetch={false} href={everyone}>Show all companies</Link>
  if (focus.kind === 'watchlist') {
    // Signed in, the frame says it when the list is empty or did not load.
    return focus.status === 'signed-out' ? <p className={styles.note}>Your watchlist opens with a free account. <Link prefetch={false} href={signUp}>Create free account</Link> {all}</p> : null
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
  const [fetched, focus, watchlist] = await Promise.all([
    // The week is read whole and filtered in the browser; a month is read one type at a time.
    isMonth ? getWholeCalendarRange(range, category) : getWholeCalendarRange(range, 'all'),
    resolveCalendarFocus(focusQuery, signedIn),
    // Signed in, the week marks the reader's own companies whether or not it is narrowed to them.
    signedIn && focusQuery.list !== 'watchlist' ? resolveCalendarFocus({ list: 'watchlist' }, true) : null,
  ])
  const own = focus.kind === 'watchlist' ? focus : watchlist?.kind === 'watchlist' ? watchlist : null

  const ownState = own === null || own.status === 'signed-out' ? null : own.status === 'unavailable' ? 'unavailable' : own.symbols.length ? 'ok' : 'empty'

  // A company and those around it are narrowed here, on the server. So is a month's watchlist;
  // in the week the watchlist is a filter over the events already there.
  const kept = focus.kind === 'watchlist' && (!isMonth || ownState !== 'ok') ? null : focusSymbols(focus)
  const companies = keepCompanies(fetched.events, kept)
  // Without a single known sector the colours name nothing, and a filter would only empty the page.
  const sectors = companies.some((event) => sectorKey(event.sector) !== null)
  // A month of releases alone has no company to know it by: a sector asks for none of them.
  const sector = sectors || (isMonth && category === 'macro') ? focusQuery.sector : undefined
  // As in the week, the watchlist asks about companies, so releases step aside.
  const listed = isMonth && focus.kind === 'watchlist' && kept ? companies.filter((event) => event.symbol) : companies
  const events = isMonth ? keepSector(listed, sector) : listed
  const names = await getCalendarNames([...events.flatMap((event) => event.symbol ? [event.symbol] : []), ...(focus.kind === 'around' ? [focus.center] : [])])

  const here = calendarHref({ category, view, week, month, focus: focusQuery })
  const note = (
    <FocusNote
      focus={focus}
      names={names}
      everyone={calendarHref({ category, view, week, month, focus: sector ? { sector } : {} })}
      signUp={`/sign-up?redirect_url=${encodeURIComponent(here)}`}
    />
  )
  const missing = fetched.available ? missingText(fetched, isMonth ? 'month' : 'week') : null
  const board = fetched.available ? events.map((event) => boardEvent(event, names, new Set(own?.symbols))) : []
  const reporting = events.filter((event) => event.symbol).length

  return (
    <CalendarFrame
      {...frame}
      events={isMonth ? [] : board}
      watchlist={ownState}
      sectors={sectors}
      emptyMonth={isMonth && events.length === 0 && (category !== 'all' || kept !== null || sector !== undefined)}
      note={note}
      missing={missing}
      missingKinds={fetched.missingKinds}
      truncated={fetched.truncated}
      failed={fetched.available ? null : <FailedCalendar result={fetched} signedIn={signedIn} here={here} />}
      after={!isMonth && fetched.available && !kept && week >= thisWeek && reporting < LIGHT_WEEK ? <Suspense fallback={null}><NextReports week={week} /></Suspense> : null}
    >
      {isMonth && fetched.available ? (
        <MonthBoard month={month} today={frame.today} category={category} focus={focusQuery} events={board} partial={missing !== null} />
      ) : null}
    </CalendarFrame>
  )
}
