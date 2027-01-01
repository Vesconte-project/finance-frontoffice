'use client'

import { useCallback } from 'react'
import { usePathname } from 'next/navigation'
import { useAddressTurn } from '@/hooks/useAddressTurn'

/**
 * The choices of a page that its server draws, one name of the address each. `ask` changes only the names it is given, in the address
 * with all that was chosen so far: a choice made while another is on its way is added to it. Null or nothing takes a name out.
 * `chosen` is what stands chosen for a name while a page is on its way (null: taken out), and `undefined` when none is: the page says it then.
 *
 * Usage: `const [chosen, ask] = useAskedParams()`; `value={chosen('job') ?? value}`, `ask({ job: 'rise' })`
 */
export function useAskedParams(): [chosen: (name: string) => string | null | undefined, ask: (changes: Readonly<Record<string, string | null>>) => void] {
  const pathname = usePathname(), [wanted, askInTurn] = useAddressTurn()
  const ask = useCallback((changes: Readonly<Record<string, string | null>>) => askInTurn((before) => {
    const query = new URLSearchParams(before)
    for (const [name, value] of Object.entries(changes)) {
      if (value) query.set(name, value)
      else query.delete(name)
    }
    const text = query.toString()
    return text ? `${pathname}?${text}` : pathname
  }), [pathname, askInTurn])
  return [(name) => wanted === null ? undefined : new URL(wanted).searchParams.get(name), ask]
}
