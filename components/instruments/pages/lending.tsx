'use client'

import type { ReactNode } from 'react'
import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { balanceWords, COUNTED, EASIER, EVEN, HARDER, SHARE, stretchesOf, usualOf, type Lending } from '@/lib/instruments/lending'
import styles from './Lending.module.css'

const TITLE = 'Bank lending standards', NEWEST = 'Newest quarter'

/** Over zero loans get harder to get, and under it easier: since the first survey, and the newest quarter beside its usual range. */
function Standards({ sizes, ranges }: Lending) {
  const usual = usualOf(sizes)
  return (
    <InstrumentPanel title={TITLE} meta={COUNTED}>
      <SeriesChart
        ariaLabel={`${COUNTED}, by quarter`} unit={SHARE} headline="none" fill="none" ranges={ranges} reference={{ value: 0, label: EVEN }} sides={[HARDER, EASIER]}
        series={sizes.map(({ key, label, points }) => ({ key, label, points }))} spans={stretchesOf(sizes)} gaps={sizes.flatMap(({ gaps }) => gaps)}
      />
      <div className={styles.newest}>
        <DotRows
          ariaLabel="Newest quarter and usual range" unit={SHARE} signed zero rowName="Borrowers" endName={NEWEST}
          legend={[{ look: 'measureDot', label: NEWEST }, ...(usual ? [{ look: 'band' as const, label: usual }] : [])]}
          rows={sizes.map((one) => ({
            key: one.key, label: one.label, basis: `${formatInstrumentDate(one.newest.date)}: ${balanceWords(one)}`, end: formatSignedInstrumentValue(one.newest.value, SHARE),
            marks: [{ key: 'newest', label: NEWEST, value: one.newest.value, look: 'measureDot' as const }], ...(one.usual && usual ? { span: { ...one.usual, label: usual } } : {}),
          }))}
        />
      </div>
    </InstrumentPanel>
  )
}

/** The place under it, or beside it, is the end of the tab: figures that come late grow down from the top of it. */
export function LendingBlock({ lending, here, waiting, ...at }: {
  name: string
  /** The address the reader is at. */
  page: string
  lending: Promise<Answer<Lending | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<Lending | null> | null
  /** The place that waits, where there are no figures. */
  waiting: ReactNode
}) {
  return (
    <Answered answer={here ?? lending} ticker={at.name} {...at} name={TITLE} limit="instrument" around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Standards {...came} /> : waiting)}
    </Answered>
  )
}
