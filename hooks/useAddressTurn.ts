'use client'

import { useEffect, useRef, useSyncExternalStore, useTransition, type RefObject } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { askInTurn, lookAtAddress, onWanted, takeTurns, turnEnded, wantedAddress } from '@/lib/address-turn'

const none = () => null
/** Says once that the turn a control asked for is over (`turnEnded`). */
function end(asked: RefObject<number | null>, unheard: boolean) {
  const id = asked.current
  asked.current = null
  if (id !== null) queueMicrotask(() => turnEnded(id, unheard))
}

/**
 * Asks for the page again with some of its address changed, one page at a time (`lib/address-turn.ts`). `wanted` is the address
 * with all that was chosen while a page is on its way, so that a control shows its choice at once; null when none is.
 *
 * Usage: `const [wanted, ask] = useAddressTurn()`; `ask((query) => withViewParam(`${pathname}${query}`, 'currency', 'EUR'))`
 */
export function useAddressTurn(): [wanted: string | null, ask: typeof askInTurn] {
  const router = useRouter(), pathname = usePathname(), query = useSearchParams()?.toString()
  const [busy, start] = useTransition(), asked = useRef<number | null>(null)
  useEffect(() => takeTurns((address, id) => {
    asked.current = id
    start(() => router.replace(address, { scroll: false }))
  }), [router])
  // After the one above, so that what waited has a way to go, and after the router's own, which comes last on a new page: what is written into the address before it is not heard of.
  useEffect(() => queueMicrotask(lookAtAddress), [pathname, query])
  // The router is done.
  useEffect(() => { if (!busy) end(asked, false) }, [busy])
  // This control is gone, and will not hear of it.
  useEffect(() => () => end(asked, true), [])
  return [useSyncExternalStore(onWanted, wantedAddress, none), askInTurn]
}
