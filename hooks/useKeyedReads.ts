'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { readMoreRows, stateAfter, type RowsState } from '@/lib/instruments/read-rows'

/** What came for one key: the data, or why there is none. The data itself has no `wait`. */
export type Held<T extends object> = T | RowsState
export const heldOf = <T extends object>(came: Answer<T>): Held<T> => (came.state === 'ready' ? came.data : came.state === 'limit' ? { wait: came.wait, signedIn: came.signedIn } : 'failed')
export const dataOf = <T extends object>(held: Held<T> | undefined): T | null => (typeof held === 'object' && !('wait' in held) ? held : null)
export const limitOf = <T extends object>(held: Held<T> | undefined) => (typeof held === 'object' && 'wait' in held ? held as { wait: string; signedIn: boolean } : null)

/**
 * The answers to one question about several things, each asked for once, when it is chosen, and kept. `opens` has those that
 * the page came with; `address` is where the site answers on `asked`, or null for one that is not asked for here. While
 * `wanted`, the answer is on its way: the block keeps what it drew.
 *
 * Usage: `const { held, wanted, again } = useKeyedReads<CountryGap>({}, key, `/api/instruments/${id}/yield-gap?against=${key}`)`
 */
export function useKeyedReads<T extends object>(opens: Readonly<Record<string, Held<T>>>, asked: string, address: string | null) {
  const [held, setHeld] = useState(opens), reading = useRef(new Set<string>()), wanted = address !== null && !Object.hasOwn(held, asked)
  useEffect(() => {
    if (!wanted || address === null || reading.current.has(asked)) return
    reading.current.add(asked)
    readMoreRows<T>(address)
      .catch((error): Held<T> => stateAfter(error))
      .then((came) => { reading.current.delete(asked); setHeld((before) => ({ ...before, [asked]: came })) })
  }, [asked, address, wanted])
  const again = useCallback((key: string) => setHeld((before) => Object.fromEntries(Object.entries(before).filter(([one]) => one !== key))), [])
  /** One that did not come, for the limit or a failure, is asked for again when it is chosen again. */
  const retry = (key: string) => { if (held[key] !== undefined && !dataOf(held[key])) again(key) }
  return { held, wanted, again, retry }
}
