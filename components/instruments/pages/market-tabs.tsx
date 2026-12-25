'use client'

import { Suspense, use, useState, type ReactNode } from 'react'
import Link from 'next/link'
import CurveChart from '@/components/charts/CurveChart'
import DensityStrips from '@/components/charts/DensityStrips'
import DotRows from '@/components/charts/DotRows'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import Histogram from '@/components/charts/Histogram'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import Related from '@/components/instruments/Related'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { CoinYears, DailyMoves, Deliveries, MarketRelated, MarketStudy, WorldMarkets, WorldRow } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'
import { withViewParam } from '@/lib/view-params'
import styles from './Market.module.css'

/** The blocks of indexes, coins, commodities and company credit that have figures, one for each place of `being-built.ts`. Each waits for its own answer. */
type At = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
}
type Study = Promise<Answer<MarketStudy>>
const MOVE = { kind: 'percent', decimals: 2 } as const

/** The first chapter: the line of one, with its readings. `money` is the reader's, for a coin and a commodity. */
export function StudyChapter({ name, page, label, study, range, money, waiting, bare }: Omit<At, 'first'> & { label: string; /** Known to have no readings, so its place is only the chart's. */ bare?: boolean; study: Study; range: string; money?: string; waiting?: ReactNode }) {
  const around = (inside: ReactNode) => <ResearchChapter id="study" label={label}><div className={styles.study} data-bare={bare || undefined}>{inside}</div></ResearchChapter>
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight="var(--study-height)" around={around}>
      {({ chapter, shares, missing }) => (chapter
        ? <InstrumentHero label={label === 'Growth' && !shares ? 'Level' : label} view={chapter.view} level={chapter.level} context={chapter.context} defaultRange={range} readings={chapter.level ? undefined : waiting} />
        : around(
          <InstrumentPanel minHeight="20rem">
            {missing === 'no_rate' && money
              ? <StatePrompt id="currency.rate.none" params={{ name: moneyWords(money) }} actions={(copy) => <Link prefetch={false} href={withViewParam(page, 'currency', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="price_in_dollars">{copy.primary}</Link>} />
              : <MissingValue variant="label" subject={label} reason="Not published" />}
          </InstrumentPanel>,
        ))}
    </Answered>
  )
}

const SPAN: Readonly<Record<string, string>> = { '1W': '1 week', '1M': '1 month', '6M': '6 months', '1Y': '1 year', '5Y': '5 years', '10Y': '10 years' }
/** How far the price of a commodity moved over each period. No percent is made from or to a price of zero or less, so a period can have none.
 * The change since the first price is on the chart: over decades it is so large that no other bar could be read beside it. */
export function PeriodsBlock({ name, page, first, study }: At & { study: Study }) {
  const title = 'Change by period'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="21rem">
      {({ chapter, title: of, value }) => (
        <InstrumentPanel meta={chapter && value ? `${of}, to ${formatInstrumentDate(value.date)}` : undefined}>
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
 * A commodity without contracts by month has no such chapter; for one whose contracts are not read yet, `waiting` stands in it.
 */
export function DeliveriesChapter({ name, page, first, deliveries, waiting }: At & { deliveries: Promise<Answer<Deliveries>>; waiting: ReactNode }) {
  const title = 'Price by delivery month', around = (inside: ReactNode) => <ResearchChapter id="deliveries" label={title}>{inside}</ResearchChapter>
  return (
    <Answered answer={deliveries} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="29rem" around={around}>
      {({ missing, terms, lines, unit, counted, without }) => (missing === 'no_source' ? null : around(missing === 'not_yet' ? waiting : (
        <InstrumentPanel meta={counted ? `Paid on one day, ${counted}. Not a forecast` : undefined} note={[...(without ? [`${without} ${without === 1 ? 'month' : 'months'} without a price that day`] : []), ...(lines.length === 1 ? ['No prices kept from a year before'] : [])].join('. ') || undefined}>
          {missing ? <MissingValue variant="label" subject={title} reason="No rate" /> : <CurveChart ariaLabel={`${name}, price by delivery month`} axisLabel="Delivery month" unit={unit} terms={terms} minorKeys={terms.flatMap(({ key }) => (key.endsWith('-01') ? [] : [key]))} lines={lines} missing="No price" broken />}
        </InstrumentPanel>
      )))}
    </Answered>
  )
}

/** What only an index of shares has. Before the answer says that this is another, the place is kept. */
export function OfShares({ study, children }: { study: Study; children: ReactNode }) {
  return <Suspense fallback={children}><Shares study={study}>{children}</Shares></Suspense>
}
function Shares({ study, children }: { study: Study; children: ReactNode }) {
  const came = use(study)
  return came.state === 'ready' && !came.data.shares ? null : children
}

/** Every index of shares, one table for those that count dividends and one for those that do not. */
export function WorldBlock({ name, page, first, id, world }: At & { id: string; world: Promise<Answer<WorldMarkets>> }) {
  const title = 'World markets'
  const columns = (periods: readonly string[]): SortColumn<WorldRow>[] => [
    { key: 'name', label: 'Index', value: (row) => row.name, cell: (row) => <span className={styles.market}>{row.id === id ? <strong>{row.name}</strong> : <Link prefetch={false} href={row.href}>{row.name}</Link>}{row.date ? <small>to {formatInstrumentDate(row.date)}</small> : null}</span> },
    ...periods.map((period): SortColumn<WorldRow> => ({
      key: period, label: period, numeric: true, value: (row) => row.changes[period],
      cell: (row) => { const value = row.changes[period]; return value === null ? <MissingValue reason="Not that old" /> : <span data-tone={changeTone(value, 'price')}>{formatInstrumentChange({ value, unit: 'percent' })}</span> },
    })),
  ]
  return (
    <Answered answer={world} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="48rem">
      {({ date, periods, groups }) => (
        <InstrumentPanel meta={`Each in its own currency, to ${formatInstrumentDate(date)}`}>
          {groups.map(({ basis, rows }) => {
            const heading = basis === 'with dividends' ? 'With dividends' : 'Without dividends'
            return (
              <section key={basis} className={styles.group}>
                <h3>{heading}</h3>
                <SortTable ariaLabel={`${title}, ${basis}`} columns={columns(periods)} rows={rows} rowKey={(row) => row.key} first="1Y" />
              </section>
            )
          })}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** How many days an index stood at each level. */
export function LevelsBlock({ name, page, first, study }: At & { study: Study }) {
  const title = 'Days at each level'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="23rem">
      {({ levels }) => (
        <InstrumentPanel>
          {levels ? <DensityStrips ariaLabel={title} unit={levels.unit} value={levels.value} valueLabel={formatInstrumentDate(levels.date)} rows={levels.rows} /> : <MissingValue variant="label" subject={title} reason="Not published" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** The same for one whose first answer came after the page was laid out as that of an index of shares. */
export function LateLevels(props: At & { study: Study }) {
  return <Suspense fallback={null}><Late {...props} /></Suspense>
}
function Late(props: At & { study: Study }) {
  const came = use(props.study)
  return came.state === 'ready' && came.data.levels ? <ResearchChapter id="levels" label="Days at each level"><LevelsBlock {...props} /></ResearchChapter> : null
}

/** How many months company credit stood at each extra yield, and the share of them lower than the last one. */
export function MonthsBlock({ name, page, first, study }: At & { study: Study }) {
  const title = 'Months by extra yield'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="33rem">
      {({ levels }) => (levels ? <Months title={title} levels={levels} /> : <InstrumentPanel title={title}><MissingValue variant="label" subject={title} reason="Not published" /></InstrumentPanel>)}
    </Answered>
  )
}
function Months({ title, levels: { bins, value, date, unit } }: { title: string; levels: NonNullable<MarketStudy['levels']> }) {
  const [chosen, choose] = useState(bins[bins.length - 1].key), shown = bins.find(({ key }) => key === chosen) ?? bins[bins.length - 1], now = formatInstrumentDate(date)
  const over = shown.label.startsWith('Since') ? shown.label.toLowerCase() : `over ${shown.label}`
  return (
    <InstrumentPanel title={title}>
      <ChoiceRow><ChoiceControl label="Range" options={bins.map(({ key }) => ({ key, label: key }))} value={shown.key} onChange={choose} analyticsId="credit_months_range" /></ChoiceRow>
      {shown.below === null ? null : <p className={styles.stat}><strong>{shown.below}%</strong> of months {over} were lower than {now}</p>}
      <Histogram ariaLabel={`Months ${over} by extra yield`} axisLabel="Extra yield, points" counted="months" unit={unit} bins={shown.bins} marker={{ value, label: `${now}, ${formatInstrumentValue(value, unit, true)}` }} side="below" height="14.5rem" />
    </InstrumentPanel>
  )
}

/** Five years back, as a buyer then would ask, or the coin's first whole year. */
const OWN_YEARS = 5
export function YearsBlock({ name, page, first, years }: At & { years: Promise<Answer<CoinYears>> }) {
  const title = 'Return per year'
  return (
    <Answered answer={years} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="30rem">
      {({ grid, money, missing }) => (
        <InstrumentPanel title={title} meta={`In ${moneyWords(money)}`}>
          {grid
            ? <EntryExitGrid key={money} ariaLabel={`${name}, return per year by year bought and sold`} data={grid} ownYear={Math.max(grid.from, grid.to - OWN_YEARS)} full={100} />
            : <MissingValue variant="label" subject={title} reason={missing ? 'No rate' : 'Too new'} />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

export function MovesBlock({ name, page, first, moves }: At & { moves: Promise<Answer<DailyMoves>> }) {
  const title = 'Usual daily move'
  return (
    <Answered answer={moves} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="20rem">
      {({ rows }) => (
        <InstrumentPanel title={title} meta="In US dollars, over 3 months">
          {rows.length ? (
            <DotRows
              ariaLabel={title} unit={MOVE} zero joined rowName="Asset" endName="Now, written"
              legend={[{ look: 'measureDot', label: 'Now' }, ...(rows.some(({ before }) => before !== null) ? [{ look: 'dot' as const, label: 'Five years ago' }] : [])]}
              rows={rows.map(({ key, name: asset, now, before }) => ({
                key, label: asset, end: formatInstrumentValue(now, MOVE),
                marks: [{ key: 'now', label: 'Now', value: now, look: 'measureDot' as const }, ...(before === null ? [] : [{ key: 'before', label: 'Five years ago', value: before, look: 'dot' as const }])],
              }))}
            />
          ) : <MissingValue variant="label" subject={title} reason="Too new" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** Not on the page of one that has nothing of its kind to be compared with. */
export function RelatedChapter({ name, page, first, label, related }: At & { label: string; related: Promise<Answer<MarketRelated | null>> }) {
  return (
    <Answered answer={related} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="40rem" around={(inside) => <ResearchChapter id="related" label={label}>{inside}</ResearchChapter>}>
      {(data) => (data ? <Related label={label} name={name} line={data.line ?? undefined} connections={data.connections} counted={data.counted} note={data.held > data.connections.length ? `The ${data.connections.length} strongest of ${data.held}` : undefined} /> : null)}
    </Answered>
  )
}
