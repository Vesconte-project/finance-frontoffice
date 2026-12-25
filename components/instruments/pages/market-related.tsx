'use client'

import Answered from '@/components/instruments/Answered'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Answer } from '@/lib/instruments/answer'
import type { BlockAt, MarketRelated } from '@/lib/instruments/markets'

/** Not on the page of one that has nothing of its kind to be compared with. */
export function RelatedChapter({ name, page, first, label, related }: BlockAt & { label: string; related: Promise<Answer<MarketRelated | null>> }) {
  return (
    <Answered answer={related} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="40rem" around={(inside) => <ResearchChapter id="related" label={label}>{inside}</ResearchChapter>}>
      {(data) => (data ? <Related label={label} name={name} line={data.line ?? undefined} connections={data.connections} counted={data.counted} note={data.held > data.connections.length ? `The ${data.connections.length} strongest of ${data.held}` : undefined} /> : null)}
    </Answered>
  )
}
