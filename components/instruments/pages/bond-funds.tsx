'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import FundRows, { YearsKey, YearsScale, YearsTrack } from '@/components/instruments/bonds/FundRows'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { inYears, lineScale, listedWords, NO_FUNDS, sizeWords, whyNoYears, yearsScale, yearsWords, type BondFundGroups, type BondFunds, type HeldFund } from '@/lib/instruments/bond-funds'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import styles from './BondFunds.module.css'

const TITLE = 'Bond funds'
/** Rows of a group that a wide screen opens with. */
const OPENS_WITH = 12
const COST = { kind: 'percent', decimals: 2 } as const

function Years({ years, why, date, name }: HeldFund) {
  return (
    <span className={styles.two}>
      {years ? <span>{inYears(years.average)}</span> : why ? <MissingValue subject={`Years of ${name}`} {...whyNoYears(why)} /> : null}
      {date ? <small>{formatInstrumentDate(date)}</small> : null}
    </span>
  )
}
function Cost({ cost, name }: HeldFund) {
  if (!cost) return <MissingValue subject={`Yearly cost of ${name}`} reason="Not known" detail="We have no prospectus that says it." />
  return <span className={styles.two}><span>{formatInstrumentValue(cost.value, COST)}</span>{cost.waived ? <small>after waiver</small> : null}</span>
}
function Size({ size, name }: HeldFund) {
  return size ? formatInstrumentValue(size.value, { kind: 'money-compact', currency: size.currency }) : <MissingValue subject={`Size of ${name}`} reason="Not known" />
}

/** Each fund with the years of its bonds on one scale, soonest repaid first, and those linked to inflation apart from the others. */
function Funds({ groups, beside }: { groups: BondFundGroups; beside: string | null }) {
  const funds = groups.flatMap((group) => group.funds), scale = yearsScale(funds), domain = lineScale(funds)
  const waived = funds.some(({ cost }) => cost?.waived), notes = [beside, listedWords(funds.length), sizeWords(funds.flatMap(({ size }) => (size ? [size.date] : []))), waived ? 'A fee waiver can end.' : null].filter(Boolean).join(' ')
  return (
    <InstrumentPanel meta="Years until the bonds are repaid" note={notes || undefined}>
      {scale ? <YearsKey /> : null}
      {groups.map(({ key, title, funds: held }) => (
        <div key={key} className={styles.group}>
          {title ? <h3>{title}</h3> : null}
          <FundRows
            ariaLabel={title ? `${TITLE}, ${title.toLowerCase()}` : TITLE} funds={held} wide={OPENS_WITH} head={scale ? <YearsScale scale={scale} /> : null}
            drawn={({ years, why }) => (years && scale ? <YearsTrack scale={scale} {...years} ariaLabel={yearsWords(years)} /> : why ? <span className={styles.why} aria-hidden="true"><MissingValue variant="label" reason={whyNoYears(why).reason} /></span> : null)}
            figures={[
              { label: 'Average years', cell: (fund) => <Years {...fund} /> },
              { label: 'Yearly cost', cell: (fund) => <Cost {...fund} /> },
              { label: 'Size', cell: (fund) => <Size {...fund} /> },
              { label: '1 year, with payouts', cell: ({ change, line, name }) => {
                if (!change) return <MissingValue subject={`1 year of ${name}`} reason="Not known" detail="We do not have its prices for the whole year." />
                const written = formatInstrumentChange(change)
                return <span className={styles.year}>{line ? <MiniLine values={line} domain={domain} /> : null}<strong data-tone={changeTone(written, change.tone)}>{written}</strong></span>
              } },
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
