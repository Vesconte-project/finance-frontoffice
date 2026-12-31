'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { askInTurn, lookAtAddress, onWanted, takeTurns, wantedAddress } from '@/lib/address-turn'

const none = () => null

/**
 * Asks for the page again with some of its address changed, one page at a time (`lib/address-turn.ts`). `wanted` is the address
 * with all that was chosen while a page is on its way, so that a control shows its choice at once; null when none is.
 *
 * Usage: `const [wanted, ask] = useAddressTurn()`; `ask((query) => withViewParam(`${pathname}${query}`, 'currency', 'EUR'))`
 */
export function useAddressTurn(): [wanted: string | null, ask: typeof askInTurn] {
  const router = useRouter(), pathname = usePathname(), query = useSearchParams()?.toString()
  useEffect(() => takeTurns((address) => router.replace(address, { scroll: false })), [router])
  // After the one above, so that what waited has a way to go, and after the router's own, which comes last on a new page: what is written into the address before it is not heard of.
  useEffect(() => queueMicrotask(lookAtAddress), [pathname, query])
  return [useSyncExternalStore(onWanted, wantedAddress, none), askInTurn]
}
