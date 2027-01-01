'use client'

import type { ReactNode } from 'react'
import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { balanceWords, COUNTED, EASIER, EVEN, FIRMS, HARDER, SHARE, stretchesOf, usualOf, type Borrowers, type Lending } from '@/lib/instruments/lending'
import styles from './Lending.module.css'

const TITLE = 'Bank lending standards', NEWEST = 'Newest quarter'

/** Over zero loans get harder to get, and under it easier: since the first survey, and the newest quarter beside its usual range. */
function Standards({ sizes, ranges }: Lending) {
  const usual = usualOf(sizes)
  return (
    <InstrumentPanel title={TITLE} meta={COUNTED}>
      <SeriesChart
        ariaLabel={`${COUNTED}, by quarter`} unit={SHARE} headline="none" fill="none" ranges={ranges} reference={{ value: 0, label: EVEN }} sides={[HARDER, EASIER]}
        series={sizes.map(({ key, label, points, breaks }) => ({ key, label, points, breaks }))} spans={stretchesOf(sizes)} gaps={sizes.flatMap(({ gaps }) => gaps)}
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

/** Figures that are nobody's, for the room they take: under the longest words, so that no real block is taller. */
const QUARTERS = ['2000-01-01', '2000-04-01', '2000-07-01'], POINTS = QUARTERS.map((date, at) => ({ date, value: at - 1 }))
const SIZE: Omit<Borrowers, 'key' | 'label'> = { points: POINTS, gaps: [], newest: { date: QUARTERS[2], value: 1 }, balance: 'tightened', usual: { low: -1, high: 1 }, years: 20, stretches: [], since: QUARTERS[0] }
const ROOM: Lending = { sizes: Object.entries(FIRMS).map(([key, label]) => ({ ...SIZE, key, label })), ranges: ['1Y', '5Y', '10Y', 'All'].map((key) => ({ key, from: QUARTERS[0], changes: [] })), sources: [] }

/** One that comes late keeps the room of a full one, whatever comes, so that nothing under it moves. */
export function LendingBlock({ lending, here, waiting, name, page, first }: {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  lending: Promise<Answer<Lending | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<Lending | null> | null
  /** The place that waits, where there are none. */
  waiting: ReactNode
}) {
  const inRoom = (inside: ReactNode) => (here ? inside : <InPlaceOf place={<Standards {...ROOM} />}>{inside}</InPlaceOf>)
  return <Answered answer={here ?? lending} ticker={name} page={page} first={first} name={TITLE} limit="instrument" around={inRoom}>{(came) => inRoom(came ? <Standards {...came} /> : waiting)}</Answered>
}
