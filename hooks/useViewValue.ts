'use client'

import { useSearchParams } from 'next/navigation'
import { viewValue, type ViewChoice } from '@/lib/view-params'

/** What the reader chose in the band (`ViewControls`), read by a block of the page. Needs a `Suspense` around it. */
export function useViewValue(choice: ViewChoice): string {
  const searchParams = useSearchParams()
  return viewValue(choice, searchParams?.get(choice.param))
}
