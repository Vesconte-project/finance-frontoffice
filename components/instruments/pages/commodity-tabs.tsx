'use client'

import CurveChart from '@/components/charts/CurveChart'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { ReactNode } from 'react'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { BETWEEN, type BlockAt, type Deliveries, type LinkedCurrencies, type NoChange, type QuartersBeside, type StudyAnswer } from '@/lib/instruments/markets'

const SPAN: Readonly<Record<string, string>> = { '1W': '1 week', '1M': '1 month', '6M': '6 months', '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
const NO_CHANGE: Readonly<Record<NoChange, string>> = {
  contract_unknown: 'No change since the day before: which contract that price was of is not known.',
  no_price_before: 'No change since the day before: this contract had no price that day.',
}
/** How far the price of a commodity moved over each period. No percent is made from or to a price of zero or less, so a period can have none.
 * The change since the first price is on the chart: over decades it is so large that no other bar could be read beside it. */
export function PeriodsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Change by period'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="24rem">
      {({ chapter, title: of, value, basis, noChange, across }) => (
        <InstrumentPanel meta={chapter && value ? `${of}, to ${formatInstrumentDate(value.date)}` : undefined} note={chapter && basis === 'front contract' ? `These changes include the step in price when the front contract changes month, and nobody earns that step.${noChange ? ` ${NO_CHANGE[noChange]}` : ''}` : undefined}>
          {chapter ? <RankedBars
            ariaLabel="Change of the price by period" unit={{ kind: 'percent' }} signed="price"
            rows={chapter.view.ranges.filter(({ key }) => Object.hasOwn(SPAN, key)).map(({ key, changes: [change] }) => ({ key, name: SPAN[key], value: change?.value ?? null, missing: 'Price below zero', ...(across.includes(key) ? { basis: BETWEEN } : {}) }))}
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

const PERCENT = { kind: 'percent' } as const, LINK = { kind: 'index', decimals: 2 } as const
const BESIDE = { shares: 'Shares', bonds: 'Bonds' } as const

/** Each quarter as a dot: what shares or bonds returned, and how far the price moved. That two fell together says nothing of why. */
export function QuartersBlock({ name, page, first, quarters, waiting }: BlockAt & { quarters: Promise<Answer<QuartersBeside | null>>; waiting: ReactNode }) {
  const title = `${name} and other assets`
  return (
    <Answered answer={quarters} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="var(--quarters-room)" around={(inside) => <div className={styles.quartersRoom}>{inside}</div>}>
      {(data) => (data ? (
        <SwitchPanel
          metas={Object.fromEntries(data.beside.map(({ key, unknown }) => [key, `One dot for each quarter. ${data.title}${unknown ? `. Inflation is not known in ${unknown} of them` : ''}`]))}
          choices={[{ key: 'other', label: 'Compare', options: data.beside.map(({ key }) => ({ key, label: BESIDE[key] })) }]}
          views={Object.fromEntries(data.beside.map(({ key, name: fund, quarters: held, unknown }) => [key, (
            <ScatterPath
              key={key} ariaLabel={`${name} and ${key}, by quarter`} itemName="Quarter"
              items={held.map(({ quarter, own, other, high }) => ({ key: quarter, name: formatInstrumentDate(quarter), x: other, y: own, filled: high === true }))}
              x={{ label: `${fund}, return`, unit: PERCENT, signed: true }} y={{ label: `${name}, price change`, unit: PERCENT, signed: true }}
              {...(data.high ? { filledLabel: data.high, plainLabel: unknown ? 'Not above, or not known' : 'Other quarters' } : {})}
            />
          )]))}
        />
      ) : waiting)}
    </Answered>
  )
}

const YEARS = { '5Y': '5 years', '10Y': '10 years' } as const
/** The currencies that moved with or against the price beyond what chance finds among so many, or that there is none. Neither is said to move the other. */
export function CurrenciesBlock({ name, page, currencies, waiting }: Omit<BlockAt, 'first'> & { currencies: Promise<Answer<LinkedCurrencies | null>>; waiting: ReactNode }) {
  const title = 'Linked currencies'
  return (
    <Answered answer={currencies} name={title} ticker={name} page={page} limit="instrument" minHeight="var(--currencies-room)" around={(inside) => <div className={styles.currenciesRoom}>{inside}</div>}>
      {(data) => (data ? (
        <SwitchPanel
          metas={Object.fromEntries(data.windows.map(({ key, to, compared }) => [key, `${compared} currencies compared, each in US dollars, by month, to ${formatInstrumentDate(to)}. ${data.title}`]))}
          choices={[{ key: 'years', label: 'Period', defaultValue: data.windows[data.windows.length - 1].key, options: data.windows.map(({ key }) => ({ key, label: YEARS[key] })) }]}
          views={Object.fromEntries(data.windows.map(({ key, compared, currencies: held }) => [key, held.length ? (
            <div key={key} className={styles.said}>
              <p>{held.length} of the {compared} moved with or against the price in these {YEARS[key]}, more than chance explains. 1 is always together, −1 always opposite.</p>
              <RankedBars ariaLabel={`Correlation of currencies with ${name}`} unit={LINK} signed="neutral" max={1} wide={8} rows={held.map(({ id, name: label, href, tie }) => ({ key: id, name: label, href, value: tie }))} />
            </div>
          ) : <p key={key} className={styles.none}>No currency was clearly linked to the price in these {YEARS[key]}. We compared {compared}.</p>]))}
        />
      ) : waiting)}
    </Answered>
  )
}
