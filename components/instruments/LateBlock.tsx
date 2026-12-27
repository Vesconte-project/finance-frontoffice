'use client'

import { Suspense, use, type ReactNode } from 'react'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'

/** The answer of a block, here or on its way. */
export type Coming<T> = Answer<T | null> | Promise<Answer<T | null>>

/** What is drawn of an answer once it is here. By itself, in a `Suspense`, for a line that keeps no room. */
export function Late<T>({ came, waiting, children }: { came: Coming<T>; waiting: ReactNode; children: (data: T) => ReactNode }) {
  const answer = 'then' in came ? use(came) : came
  return answer.state === 'ready' && answer.data !== null ? children(answer.data) : waiting
}

/**
 * A block whose answer can be late, or have nothing: then it says what it will show (`waiting`). In hand it is as tall as
 * it is. Late, it keeps the room of a full one (`room`, laid out unseen) whatever comes, so that nothing under it moves.
 *
 * Usage: `<LateBlock came={came} room={<Room />} waiting={waiting}>{(owners) => <Owners owners={owners} />}</LateBlock>`
 */
export default function LateBlock<T>({ came, room, waiting, children }: { came: Coming<T>; room: ReactNode; waiting: ReactNode; children: (data: T) => ReactNode }) {
  const block = <Late came={came} waiting={waiting}>{children}</Late>
  return 'then' in came ? <InPlaceOf place={room}><Suspense fallback={<InstrumentPanel state="loading" />}>{block}</Suspense></InPlaceOf> : block
}
