'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import Correlation from '@/components/instruments/Correlation'
import styles from '@/components/instruments/Correlation.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import type { MarketLinks } from '@/lib/instruments/links'
import type { BlockAt } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'

const TITLE = 'Correlation'
/** The room of the block while its answer is on its way. */
export const CORRELATION_ROOM = { minHeight: 'var(--correlation-room)', around: (inside: ReactNode) => <div className={styles.room}>{inside}</div> } as const

/** What an index or a coin moved with. `titled`: it stands under no heading of its own. */
export function LinksBlock({ name, page, first, links, titled = false, waiting }: BlockAt & { links: Promise<Answer<MarketLinks | null>>; titled?: boolean; waiting: ReactNode }) {
  return (
    <Answered answer={links} name={TITLE} ticker={name} page={page} first={first} limit="instrument" {...CORRELATION_ROOM}>
      {(data) => (data && (data.found || data.missing) ? (
        <InstrumentPanel title={titled ? TITLE : undefined} meta={data.money ? `Weekly moves, in ${moneyWords(data.money)}` : 'Weekly moves, each in its own currency'}>
          {data.found ? <Correlation {...data.found} page={page} /> : <MissingValue variant="label" subject={TITLE} reason="No rate" />}
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}
