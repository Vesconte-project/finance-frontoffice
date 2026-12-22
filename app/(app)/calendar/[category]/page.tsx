import { notFound, redirect } from 'next/navigation'
import CalendarStage from '@/components/calendar/CalendarStage'
import type { CalendarQuery } from '@/components/calendar/CalendarLanding'
import type { CalendarCategory } from '@/lib/calendar-model'

export const dynamic = 'force-dynamic'

const categories = new Set<CalendarCategory>(['earnings', 'dividends', 'macro'])

export default async function CalendarCategoryPage({ params, searchParams }: {
  params: Promise<{ category: string }>
  searchParams: Promise<CalendarQuery>
}) {
  const [{ category }, query] = await Promise.all([params, searchParams])
  // Holidays never had a source; the address it once had opens the calendar.
  if (category === 'holidays') redirect('/calendar')
  if (!categories.has(category as CalendarCategory)) notFound()
  return <CalendarStage category={category as CalendarCategory} query={query} />
}
