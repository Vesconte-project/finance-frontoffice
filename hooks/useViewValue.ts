'use client'

import { createContext, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { useHeard, type News } from '@/hooks/useNews'
import { displayCurrencyCode } from '@/lib/display-currency'
import { heldIn, viewValue, type TabChoices, type ViewChoice } from '@/lib/view-params'

/** The page-wide choices of the page, by tab, from `OfferedChoices`. Null outside an instrument page. */
export const PageChoices = createContext<News<TabChoices> | null>(null)

/** The address as the page reads it, the same on every tab (`heldIn`). Needs a `Suspense` around it. */
export function useViewParams(): { get(name: string): string | null } | null {
  const searchParams = useSearchParams(), choices = useHeard(PageChoices)
  return useMemo(() => (choices ? heldIn(choices, searchParams) : searchParams), [choices, searchParams])
}

/** What the reader chose in the band (`ViewControls`), read by a block of the page. Needs a `Suspense` around it. */
export function useViewValue(choice: ViewChoice): string {
  return viewValue(choice, useViewParams()?.get(choice.param))
}

/** The same for the reader's currency: theirs when the page has figures in it, else the page's own. */
export function useReaderCurrency(own: string, known: readonly string[]): string {
  const asked = displayCurrencyCode(useViewParams()?.get('currency') ?? null)
  return asked && known.includes(asked) ? asked : own
}
