'use client'

import { catchError, type ErrorInfo } from 'next/error'
import RouteFailed from '@/components/ui/RouteFailed'

/** What fails in a tab stays in its place: the band and the tabs over it go on. Usage: through `TabPlace`. */
function TabFailed(_: object, { error, retry }: ErrorInfo) {
  return <RouteFailed error={error instanceof Error ? error : new Error(String(error))} unstable_retry={retry} headingLevel="h2" />
}
export default catchError(TabFailed)
