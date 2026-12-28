import { headers } from 'next/headers'
import { Suspense } from 'react'
import CalendarFrame from '@/components/calendar/CalendarFrame'
import CalendarLanding, { type CalendarQuery } from '@/components/calendar/CalendarLanding'
import ReaderToday from '@/components/calendar/ReaderToday'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import { isViewerSignedIn } from '@/lib/auth'
import { resolveCalendarWindow, type CalendarCategory } from '@/lib/calendar-model'
import { guessedDay } from '@/lib/reader-day'
import styles from './CalendarWeek.module.css'

/**
 * The calendar's page: the sky and the frame arrive at once, with the week named and its
 * days drawn, and the events follow. The wait is therefore never a blank page.
 */
export default async function CalendarStage({ category, query }: { category: CalendarCategory; query: CalendarQuery }) {
  // The week that opens and the day that a phone opens on. The mark itself is the browser's.
  const today = guessedDay(await headers())
  const shown = resolveCalendarWindow({ ...query, today })
  const signedIn = await isViewerSignedIn()
  const frame = { view: shown.view, week: shown.week, month: shown.month, thisWeek: shown.thisWeek, today, category, signedIn }
  return (
    <div className={styles.stage} data-calendar-stage="">
      <ReaderToday />
      <RankingsUniverse seed="calendar" subject={false} />
      <Suspense fallback={<CalendarFrame {...frame} events={null} />}>
        <CalendarLanding frame={frame} query={query} />
      </Suspense>
    </div>
  )
}
