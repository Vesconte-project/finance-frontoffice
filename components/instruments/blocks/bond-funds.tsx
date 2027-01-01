'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import FundRows from '@/components/instruments/FundRows'
import { YearsKey, YearsScale, YearsTrack } from '@/components/instruments/bonds/FundTracks'
import { costFigure, sizeFigure, yearFigure } from '@/components/instruments/blocks/fund-cells'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { inYears, NO_FUNDS, whyNoYears, yearsScale, yearsWords, type BondFundGroups, type BondFunds, type BondFund } from '@/lib/instruments/bond-funds'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { acrossWords, lineScale, listedWords, sizeWords, waivedWords } from '@/lib/instruments/held-funds'
import cells from './FundCells.module.css'
import styles from './BondFunds.module.css'

const TITLE = 'Bond funds'
/** Rows of a group that a wide screen opens with. */
const OPENS_WITH = 12

function Years({ years, why, date, name }: BondFund) {
  return (
    <span className={cells.two}>
      {years ? <span>{inYears(years.average)}</span> : why ? <MissingValue subject={`Years of ${name}`} {...whyNoYears(why)} /> : null}
      {date ? <small>{formatInstrumentDate(date)}</small> : null}
    </span>
  )
}

/** Each fund with the years of its bonds on one scale, soonest repaid first, and those linked to inflation apart from the others. */
function Funds({ groups, beside }: { groups: BondFundGroups; beside: string | null }) {
  const funds = groups.flatMap((group) => group.funds), scale = yearsScale(funds), domain = lineScale(funds)
  const notes = [beside, listedWords(funds.length), sizeWords(funds.flatMap(({ size }) => size ?? [])), waivedWords(funds), acrossWords(funds)].filter(Boolean).join(' ')
  return (
    <InstrumentPanel meta="Years until the bonds are repaid" note={notes || undefined}>
      {scale ? <YearsKey /> : null}
      {groups.map(({ key, title, funds: held }) => (
        <div key={key} className={styles.group}>
          {title ? <h3>{title}</h3> : null}
          <FundRows
            ariaLabel={title ? `${TITLE}, ${title.toLowerCase()}` : TITLE} funds={held} wide={OPENS_WITH}
            drawing={{ head: scale ? <YearsScale scale={scale} /> : null, of: ({ years, why }) => (years && scale ? <YearsTrack scale={scale} {...years} ariaLabel={yearsWords(years)} /> : why ? <span className={styles.why} aria-hidden="true"><MissingValue variant="label" reason={whyNoYears(why).reason} /></span> : null) }}
            figures={[
              { label: 'Average years', width: '6rem', cell: (fund) => <Years {...fund} /> }, costFigure, sizeFigure({ width: '5rem' }), yearFigure(domain),
            ]}
          />
        </div>
      ))}
    </InstrumentPanel>
  )
}

/**
 * The funds that hold the bonds of a page. The place under it is the end of the tab: a list that comes late grows down from
 * the top of its place and moves nothing but the line that says who published the figures.
 */
export function BondFundsBlock({ funds, here, beside = null, waiting, ...at }: {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  funds: Promise<Answer<BondFunds | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<BondFunds | null> | null
  /** What all of them have in common. */
  beside?: string | null
  /** The place that waits, where there are none. */
  waiting: ReactNode
}) {
  const inRoom = (inside: ReactNode) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>
  return (
    <Answered answer={here ?? funds} ticker={at.name} {...at} name={TITLE} limit="instrument" around={inRoom}>
      {(came) => {
        if (!came) return waiting
        if ('none' in came) return inRoom(<InstrumentPanel><MissingValue variant="label" subject={TITLE} {...NO_FUNDS} tip /></InstrumentPanel>)
        return <Funds groups={came.groups} beside={beside} />
      }}
    </Answered>
  )
}
