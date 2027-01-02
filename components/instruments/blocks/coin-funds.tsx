'use client'

import type { CSSProperties, ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import FundRows from '@/components/instruments/FundRows'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { costFigure, sizeFigure, yearFigure } from '@/components/instruments/blocks/fund-cells'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { ONLY_REVIEWED, sizeBars, type CoinFunds } from '@/lib/instruments/coin-funds'
import { acrossWords, lineScale, listedWords, SIZE_UNREAD, sizeWords, waivedWords } from '@/lib/instruments/held-funds'
import { moneyWords } from '@/lib/instruments/money-words'
import styles from './CoinFunds.module.css'

/** Rows that a wide screen opens with. */
const OPENS_WITH = 12

/** Each fund with its size beside that of the largest. One alone has nothing to be drawn beside. */
function Funds({ title, money, funds }: CoinFunds & { title: string }) {
  const bars = sizeBars(funds), notes = [ONLY_REVIEWED, listedWords(funds.length), sizeWords(funds.flatMap(({ size }) => size ?? [])), waivedWords(funds), acrossWords(funds)].filter(Boolean).join(' ')
  return (
    <InstrumentPanel title={title} meta={`In ${moneyWords(money)}`} note={notes}>
      <FundRows
        ariaLabel={title} funds={funds} wide={OPENS_WITH}
        drawing={bars ? { head: 'Size beside the largest', of: ({ key, without }) => {
          const long = bars.get(key)
          return long === undefined
            ? <span className={styles.none} aria-hidden="true"><MissingValue variant="label" reason={without.size === 'unread' ? SIZE_UNREAD : 'Size not known'} /></span>
            : <span className={styles.track} aria-hidden="true"><i data-size-bar="" style={{ '--long': `${long}%` } as CSSProperties} /></span>
        } } : undefined}
        figures={[sizeFigure({ dated: true, width: '7.5rem' }), costFigure, yearFigure(lineScale(funds))]}
      />
    </InstrumentPanel>
  )
}

/** The funds that hold a coin. It opens the tab, so the tab is drawn when its answer is here (`pages/crypto.tsx`). */
export function CoinFundsBlock({ name, page, funds, waiting }: {
  name: string
  /** The address the reader is at. */
  page: string
  funds: Answer<CoinFunds | null>
  /** The place that waits, where there are none. */
  waiting: ReactNode
}) {
  const title = `${name} funds`
  return (
    <Answered answer={funds} name={title} ticker={name} page={page} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Funds title={title} {...came} /> : waiting)}
    </Answered>
  )
}
