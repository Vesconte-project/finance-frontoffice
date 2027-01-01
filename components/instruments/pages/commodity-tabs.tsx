'use client'

import CurveChart from '@/components/charts/CurveChart'
import FallsChart from '@/components/charts/FallsChart'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import LinkFigures from '@/components/instruments/LinkFigures'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { Suspense, use, type ReactNode } from 'react'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY } from '@/lib/instruments/indicator'
import { doubtWords, LINK, SCALE } from '@/lib/instruments/links'
import { ACROSS_RATES_ALONE } from '@/lib/instruments/rate-sources'
import { recountedNote } from '@/lib/instruments/recounted'
import { acrossPeriods, BETWEEN, earlyNote, noChangeShort, noChangeWords, SPAN, type BlockAt, type ByMonth, type CommodityBeside, type Deliveries, type Falls, type MarketLine, type NoChange, type PeriodChange, type Periods } from '@/lib/instruments/markets'

const PERCENT = { kind: 'percent' } as const
export const TRADED = 'traded', REAL = 'real'
/** The same block before and after inflation. What there is none of after inflation says why. */
export const PRICES = { key: 'prices', label: 'Prices', options: [{ key: TRADED, label: 'As traded' }, { key: REAL, label: 'After inflation' }] } as const satisfies PanelChoice
const NO_INDEX = 'There is no current index of consumer prices to compare this price with.'
/** A title that says what its month is of is a sentence by itself. */
const afterWords = ({ title, counted, month }: Pick<ByMonth, 'title' | 'counted' | 'month'>, index: string, months: string, without: number) =>
  `${title}${month ? `. ${counted.charAt(0).toUpperCase()}${counted.slice(1)}` : `, ${counted}`}, after ${index}, ${months}${without ? `. ${without} ${without === 1 ? 'month' : 'months'} without an index left out` : ''}`

function Bars({ changes, across = [], noChanges = {} }: { changes: readonly PeriodChange[] } & Partial<Pick<Periods, 'across' | 'noChanges'>>) {
  return (
    <RankedBars
      ariaLabel="Change of the price by period" unit={PERCENT} signed="price"
      rows={changes.filter(({ key }) => Object.hasOwn(SPAN, key)).map(({ key, value, late, missing = noChanges[key] ? noChangeShort(noChanges[key]) : 'Price below zero' }) => ({ key, name: SPAN[key], value, missing, basis: [late, across.includes(key) && BETWEEN].filter(Boolean).join(', ') }))}
    />
  )
}

/** Several things said under one block, or nothing. */
const together = (...said: readonly (string | null | undefined)[]) => said.filter(Boolean).join(' ') || undefined

/** What is said beside the change after inflation, once it is here. */
function OfReal({ beside }: { beside: Promise<Answer<ByMonth | null>> }) {
  const came = use(beside), data = came.state === 'ready' ? came.data : null
  return !data?.real?.to ? null : afterWords(data, data.real.index, `to ${formatInstrumentDate(data.real.to)}`, data.real.without)
}
/** The same under it. The line can end before the newest month of the price, and is then of no early estimate. */
function UnderReal({ beside, note }: { beside: Promise<Answer<ByMonth | null>>; note?: string }) {
  const came = use(beside), data = came.state === 'ready' ? came.data : null
  return data?.real?.to ? together(note, earlyNote(data, data.real.to)) ?? null : null
}
/** The daily price and the average of a month are two prices of one thing. */
const TWO_PRICES = 'As traded follows daily contracts and this follows monthly averages: the gap between them is not only inflation.'

/** The same where the month is of another price than a contract's: its title says of what. */
const OTHER_PRICE = 'As traded follows futures, and this another price by month: the gap between them is not only inflation.'

const steps = (which: string, include = 'include') => `${which} ${include} the step between two contracts, which nobody earns.`
/** Of the months of the front contract, where it is not known which changes have one. */
const canStep = (which: string) => steps(which, 'can include')
/** Over up to a month a change is of one contract, and has no such step. */
const LONGER = steps('Changes over more than a month')
/** What the changes on the page include, and each reason for none said once with all that it is of. */
function noteOf({ traded, noChange, noChanges, ofOne }: Periods): string {
  const shown = traded?.changes.filter(({ key }) => Object.hasOwn(SPAN, key)) ?? [], over = new Map<NoChange, string[]>()
  const none = (why: NoChange | null | undefined, words: string) => { if (why) over.set(why, [...over.get(why) ?? [], words]) }
  none(noChange, 'since the day before')
  for (const { key, late } of shown) none(noChanges[key], late ?? `over ${SPAN[key]}`)
  return [!ofOne ? steps('These changes') : shown.some(({ key, value }) => value !== null && !['1W', '1M'].includes(key)) ? LONGER : '', ...[...over].map(([why, words]) => `${noChangeWords(words, why)}.`)].filter(Boolean).join(' ')
}
/** The line by month, or null without one: its title and what is said under its figures can take a row more. While it is not known there is room for what can be said. */
type Placed = { line: MarketLine | null | undefined }
/** Its title, or while that is not known one as long as they come. */
const titleOf = (name: string, line: Placed['line']) => line?.title ?? (line === undefined ? `${name} (NYMEX), front futures contract, average of the month’s daily closes` : `${name}, average of the month`)
/** The block with nothing in it, as tall as it will be: a price by day has every period, and one by month none under six months. Read in a chosen money, its exchange rates can be from two sources. */
function PeriodsPlace({ name, daily, line, converted }: Pick<Placed, 'line'> & { name: string; daily: boolean; converted: boolean }) {
  const changes = Object.keys(SPAN).slice(daily ? 0 : 2).map((key) => ({ key, value: 0 }))
  return <SwitchPanel meta={daily ? `${name}, front futures contract, daily close, to ${formatInstrumentDate('2026-12-24')}` : `${titleOf(name, line)}, to ${formatInstrumentDate('2026-12')}`} note={together(daily ? LONGER : line === undefined || line?.month?.front ? canStep('These changes') : null, converted ? ACROSS_RATES_ALONE : null)} choices={[PRICES]} views={{ [TRADED]: <Bars changes={changes} /> }} />
}

/** What comes after the lines were not known takes the room that was kept for the longest of them, and no less. */
const Kept = ({ place, children }: { place: ReactNode; children: ReactNode }) => <InPlaceOf place={place}><div className={styles.kept}>{children}</div></InPlaceOf>

/** How far the price of a commodity moved over each period, and by month after inflation (`beside`), which has its own answer and holds nothing back. No percent is made from or to a price of zero or less, so a period can have none.
 * The change since the first price is on the chart: over decades it is so large that no other bar could be read beside it. */
export function PeriodsBlock({ name, page, first, periods, beside: months, daily, converted, line }: BlockAt & Placed & { periods: Promise<Answer<Periods>>; /** Null for one known to have no price by month. */ beside: Promise<Answer<ByMonth | null>> | null; /** The page is on a price by day. */ daily: boolean; /** It is read in a money that was chosen. */ converted: boolean }) {
  const title = 'Change by period', place = <PeriodsPlace name={name} daily={daily} line={line} converted={converted} />
  return (
    <Answered answer={periods} name={title} ticker={name} page={page} first={first} limit="instrument" compact around={(inside) => <InPlaceOf place={place}>{inside}</InPlaceOf>}>
      {(data) => {
        const { title: of, traded, front, across, noChanges, ofOne, monthly, month } = data, beside = monthly ? months : null, stepped = month?.front ? canStep('These changes') : undefined
        const own = traded ? !traded.changes.length ? <MissingValue variant="label" subject={title} reason="Only one month" /> : <Bars changes={traded.changes} across={ofOne ? [] : across} noChanges={noChanges} /> : <MissingValue variant="label" subject={title} reason="No rate" />
        const panel = (
          <SwitchPanel
            metas={{ [TRADED]: traded ? `${of}, to ${formatInstrumentDate(traded.to)}` : undefined, [REAL]: beside ? <Suspense><OfReal beside={beside} /></Suspense> : undefined }}
            notes={{ [TRADED]: !traded?.changes.length ? undefined : together(...(front ? [noteOf(data)] : [stepped, earlyNote(traded, traded.to)]), acrossPeriods(traded.changes)), [REAL]: beside ? <Suspense><UnderReal beside={beside} note={!front ? stepped : month && !month.front ? OTHER_PRICE : together(TWO_PRICES, stepped)} /></Suspense> : undefined }}
            choices={[beside ? PRICES : { ...PRICES, options: PRICES.options.slice(0, 1) }]}
            views={{
              [TRADED]: own,
              [REAL]: beside ? (
                <Answered answer={beside} name="Change after inflation" ticker={name} page={page} limit="instrument" compact around={(inside) => <InPlaceOf place={own}>{inside}</InPlaceOf>}>
                  {(data) => (!data ? <BeingBuilt size="inline">How far the price moved over each period once inflation is taken out.</BeingBuilt> : data.real ? <Bars changes={data.real.changes} /> : <p className={styles.none}>{NO_INDEX}</p>)}
                </Answered>
              ) : null,
            }}
          />
        )
        return !converted && (daily || line !== undefined) ? panel : <Kept place={place}>{panel}</Kept>
      }}
    </Answered>
  )
}

/** Five falls that are nobody's, one of them not over, for the room they take: what stands under them must not move. */
const FIVE: Falls = {
  since: '1960-01', points: [{ date: '1960-01', value: 0 }, { date: '2026-11', value: -20 }],
  falls: [1965, 1975, 1985, 1995, 2005].map((year, place) => ({
    key: `${year}`, label: `Low in ${formatInstrumentDate(`${year + 2}-01`)}`, depth: -50, from: `${year}-01`, low: `${year + 2}-01`, monthsDown: 24, path: [{ step: 0, value: 0 }, { step: 24, value: -50 }],
    ...(place ? { recovered: `${year + 5}-01`, monthsBack: 36, now: null } : { recovered: null, monthsBack: null, now: -26.2 }),
  })),
}
const FallsPlace = ({ name, line }: Placed & { name: string }) => <SwitchPanel meta={`${titleOf(name, line)}, ${spanOf(FIVE, '2026-11')}`} note={line === undefined || line?.month?.front ? canStep('Falls') : undefined} choices={[PRICES]} views={{ [TRADED]: <FallsChart ariaLabel="Below the last high" data={FIVE} /> }} />

/** Fewer than five keep the room of five, so that they move nothing when they come late: a few rows are left empty, and never the room of a drawing. */
function PriceFalls({ falls, of = 'Below the last high' }: { falls: Falls; /** What the line is, for who hears it. */ of?: string }) {
  const drawn = <FallsChart ariaLabel={of} data={falls} />, many = falls.falls.length
  return many && many < FIVE.falls.length && falls.points.length ? <InPlaceOf place={<FallsChart ariaLabel="Below the last high" data={FIVE} />}><div>{drawn}</div></InPlaceOf> : drawn
}

const spanOf = ({ since }: Falls, to: string) => `${formatInstrumentDate(since)} to ${formatInstrumentDate(to)}`
/** The deepest falls of the price by month. The two lines begin in different months, and each says its own. */
export function FallsBlock({ name, page, first, byMonth, line, waiting }: BlockAt & Placed & { byMonth: Promise<Answer<ByMonth | null>>; waiting: ReactNode }) {
  const title = 'Deepest falls', place = <FallsPlace name={name} line={line} />
  return (
    <Answered answer={byMonth} name={title} ticker={name} page={page} first={first} limit="instrument" compact around={(inside) => <InPlaceOf place={place}>{inside}</InPlaceOf>}>
      {(data) => {
        if (!data) return waiting
        const { title: of, falls, real, to, month } = data, stepped = month?.front ? canStep('Falls') : undefined
        const zero = <p className={styles.none}>The price was zero or less in one month, so its falls have no percentage.</p>
        // A price with falls of its own was never zero: what is missing is on the side of the price index.
        const none = falls ? <p className={styles.none}>{real?.breaks ? `No falls across a change of the index. ${recountedNote(real.breaks, real.index)}` : 'The falls after inflation are not calculated.'}</p> : zero
        const panel = (
          <SwitchPanel
            metas={{ [TRADED]: falls ? `${of}, ${spanOf(falls, to)}` : of, [REAL]: real?.falls ? afterWords(data, real.index, spanOf(real.falls, real.to ?? to), real.without) : undefined }}
            notes={{ [TRADED]: falls?.falls.length ? together(stepped, earlyNote(data, to)) : undefined, [REAL]: real?.falls?.falls.length ? together(stepped, earlyNote(data, real.to ?? to)) : undefined }}
            choices={[PRICES]}
            views={{
              [TRADED]: falls ? <PriceFalls key={TRADED} falls={falls} /> : zero,
              [REAL]: !real ? <p className={styles.none}>{NO_INDEX}</p> : real.falls ? <PriceFalls key={REAL} falls={real.falls} of="Below the last high, after inflation" /> : none,
            }}
          />
        )
        return line !== undefined ? panel : <Kept place={place}>{panel}</Kept>
      }}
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
