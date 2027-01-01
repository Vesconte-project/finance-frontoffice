'use client'

import CurveChart from '@/components/charts/CurveChart'
import FallsChart from '@/components/charts/FallsChart'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InRoomOf from '@/components/instruments/InRoomOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import LinkFigures from '@/components/instruments/LinkFigures'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { Suspense, use, useEffect, useState, type ReactNode } from 'react'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY } from '@/lib/instruments/indicator'
import { doubtWords, LINK, SCALE } from '@/lib/instruments/links'
import { ACROSS_RATES_ALONE } from '@/lib/instruments/rate-sources'
import { recountedNote } from '@/lib/instruments/recounted'
import { acrossPeriods, BETWEEN, earlyNote, noChangeShort, noChangeWords, SPAN, type BlockAt, type ByMonth, type CommodityBeside, type Deliveries, type Falls, type MarketLine, type NoChange, type PeriodChange, type Periods } from '@/lib/instruments/markets'
import { CHANGES_TITLE } from '@/lib/instruments/times'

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
/** What is said over or under a view, once its answer is here. `words`: what it will be about as long as, for its room until then. `kept`: that could not be known, and what came takes that room and no less. */
function Beside<T>({ of, words, kept, children }: { of: Promise<Answer<T>>; words?: string; kept?: boolean; children: (data: T) => ReactNode }) {
  const said = <Suspense fallback={words && !kept ? <InRoomOf words={words} /> : null}><Once of={of}>{children}</Once></Suspense>
  return words && kept ? <InRoomOf words={words}>{said}</InRoomOf> : said
}
function Once<T>({ of, children }: { of: Promise<Answer<T>>; children: (data: T) => ReactNode }) {
  const came = use(of)
  return came.state === 'ready' ? children(came.data) ?? null : null
}

/** What is by month, for a price that came with no line by month. It is found out after the page is drawn when the price is late. */
function useGone(periods: Promise<Answer<Periods>>): readonly string[] {
  const [none, setNone] = useState(false)
  useEffect(() => {
    let here = true
    void periods.then((came) => { if (here && came.state === 'ready') setNone(!came.data.monthly) })
    return () => { here = false }
  }, [periods])
  return none ? [REAL] : []
}
/** No figure by month came: it has no such line and will have none, or has one and its figures are not sent yet, which `children` says. */
function NoMonths({ periods, children }: { periods: Promise<Answer<Periods>>; children: ReactNode }) {
  const came = use(periods)
  return came.state === 'ready' && !came.data.monthly ? <p className={styles.none}>This price has no monthly figures.</p> : children
}

const YEARLY = 'yearly'
/** The line by month, or null without one. Undefined while it is not known. */
type Placed = { line: MarketLine | null | undefined }
/** Its title, or while that is not known one as long as they come. */
const titleOf = (name: string, line: Placed['line']) => line?.title ?? (line === undefined ? `${name} (NYMEX), front futures contract, average of the month’s daily closes` : `${name}, average of the month`)
type TimesOf = Omit<Parameters<typeof ReturnsBlock>[0], 'beside' | 'title'>
/** The periods with nothing in them, as tall as they will be: a price by day has every one, and one by month none under six months. */
const PeriodsPlace = ({ daily }: { daily: boolean }) => <Bars changes={Object.keys(SPAN).slice(daily ? 0 : 2).map((key) => ({ key, value: 0 }))} />

/**
 * How far the price of a commodity moved each year over each period, after inflation, and as other views how far it moved over each: as traded, and by month
 * after inflation (`months`), which has its own answer and holds nothing back. No percent is made from or to a price of zero or less, so a period can have none.
 * The change since the first price is on the chart: over decades it is so large that no other bar could be read beside it.
 */
export function PriceReturnsBlock({ periods, months, daily, converted, line, ...block }: TimesOf & Placed & { periods: Promise<Answer<Periods>>; /** Null for one known to have no price by month. */ months: Promise<Answer<ByMonth | null>> | null; /** The page is on a price by day. */ daily: boolean; /** It is read in a money that was chosen: its exchange rates can be from two sources. */ converted: boolean }) {
  const at = { ticker: block.name, page: block.page, limit: 'instrument', compact: true } as const, place = <PeriodsPlace daily={daily} />, gone = useGone(periods), kept = converted || (!daily && line === undefined)
  const over = daily ? `${block.name}, front futures contract, daily close, to ${formatInstrumentDate('2026-12-24')}` : `${titleOf(block.name, line)}, to ${formatInstrumentDate('2026-12')}`
  const under = together(daily ? LONGER : line === undefined || line?.month?.front ? canStep('These changes') : null, converted ? ACROSS_RATES_ALONE : null)
  const stepped = ({ month }: Pick<Periods, 'month'>) => (month?.front ? canStep('These changes') : undefined)
  return (
    <ReturnsBlock
      usual="commodity"
      {...block} title={CHANGES_TITLE}
      beside={{
        choices: [{ key: 'changes', label: 'Changes', options: [{ key: YEARLY, label: 'Yearly' }, ...PRICES.options.slice(0, months ? 2 : 1)], gone }],
        metas: {
          [TRADED]: <Beside of={periods} words={over} kept={kept}>{({ title, traded }) => (traded ? `${title}, to ${formatInstrumentDate(traded.to)}` : null)}</Beside>,
          ...(months ? { [REAL]: <Beside of={months}>{(data) => (data?.real?.to ? afterWords(data, data.real.index, `to ${formatInstrumentDate(data.real.to)}`, data.real.without) : null)}</Beside> } : {}),
        },
        notes: {
          [TRADED]: <Beside of={periods} words={under} kept={kept}>{(data) => (data.traded?.changes.length ? together(...(data.front ? [noteOf(data)] : [stepped(data), earlyNote(data.traded, data.traded.to)]), acrossPeriods(data.traded.changes)) : null)}</Beside>,
          // The line can end before the newest month of the price, and is then of no early estimate.
          ...(months ? { [REAL]: <Beside of={months}>{(after) => (after?.real?.to ? <><Beside of={periods}>{(data) => (!data.front ? stepped(data) : data.month && !data.month.front ? OTHER_PRICE : together(TWO_PRICES, stepped(data)))}</Beside>{' '}{earlyNote(after, after.real.to)}</> : null)}</Beside> } : {}),
        },
        views: {
          [TRADED]: (
            <Answered key={TRADED} answer={periods} name={CHANGES_TITLE} {...at} around={(inside) => <InPlaceOf place={place}>{inside}</InPlaceOf>}>
              {({ traded, across, noChanges, ofOne }) => (!traded ? <MissingValue variant="label" subject={CHANGES_TITLE} reason="No rate" /> : !traded.changes.length ? <MissingValue variant="label" subject={CHANGES_TITLE} reason="Only one month" /> : <Bars changes={traded.changes} across={ofOne ? [] : across} noChanges={noChanges} />)}
            </Answered>
          ),
          ...(months ? { [REAL]: (
            <Answered key={REAL} answer={months} name="Change after inflation" {...at} around={(inside) => <InPlaceOf place={place}>{inside}</InPlaceOf>}>
              {(data) => (!data ? <NoMonths periods={periods}><BeingBuilt size="inline">How far the price moved over each period once inflation is taken out.</BeingBuilt></NoMonths> : data.real ? <Bars changes={data.real.changes} /> : <p className={styles.none}>{NO_INDEX}</p>)}
            </Answered>
          ) } : {}),
        },
      }}
    />
  )
}

/** Five falls that are nobody's, one of them not over, for the room they take: what stands under them must not move. */
const FIVE: Falls = {
  since: '1960-01', points: [{ date: '1960-01', value: 0 }, { date: '2026-11', value: -20 }],
  falls: [1965, 1975, 1985, 1995, 2005].map((year, place) => ({
    key: `${year}`, label: `Low in ${formatInstrumentDate(`${year + 2}-01`)}`, dates: `${formatInstrumentDate(`${year}-01`)} to ${formatInstrumentDate(`${year + 5}-01`)}`, depth: -50, from: `${year}-01`, low: `${year + 2}-01`, monthsDown: 24, path: [{ step: 0, value: 0 }, { step: 24, value: -50 }],
    ...(place ? { recovered: `${year + 5}-01`, monthsBack: 36, now: null } : { recovered: null, monthsBack: null, now: -26.2 }),
  })),
}
const FivePlace = () => <FallsChart ariaLabel="Below the last high" data={FIVE} ranked />

/** Fewer than five keep the room of five, so that they move nothing when they come late: a few rows are left empty, and never the room of a drawing. */
function PriceFalls({ falls, of = 'Below the last high' }: { falls: Falls; /** What the line is, for who hears it. */ of?: string }) {
  const drawn = <FallsChart ariaLabel={of} data={falls} ranked />, many = falls.falls.length
  return many && many < FIVE.falls.length && falls.points.length ? <InPlaceOf place={<FivePlace />}><div>{drawn}</div></InPlaceOf> : drawn
}

/** Its deepest falls stand under a title that says from what size those of shares are counted: these are of any. */
const spanOf = ({ since }: Falls, to: string) => `${formatInstrumentDate(since)} to ${formatInstrumentDate(to)}, falls of any size`
const SHARES = 'shares', OWN = 'own', OWN_FALLS = 'Deepest falls'
/** The falls of shares beside the price, and as another view the deepest falls of the price itself by month, before and after inflation. The two lines begin in different months, and each says its own. */
export function PriceFallsBlock({ periods, months, line, ...block }: TimesOf & Placed & { periods: Promise<Answer<Periods>>; months: Promise<Answer<ByMonth | null>> | null }) {
  const none = <BeingBuilt size="inline">The largest drops from a peak, how long each lasted and how long recovery took.</BeingBuilt>
  const gone = useGone(periods)
  const own = (key: string, draw: (data: ByMonth) => ReactNode) => months && (
    <Answered key={key} answer={months} name={OWN_FALLS} ticker={block.name} page={block.page} limit="instrument" compact around={(inside) => <InPlaceOf place={<FivePlace />}>{inside}</InPlaceOf>}>
      {(data) => (data ? draw(data) : key === REAL ? <NoMonths periods={periods}>{none}</NoMonths> : none)}
    </Answered>
  )
  const stepped = ({ month }: ByMonth) => (month?.front ? canStep('Falls') : undefined)
  const said = (say: (data: ByMonth) => string | null | undefined, words?: string) => months && <Beside of={months} words={words} kept={line === undefined}>{(data) => (data ? say(data) : null)}</Beside>
  const zero = <p className={styles.none}>The price was zero or less in one month, so its falls have no percentage.</p>
  const traded = `${OWN}/${TRADED}`, real = `${OWN}/${REAL}`
  return (
    <FallsBlock
      usual="commodity"
      {...block}
      beside={{
        choices: [{ key: 'falls', label: 'Falls', options: [{ key: SHARES, label: 'Falls of shares' }, { key: OWN, label: 'Falls of the price' }] }, ...(months ? [{ ...PRICES, under: ['falls', OWN], gone } as const] : [])],
        metas: {
          [traded]: said(({ title, falls, to }) => (falls ? `${title}, ${spanOf(falls, to)}` : title), `${titleOf(block.name, line)}, ${spanOf(FIVE, '2026-11')}`),
          [real]: said((data) => (data.real?.falls ? afterWords(data, data.real.index, spanOf(data.real.falls, data.real.to ?? data.to), data.real.without) : null)),
        },
        notes: {
          [traded]: said((data) => (data.falls?.falls.length ? together(stepped(data), earlyNote(data, data.to)) : null), line === undefined || line?.month?.front ? canStep('Falls') : undefined),
          [real]: said((data) => (data.real?.falls?.falls.length ? together(stepped(data), earlyNote(data, data.real.to ?? data.to)) : null)),
        },
        views: {
          [OWN]: none,
          [traded]: own(TRADED, ({ falls }) => (falls ? <PriceFalls falls={falls} /> : zero)),
          // A price with falls of its own was never zero: what is missing is on the side of the price index.
          [real]: own(REAL, ({ falls, real: after }) => (!after ? <p className={styles.none}>{NO_INDEX}</p> : after.falls ? <PriceFalls falls={after.falls} of="Below the last high, after inflation" />
            : falls ? <p className={styles.none}>{after.breaks ? `No falls across a change of the index. ${recountedNote(after.breaks, after.index)}` : 'The falls after inflation are not calculated.'}</p> : zero)),
        },
      }}
    />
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
