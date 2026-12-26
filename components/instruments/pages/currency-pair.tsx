'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Room from '@/components/instruments/Room'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { FundInMoneys } from '@/lib/instruments/fund-in-moneys'
import type { PairView, TwoPlaces } from '@/lib/instruments/two-places'

/** The blocks of a currency that set it beside another one: its rates, and what a fund returned in each. */
type Asked<T> = {
  /** The currency's name. */
  name: string
  /** The address the reader is at. */
  page: string
  answer: Promise<Answer<T | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<T | null> | null
  /** One that comes late says a limit itself: its place is already on the page, and would stand empty. */
  first?: Promise<Answer<unknown>>
  /** The place that waits, drawn where one of the two currencies has no such figure. */
  waiting: ReactNode
}

function Pair({ name, page, answer, here, first, waiting, title, heading = false, meta, view, reference }: Asked<TwoPlaces> & { title: string; /** It stands in no chapter. */ heading?: boolean; meta?: string; view: (places: TwoPlaces) => PairView | null; reference?: { value: number; label: string } }) {
  return (
    <Room late={!here} phone="35rem" wide="36rem">
      <Answered answer={here ?? answer} name={title} ticker={name} page={page} first={here ? first : undefined} limit="instrument" minHeight="0">
        {(places) => {
          const pair = places && view(places)
          return pair ? (
            <InstrumentPanel title={heading ? title : undefined} meta={meta} note={pair.note}>
              <SeriesChart ariaLabel={title} headline="level" unit={pair.unit} series={pair.series} ranges={pair.ranges} defaultRange="10Y" gaps={pair.gaps} gap={pair.gap} reference={reference} />
            </InstrumentPanel>
          ) : waiting
        }}
      </Answered>
    </Room>
  )
}

export const PolicyRatesBlock = (at: Asked<TwoPlaces>) => <Pair {...at} title="Policy rates" heading view={({ policy }) => policy} />
export const YieldsBlock = (at: Asked<TwoPlaces>) => <Pair {...at} title="Yields in both currencies" meta="10-year government bonds" view={({ yields }) => yields} />
export const AfterInflationBlock = (at: Asked<TwoPlaces>) => <Pair {...at} title="Policy rate after inflation" view={({ afterInflation }) => afterInflation} reference={{ value: 0, label: 'Same as inflation' }} />

const PERCENT = { kind: 'percent' } as const
export function FundReturnBlock({ name, page, answer, here, first, waiting }: Asked<FundInMoneys & { fund: string }>) {
  const title = 'Fund return by currency'
  return (
    <Room late={!here} phone="31rem" wide="31rem">
      <Answered answer={here ?? answer} name={title} ticker={name} page={page} first={here ? first : undefined} limit="instrument" minHeight="0">
        {(data) => (data ? (
          <InstrumentPanel meta={data.fund} note={<>{data.open ? <>{data.open.year} goes to <time dateTime={data.open.to}>{formatInstrumentDate(data.open.to)}</time>. </> : null}Exchange rate is the total less the return in {data.from}.</>}>
            <Columns layout="grouped" signed ariaLabel="Return by year in each currency" itemName="Year" unit={PERCENT} series={data.series} items={data.columns} totalLabel={data.totalLabel} height="17rem" history />
          </InstrumentPanel>
        ) : waiting)}
      </Answered>
    </Room>
  )
}
