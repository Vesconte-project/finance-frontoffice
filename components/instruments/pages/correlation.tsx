'use client'

import type { CSSProperties, ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import Correlation from '@/components/instruments/Correlation'
import styles from '@/components/instruments/Correlation.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import type { MarketLinks } from '@/lib/instruments/links'
import type { BlockAt } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'
import { MISSING_REASON } from '@/lib/missing-value'

const TITLE = 'Correlation'
/**
 * The room of the block while its answer is on its way, which says how many rows it will have: five of a coin, four of an index (`exposure` in
 * the backend's policy), and of a fund as many as `rowsBeside`. Those of an index have more earlier stretches, so each kind has its own.
 */
export const correlationRoom = (of: 'coin' | 'index' | { rows: number }) => ({ minHeight: 'var(--correlation-room)', around: (inside: ReactNode) => <div className={styles.room} {...(typeof of === 'string' ? { 'data-of': of } : { style: { '--rows': of.rows } as CSSProperties })}>{inside}</div> })

/** What an index or a coin moved with. That of a coin stands under no heading of its own, and has its title. */
export function LinksBlock({ name, page, first, links, of, waiting }: BlockAt & { of: 'coin' | 'index'; links: Promise<Answer<MarketLinks | null>>; waiting: ReactNode }) {
  return (
    <Answered answer={links} name={TITLE} ticker={name} page={page} first={first} limit="instrument" {...correlationRoom(of)}>
      {(data) => (data ? (
        <InstrumentPanel title={of === 'coin' ? TITLE : undefined} meta={data.money ? `Weekly moves, in ${moneyWords(data.money)}` : 'Weekly moves, each in its own currency'}>
          {data.found ? <Correlation {...data.found} page={page} /> : <MissingValue variant="label" subject={TITLE} reason={data.missing ? 'No rate' : MISSING_REASON.notAvailableNow} />}
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}
