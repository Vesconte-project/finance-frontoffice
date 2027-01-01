'use client'

import type { ReactNode } from 'react'
import Histogram from '@/components/charts/Histogram'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { Block } from '@/components/instruments/blocks/company-block'
import { CompanyList } from '@/components/instruments/blocks/company-list'
import MissingValue from '@/components/ui/MissingValue'
import { aboveWords, besideWords, bondWords, datedBond, firstAbove, listedWords, stepsOf, whyUncounted, type CompaniesAbove } from '@/lib/instruments/above-bonds'
import type { Answer } from '@/lib/instruments/answer'
import { daysWords } from '@/lib/instruments/country-companies'
import styles from './Figure.module.css'

/** The companies of the countries whose bonds a page is of, beside the yield of those bonds: how many are above it, and which. Both blocks are drawn from one answer. */
type Companies = Answer<CompaniesAbove | null>
export type BesideBonds = {
  id: string
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  companies: Promise<Companies>
  /** The same, when it was here as the page was laid out. */
  here: Companies | null
  /** The place that waits, where there are none. */
  waiting: ReactNode
}
const TITLE = 'Companies above bonds'

function Above({ id, on, companies, over }: Pick<CompaniesAbove, 'on' | 'companies' | 'over'> & { id: string }) {
  const { bins, none } = stepsOf(over), bond = bondWords(over), { value } = over
  return (
    <InstrumentPanel title={TITLE} meta={`Companies we follow${on ? `, ${daysWords(on)}` : ''}`} note={besideWords(id, over)}>
      {over.companies === null
        ? <p className={styles.figure}><MissingValue variant="label" subject={TITLE} reason={whyUncounted(over, companies)} />{bond ? <> <span>{datedBond(over)}</span></> : null}</p>
        : <p className={styles.figure}><strong>{over.companies.toLocaleString('en-US')}</strong> <span>{aboveWords(over)}</span></p>}
      {bins.length ? <Histogram ariaLabel="Companies by dividend yield" axisLabel="Dividend yield" counted="companies" unit={{ kind: 'percent', decimals: 1 }} bins={bins} none={none ? { label: 'No dividend', count: none } : undefined} {...(value === null || !bond ? {} : { marker: { value, label: bond }, side: 'above' as const })} height="18rem" /> : null}
    </InstrumentPanel>
  )
}

/** With every sentence of its note, as tall as any: laid out unseen, it is the room of an answer that is still being read. */
const ROOM: Pick<CompaniesAbove, 'on' | 'companies' | 'over'> = {
  on: '2026-12-23', companies: 5000,
  over: { line: '10y', value: -0.5, date: '2026-12-23', companies: 2222, of: 4444, without: { unavailable: 556 }, paidNothing: 2222, missing: null, steps: [{ from: 0, to: 0.5, companies: 2222 }, { from: 0.5, to: null, companies: 2222 }] },
}

/** How many of them are above, and how all their dividend yields are spread around the bond's. */
export function AboveBondsBlock({ id, companies, here, waiting, ...at }: BesideBonds) {
  const inRoom = (inside: ReactNode) => (here ? inside : <InPlaceOf place={<Above id={id} {...ROOM} />}>{inside}</InPlaceOf>)
  return (
    <Answered answer={here ?? companies} ticker={at.name} {...at} name={TITLE} limit="instrument" around={inRoom}>
      {(came) => inRoom(came ? <div className={styles.drawn}><Above id={id} {...came} /></div> : waiting)}
    </Answered>
  )
}

/** Which they are: the list of the companies of a country, with those above the bond alone, or all of them where there is no yield to compare with. */
export function HigherYieldsBlock({ id, ...at }: BesideBonds) {
  return (
    <Block {...at} title="Dividend yield" room="list">
      {({ list, over }) => (
        <CompanyList key={over.line} id={id} name={at.name} page={at.page} first={list} opens={firstAbove(over.line)} beside={{
          title: 'Dividend yield', label: `Companies ${over.value === null ? 'beside' : 'above'} ${at.name}`, none: 'No company with a known dividend yield is above it.',
          changed: `This list and “${TITLE}” are from two readings and can differ.`, note: (drawn) => listedWords(drawn, over.value !== null),
        }} />
      )}
    </Block>
  )
}
