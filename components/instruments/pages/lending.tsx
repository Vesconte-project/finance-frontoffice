'use client'

import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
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

export function LendingBlock({ lending, name, page, first }: { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first?: Promise<Answer<unknown>>; lending: Answer<Lending | null> }) {
  return <Answered answer={lending} ticker={name} page={page} first={first} name={TITLE} limit="instrument">{(came) => (came ? <Standards {...came} /> : null)}</Answered>
}
