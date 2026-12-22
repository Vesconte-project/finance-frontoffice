'use client'

import { createContext, useContext, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { displayCurrencyCode } from '@/lib/display-currency'
import { offeredIn, viewValue, type PageViews, type ViewChoice } from '@/lib/view-params'

/** The page-wide choices of the tab the reader is on, from `OfferedChoices`. Null outside an instrument page. */
export const OfferedViews = createContext<PageViews | null>(null)

/** The address as this tab reads it: only the choices its band offers. Needs a `Suspense` around it. */
export function useViewParams(): { get(name: string): string | null } | null {
  const searchParams = useSearchParams(), views = useContext(OfferedViews)
  return useMemo(() => (views ? offeredIn(views, searchParams) : searchParams), [views, searchParams])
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
