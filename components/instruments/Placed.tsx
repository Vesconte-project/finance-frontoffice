'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import type { Answer } from '@/lib/instruments/answer'

/** What a block that waits for its own answer is given by its tab. */
export type PlacedAt<Came> = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  answer: Promise<Answer<Came | null>>
  /** The same, when it was here as the page was laid out: the block then takes the height it has. */
  here: Answer<Came | null> | null
  /** The place that waits, where there are none. */
  waiting: ReactNode
}

/**
 * A block of an instrument page, when its own answer is here. Late, it keeps the room of a full one (`room`, laid out unseen)
 * whatever comes, so that nothing under it moves.
 *
 * Usage: `<Placed {...at} title="Debt maturities" room={<Due {...FULL} />}>{(came) => <Due {...came} />}</Placed>`
 */
export default function Placed<Came>({ title, room, answer, here, waiting, children, ...at }: PlacedAt<Came> & { title: string; room: ReactNode; children: (came: Came) => ReactNode }) {
  const inRoom = (inside: ReactNode) => (here ? inside : <InPlaceOf place={room}>{inside}</InPlaceOf>)
  return <Answered answer={here ?? answer} ticker={at.name} {...at} name={title} limit="instrument" around={inRoom}>{(came) => inRoom(came ? children(came) : waiting)}</Answered>
}
