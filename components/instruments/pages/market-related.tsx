'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Answer } from '@/lib/instruments/answer'
import type { BlockAt, MarketRelated } from '@/lib/instruments/markets'

/** Not on the page of one that has nothing of its kind to be compared with. `waiting` stands in its place while the backend says nothing of it. */
export function RelatedChapter({ name, page, first, label, related, waiting = null }: BlockAt & { label: string; waiting?: ReactNode; related: Promise<Answer<MarketRelated | null>> }) {
  return (
    <Answered answer={related} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="40rem" around={(inside) => <ResearchChapter id="related" label={label}>{inside}</ResearchChapter>}>
      {(data) => (data ? <Related label={label} name={name} line={data.line ?? undefined} connections={data.connections} counted={data.counted} note={data.held > data.connections.length ? `The ${data.connections.length} strongest of ${data.held}` : undefined} /> : waiting)}
    </Answered>
  )
}
