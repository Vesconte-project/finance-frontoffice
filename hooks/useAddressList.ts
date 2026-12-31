'use client'

import { useCallback, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { writeInTurn } from '@/lib/address-turn'

/**
 * A few things chosen together, kept in the address as `useAddressChoice` keeps one: a link opens on them, nothing is asked of the
 * server, and none is not written. A key nobody knows, or one past `most`, is left out. Needs a `Suspense` where a page is built ahead of time.
 * A dot stands between two keys: a comma becomes `%2C` whenever the address is written through `URLSearchParams`, and a dot stays as it is.
 *
 * Usage: `const [compared, setCompared] = useAddressList('with', keys, 4)`
 */
export function useAddressList(name: string, known: readonly string[], most: number): [list: readonly string[], choose: (list: readonly string[]) => void] {
  const raw = useSearchParams()?.get(name) ?? ''
  // What was just chosen holds until the address says something else.
  const [own, setOwn] = useState<{ value: string; over: string } | null>(null)
  if (own && own.over !== raw) setOwn(null)
  const choose = useCallback((list: readonly string[]) => {
    const value = list.join('.')
    setOwn({ value, over: raw })
    writeInTurn(name, () => {
      const address = new URL(window.location.href)
      if (value) address.searchParams.set(name, value)
      else address.searchParams.delete(name)
      window.history.replaceState(null, '', address)
    }, () => setOwn(null))
  }, [raw, name])
  const asked = own && own.over === raw ? own.value : raw
  return [[...new Set(asked.split('.'))].filter((key) => known.includes(key)).slice(0, most), choose]
}
