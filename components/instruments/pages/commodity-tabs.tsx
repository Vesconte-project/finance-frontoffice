'use client'

import CurveChart from '@/components/charts/CurveChart'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import LinkFigures from '@/components/instruments/LinkFigures'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { ReactNode } from 'react'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY } from '@/lib/instruments/indicator'
import { doubtWords, LINK, SCALE } from '@/lib/instruments/links'
import type { BlockAt, CommodityBeside, Deliveries, MarketLine } from '@/lib/instruments/markets'

const PERCENT = { kind: 'percent' } as const
/** The line by month, or null without one. */
type Placed = { line: MarketLine | null | undefined }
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

const BESIDE = { shares: 'Shares', bonds: 'Bonds' } as const

/** In place of figures that will not come: why, and not that they are being built. */
const Apart = ({ from, room, within }: { from: string; room: string; /** Where `room` is told, for one that keeps that of the figures. */ within: string }) => (
  <div className={within}><InstrumentPanel state="notice" minHeight={room}><p className={styles.none}>The monthly price is of the front contract, and one contract gives way to the next. Its changes include the step between the two, so they are not compared with {from}.</p></InstrumentPanel></div>
)
/** The room of one that has this to say is that of its words, when it is known before the answer. */
const APART = '9rem'

/** Each quarter as a dot: what shares or bonds returned, and how far the price moved. That two fell together says nothing of why. */
export function QuartersBlock({ name, page, first, quarters, line, waiting }: BlockAt & Placed & { quarters: Promise<Answer<CommodityBeside['quarters']>>; waiting: ReactNode }) {
  const title = `${name} and other assets`, room = line?.month?.front ? APART : 'var(--quarters-room)'
  return (
    <Answered answer={quarters} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight={room} around={(inside) => <div className={styles.quartersRoom}>{inside}</div>}>
      {(data) => (data && 'missing' in data ? <Apart from="shares or bonds" room={room} within={styles.quartersRoom} /> : data ? (
        <div className={`${styles.quartersRoom} ${styles.quartersHeld}`}>
          <SwitchPanel
            metas={Object.fromEntries(data.beside.map(({ key, unknown, quarters: held }) => [key, `One dot for each quarter${held.at(-1)?.early ? ', the last with an early estimate' : ''}. ${data.title}${unknown ? `. Inflation is not known in ${unknown} of them` : ''}`]))}
            choices={[{ key: 'other', label: 'Compare', options: data.beside.map(({ key }) => ({ key, label: BESIDE[key] })) }]}
            views={Object.fromEntries(data.beside.map(({ key, name: fund, quarters: held, unknown }) => [key, (
              <ScatterPath
                key={key} ariaLabel={`${name} and ${key}, by quarter`} itemName="Quarter"
                items={held.map(({ quarter, own, other, high, early }) => ({ key: quarter, name: `${formatInstrumentDate(quarter)}${early ? `, ${EARLY.toLowerCase()}` : ''}`, x: other, y: own, filled: high === true }))}
                x={{ label: `${fund}, return`, unit: PERCENT, signed: true }} y={{ label: `${name}, price change`, unit: PERCENT, signed: true }}
                {...(data.high ? { filledLabel: data.high, plainLabel: unknown ? 'Not above, or not known' : 'Other quarters' } : {})}
              />
            )]))}
          />
        </div>
      ) : waiting)}
    </Answered>
  )
}

const YEARS = { '5Y': '5 years', '10Y': '10 years' } as const
/** Every currency that was compared with the price, the closest first, with its range and its luck. Neither is said to move the other. */
export function CurrenciesBlock({ name, page, currencies, line, waiting }: Omit<BlockAt, 'first'> & Placed & { currencies: Promise<Answer<CommodityBeside['currencies']>>; waiting: ReactNode }) {
  const title = 'Currencies and the price', room = line?.month?.front ? APART : 'var(--currencies-room)'
  return (
    <Answered answer={currencies} name={title} ticker={name} page={page} limit="instrument" minHeight={room} around={(inside) => <div className={styles.currenciesRoom}>{inside}</div>}>
      {(data) => (data && 'missing' in data ? <Apart from="currencies" room={room} within={styles.currenciesRoom} /> : data ? (
        <div className={`${styles.currenciesRoom} ${styles.currenciesHeld}`}>
          <SwitchPanel
            metas={Object.fromEntries(data.windows.map(({ key, to, early, compared }) => [key, `${compared} currencies compared, each in US dollars, by month, to ${formatInstrumentDate(to)}${early ? `, ${EARLY.toLowerCase()}` : ''}. ${data.title}`]))}
            choices={[{ key: 'years', label: 'Period', defaultValue: data.windows[data.windows.length - 1].key, options: data.windows.map(({ key }) => ({ key, label: YEARS[key] })) }]}
            views={Object.fromEntries(data.windows.map(({ key, currencies: held }) => [key, (
              <div key={key} className={styles.said}>
                <p>{SCALE}</p>
                <RankedBars ariaLabel={`Correlation of currencies with ${name}`} unit={LINK} signed="neutral" max={1} wide={8} rows={held.map(({ id, name: label, href, link }) => ({ key: id, name: label, href, value: link?.value ?? null, missing: 'Did not move', under: link ? doubtWords(link) : undefined }))} />
                <LinkFigures caption={`Links of currencies with ${name}, ${YEARS[key]}`} each="Months" rows={held.flatMap(({ id, name: label, link }) => (link ? [{ key: id, name: label, link }] : []))} />
              </div>
            )]))}
          />
        </div>
      ) : waiting)}
    </Answered>
  )
}
