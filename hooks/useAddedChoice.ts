'use client'

import { useCallback } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useAddressTurn } from '@/hooks/useAddressTurn'
import { addedChoice, queryOf, type Chosen } from '@/lib/added-choice'
import type { Step } from '@/lib/address-turn'

/**
 * For options that are addresses made with the page: `choose` adds the names that one of them chooses to the address that stands, in turn
 * (`lib/address-turn.ts`), so that a choice made while another is on its way keeps it. `from` is the address they were made from, where
 * that is not the one of the page. `wanted`: the address with all that was chosen while a page is on its way.
 */
export function useAddedChoice(from?: string): [wanted: string | null, choose: (chooses: Chosen, href: string, step?: Step) => void] {
  const [wanted, ask] = useAddressTurn(), pathname = usePathname(), drawn = useSearchParams()?.toString() ?? ''
  const base = from === undefined ? drawn : queryOf(from)
  const choose = useCallback((chooses: Chosen, href: string, step: Step = null) => ask((standing) => `${pathname}${addedChoice(standing, { chooses, from: base, to: queryOf(href), drawn })}`, step), [ask, pathname, base, drawn])
  return [wanted, choose]
}
