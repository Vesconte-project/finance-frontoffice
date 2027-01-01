'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import type { BlockAt, MarketRelated } from '@/lib/instruments/markets'

/** Not on the page of one that has nothing of its kind to be compared with. `waiting` stands in its place while the backend says nothing of it. */
export function RelatedChapter({ name, page, first, label, related, waiting = null, room }: BlockAt & { label: string; waiting?: ReactNode; /** What `waiting` is made of, where it is the more likely to come: while it is read the chapter is as tall. */ room?: { place: ReactNode; card: ReactNode }; related: Promise<Answer<MarketRelated | null>> | Answer<MarketRelated | null> }) {
  return (
    <Answered answer={related} name={label} ticker={name} page={page} first={first} limit="instrument" compact={Boolean(room)} minHeight={room ? undefined : '40rem'} around={(inside) => <ResearchChapter id="related" label={label} aside={room ? <div className={styles.unseen} aria-hidden="true">{room.card}</div> : undefined}>{room ? <InPlaceOf place={room.place}>{inside}</InPlaceOf> : inside}</ResearchChapter>}>
      {(data) => (data ? <Related label={label} name={name} said={data.said} line={data.line ?? undefined} connections={data.connections} counted={data.counted} note={data.note ?? (data.held > data.connections.length ? `The ${data.connections.length} strongest of ${data.held}` : undefined)} /> : waiting)}
    </Answered>
  )
}
