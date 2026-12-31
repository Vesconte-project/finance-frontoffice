'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { writeInTurn } from '@/lib/address-turn'

/** How long a slider has to rest before its place is written: a browser refuses an address that changes with every step. */
const REST_MS = 250

/**
 * The choice of one block, kept in the address so that a link opens on it. It changes nothing on the server and adds
 * no step to go back through; the default is not written. Two blocks with one `name` hold the same choice. A page-wide choice is
 * `useViewValue`'s, and its names (`VIEW_PARAMS`) are not for here. Needs a `Suspense` around it.
 *
 * Usage: `const [held, setHeld] = useAddressChoice('held', ['1', '3'], '1')`; `{ rests: true }` for a slider.
 */
export function useAddressChoice<T extends string>(name: string, options: readonly T[], fallback: T, { rests = false }: { rests?: boolean } = {}): [value: T, choose: (value: T) => void] {
  const raw = useSearchParams()?.get(name) ?? null
  // What was just chosen holds until the address says something else.
  const [own, setOwn] = useState<{ value: T; over: string | null } | null>(null)
  if (own && own.over !== raw) setOwn(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const choose = useCallback((value: T) => {
    setOwn({ value, over: raw })
    clearTimeout(timer.current)
    const write = () => writeInTurn(name, () => {
      const address = new URL(window.location.href)
      if (value === fallback) address.searchParams.delete(name)
      else address.searchParams.set(name, value)
      window.history.replaceState(null, '', address)
    }, () => setOwn(null))
    if (rests) timer.current = setTimeout(write, REST_MS)
    else write()
  }, [raw, fallback, name, rests])
  const asked = own && own.over === raw ? own.value : raw
  return [options.find((option) => option === asked) ?? fallback, choose]
}
