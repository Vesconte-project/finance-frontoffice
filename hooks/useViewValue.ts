'use client'

import { useSearchParams } from 'next/navigation'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { viewValue, type ViewChoice } from '@/lib/view-params'

/** What the reader chose in the band (`ViewControls`), read by a block of the page. Needs a `Suspense` around it. */
export function useViewValue(choice: ViewChoice): string {
  const searchParams = useSearchParams()
  return viewValue(choice, searchParams?.get(choice.param))
}

/** The same for the reader's currency: theirs when the page has figures in it, else the page's own. */
export function useReaderCurrency(own: string, known: readonly string[]): string {
  const asked = useDisplayCurrencyParam()
  return asked && known.includes(asked) ? asked : own
}
