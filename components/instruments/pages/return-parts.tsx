'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { changeTone, formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { MULTIPLIED, NO_PARTS, partRows, partScale, type PartsAnswer, type PartsOf, type ReturnPeriod } from '@/lib/instruments/return-parts'
import styles from './Figure.module.css'

const PERCENT = { kind: 'percent' } as const
/** The long horizon it opens on, or the longest there is. */
const OPENS_ON = '10Y'

/** Where the return of a market came from, one period at a time: a bar for each part, all of them from one zero and on one scale. */
function ReturnParts({ title, periods, fund, own, money }: Omit<PartsOf, 'parts'> & { title: string; periods: readonly ReturnPeriod[] }) {
  const [key, choose] = useState(OPENS_ON), period = periods.find((one) => one.key === key) ?? periods[periods.length - 1]
  const { from, to, yearly, basis, total, currency } = period, rows = partRows(period, { own, money }), written = formatSignedInstrumentValue(total, PERCENT)
  const notes = [...(rows.filter(({ value }) => value !== null).length > 1 ? [MULTIPLIED] : [])]
  return (
    <InstrumentPanel
      meta={`${yearly ? 'Return a year' : 'Return over 1 year'}, ${basis}${money && (currency !== null || fund) ? `, in ${moneyWords(money)}` : ''}`}
      actions={<ChoiceRow><ChoiceControl label="Period" options={periods.map((one) => ({ key: one.key, label: one.key }))} value={period.key} onChange={choose} analyticsId="instrument_return_parts" /></ChoiceRow>}
      note={<>{notes.join(' ')}{fund ? <>{notes.length ? ' ' : ''}These are the figures of the fund {fund.href ? <Link prefetch={false} href={fund.href} data-analytics-id="instrument_return_parts_fund">{fund.name}</Link> : fund.name}, after its cost. The local currency’s change is included in the price.</> : null}</>}
    >
      <p className={styles.figure} aria-live="polite"><strong data-tone={changeTone(written, 'price')}>{written}</strong> <span>{formatInstrumentDate(from)} to {formatInstrumentDate(to)}</span></p>
      <RankedBars ariaLabel={title} unit={PERCENT} signed="price" even {...partScale(periods)} rows={rows} />
    </InstrumentPanel>
  )
}

/** Longer than any in every line that can wrap, so that no machine's letters need one more: laid out unseen, it is the room of an answer that is still being read. */
const roomOf = (rate: boolean): Omit<PartsOf, 'parts'> & { periods: readonly ReturnPeriod[] } => ({
  periods: ['1Y', '5Y', '10Y', 'All'].map((key) => ({ key, from: '2016-12-23', to: '2026-12-23', yearly: true, basis: 'without dividends', total: -1000, price: -10, dividends: 10, inPrice: false, currency: rate ? 10 : null, unsaid: {} })),
  fund: rate ? { name: 'The shares of the whole market of a country with a long name', href: null } : null, own: 'TWD', money: 'GBP',
})

/** The same block for an index and for the market of a country. `rate`: whether an exchange rate can be a part. One that comes late keeps the room it was given. */
export function ReturnPartsBlock({ title, answer, here, rate, waiting, ...at }: {
  title: string
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
  answer: Promise<PartsAnswer>
  /** The same, when it was here as the page was laid out. */
  here: PartsAnswer | null
  rate: boolean
  /** The place that waits, for a backend that does not say where a return came from. */
  waiting: ReactNode
}) {
  const inRoom = (inside: ReactNode) => (here ? inside : <InPlaceOf place={<ReturnParts title={title} {...roomOf(rate)} />}>{inside}</InPlaceOf>)
  return (
    <Answered answer={here ?? answer} ticker={at.name} {...at} name={title} limit="instrument" around={inRoom}>
      {(came) => {
        if (!came) return inRoom(waiting)
        const { parts, ...words } = came
        return inRoom(parts.none ? <InstrumentPanel><MissingValue variant="label" subject={title} reason={NO_PARTS[parts.none]} /></InstrumentPanel> : <div className={styles.drawn}><ReturnParts title={title} periods={parts.periods} {...words} /></div>)
      }}
    </Answered>
  )
}
