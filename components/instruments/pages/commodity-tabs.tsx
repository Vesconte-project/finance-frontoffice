'use client'

import CurveChart from '@/components/charts/CurveChart'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { ReactNode } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { BlockAt, Deliveries, StudyAnswer } from '@/lib/instruments/markets'

const SPAN: Readonly<Record<string, string>> = { '1W': '1 week', '1M': '1 month', '6M': '6 months', '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
/** How far the price of a commodity moved over each period. No percent is made from or to a price of zero or less, so a period can have none.
 * The change since the first price is on the chart: over decades it is so large that no other bar could be read beside it. */
export function PeriodsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Change by period'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="24rem">
      {({ chapter, title: of, value, basis }) => (
        <InstrumentPanel meta={chapter && value ? `${of}, to ${formatInstrumentDate(value.date)}` : undefined} note={chapter && basis === 'front contract' ? 'These changes include the step in price when the front contract changes month, and nobody earns that step.' : undefined}>
          {chapter ? <RankedBars
            ariaLabel="Change of the price by period" unit={{ kind: 'percent' }} signed="price"
            rows={chapter.view.ranges.filter(({ key }) => Object.hasOwn(SPAN, key)).map(({ key, changes: [change] }) => ({ key, name: SPAN[key], value: change?.value ?? null, missing: 'Price below zero' }))}
          /> : <MissingValue variant="label" subject={title} reason="No rate" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/**
 * What is paid on one day for each month of delivery. It is no forecast and no gain, so no change is made between two of them.
 * A commodity without contracts by month has no such chapter; for one whose contracts are not read yet, `waiting` stands in its place.
 */
export function DeliveriesChapter({ name, page, first, deliveries, waiting }: BlockAt & { deliveries: Promise<Answer<Deliveries>>; waiting: ReactNode }) {
  const title = 'Price by delivery month', around = (inside: ReactNode) => <ResearchChapter id="deliveries" label={title}>{inside}</ResearchChapter>
  return (
    <Answered answer={deliveries} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="29rem" around={around}>
      {({ missing, terms, lines, unit, counted, without }) => (missing === 'no_source' ? null : missing === 'not_yet' ? waiting : around(
        <InstrumentPanel meta={counted ? `Paid on one day, ${counted}. Not a forecast` : undefined} note={[...(without ? [`${without} ${without === 1 ? 'month' : 'months'} without a price that day`] : []), ...(lines.length === 1 ? ['No prices kept from a year before'] : [])].join('. ') || undefined}>
          {missing ? <MissingValue variant="label" subject={title} reason="No rate" /> : <CurveChart ariaLabel={`${name}, price by delivery month`} axisLabel="Delivery month" unit={unit} terms={terms} minorKeys={terms.flatMap(({ key }) => (key.endsWith('-01') ? [] : [key]))} lines={lines} missing="No price" broken />}
        </InstrumentPanel>
      ))}
    </Answered>
  )
}
