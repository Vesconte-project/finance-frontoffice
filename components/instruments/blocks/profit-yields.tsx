'use client'

import type { ReactNode } from 'react'
import Histogram from '@/components/charts/Histogram'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { BesideBonds } from '@/components/instruments/blocks/above-bonds'
import MissingValue from '@/components/ui/MissingValue'
import { bondWords, whyUncounted, type CompaniesAbove } from '@/lib/instruments/above-bonds'
import { daysWords } from '@/lib/instruments/country-companies'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { earnedWords, profitBars, profitWords, whyNoMiddle, type ProfitYields } from '@/lib/instruments/profit-yields'
import styles from './Figure.module.css'

const TITLE = 'Profit and bond yields'
type Drawn = Pick<CompaniesAbove, 'on' | 'companies' | 'over'> & { id: string; profits: ProfitYields }

function Profits({ id, on, companies, over, profits }: Drawn) {
  const bins = profitBars(profits, over), bond = bondWords(over), { value } = over, { losses, middle } = profits
  return (
    <InstrumentPanel title={TITLE} meta={`Today${on ? `, ${daysWords(on)}` : ''}`} note={profitWords(id, profits, over)}>
      <p className={styles.figure}>{middle === null
        ? <MissingValue variant="label" subject="Profit of the middle company" reason={whyNoMiddle(profits, companies)} />
        : <><strong>{formatInstrumentValue(middle, { kind: 'percent', decimals: 2 })}</strong> <span>of the share price is the profit of the middle company</span></>}</p>
      {bins.length ? <p className={styles.figure}>{profits.companies === null
        ? <MissingValue variant="label" subject="Companies above the bond" reason={whyUncounted(over, companies)} />
        : <><strong>{profits.companies.toLocaleString('en-US')}</strong> <span>{earnedWords(profits, over)}</span></>}</p> : null}
      {bins.length ? <Histogram ariaLabel="Companies by profit over price" axisLabel="Profit over price" counted="companies" unit={{ kind: 'percent', decimals: 0 }} bins={bins} none={losses ? { label: 'Loss or no profit', mark: 'Loss', count: losses } : undefined} {...(value === null || !bond ? {} : { marker: { value, label: bond }, side: 'above' as const })} height="18rem" /> : null}
    </InstrumentPanel>
  )
}

/** With every sentence of its note, as tall as any: laid out unseen, it is the room of an answer that is still being read. */
const ROOM: Omit<Drawn, 'id'> = {
  on: '2026-12-23', companies: 5000,
  over: { line: '10y', value: -0.5, date: '2026-12-23', companies: 2222, of: 4444, without: { unavailable: 556 }, paidNothing: 0, missing: null, steps: [] },
  profits: { of: 2222, losses: 2222, middle: 22.22, companies: 2222, without: { unavailable: 556 }, missing: null, steps: [{ from: 0, to: 1, companies: 1111 }, { from: 1, to: null, companies: 1111 }] },
}

/** How the profits of the companies over their price are spread around the yield of the bonds: from the same answer as the two blocks of the dividends. */
export function ProfitYieldsBlock({ id, companies, here, waiting, ...at }: BesideBonds) {
  const inRoom = (inside: ReactNode) => (here ? inside : <InPlaceOf place={<Profits id={id} {...ROOM} />}>{inside}</InPlaceOf>)
  return (
    <Answered answer={here ?? companies} ticker={at.name} {...at} name={TITLE} limit="instrument" around={inRoom}>
      {(came) => inRoom(came?.profits ? <div className={styles.drawn}><Profits id={id} {...came} profits={came.profits} /></div> : waiting)}
    </Answered>
  )
}
