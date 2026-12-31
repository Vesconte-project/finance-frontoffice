'use client'

import { use, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import Treemap from '@/components/charts/Treemap'
import OwnFigure from '@/components/companies/OwnFigure'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MarketMap from '@/components/instruments/MarketMap'
import RankedBars from '@/components/instruments/RankedBars'
import Since from '@/components/instruments/Since'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MarketLimit from '@/components/stocks/MarketLimit'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import Button from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { writeFigure } from '@/lib/companies/format'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { dividendText } from '@/lib/dividend'
import type { Answer } from '@/lib/instruments/answer'
import type { CountryLatest, FigureKey } from '@/lib/instruments/countries'
import { askWords, countedWords, countryMap, daysWords, FIRST_PAGE, lackingOf, lackingWords, leftWords, listWords, NO_SECTOR, ROW_REASON, sectorKey, sectorOf, whyFew, whyNone, withPage, type CompanyAsk, type CompanyFigure, type CompanyPage, type CompanyRow, type CountryCompanies, type DrawnList, type ListIn, type ListSet, type ListSort, type MapRow } from '@/lib/instruments/country-companies'
import { changeTone, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { readMoreRows, stateAfter, type RowsState } from '@/lib/instruments/read-rows'
import { SHARES_IN_A_YEAR } from '@/lib/instruments/parts'
import { cn } from '@/lib/utils'
import { withViewParam } from '@/lib/view-params'
import styles from './CountryCompanies.module.css'

/**
 * The companies of a country, one block for each place of `being-built.ts`, all from one answer. A country without
 * a known company keeps the place that waits; one with too few for a figure says so, and its list stays.
 */
type Companies<Came> = Answer<Came | null>
type At<Came = CountryCompanies> = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  companies: Promise<Companies<Came>>
  /** The same, when it was here as the page was laid out: the block then takes the height it has. */
  here: Companies<Came> | null
}
type Place<Came = CountryCompanies> = At<Came> & { /** The place that waits. */ waiting: ReactNode }

const moneyIn = (currency: string) => ({ kind: 'money-compact', currency }) as const, PERCENT = { kind: 'percent' } as const, PART = { kind: 'percent', part: true } as const
/** A multiple as the lists of companies write it, also one that is very large because the profits nearly cancel the losses. */
const times = (value: number) => writeFigure('priceToEarnings', value)
const many = (count: number) => count.toLocaleString('en-US')
const TooFew = ({ of, came }: { of: string; came: CountryCompanies<MapRow> }) => <MissingValue variant="label" subject={of} reason={whyFew(came.value, came.companies)} />

/**
 * One block of them. `room` names the height it is given while its answer is on its way (the stylesheet has them), and
 * keeps whatever that turns out to be: an answer that comes late then moves nothing.
 */
export function Block<Came>({ title, room, companies, here, waiting, around = (inside) => inside, children, ...at }: Place<Came> & { title: string; room: 'map' | 'readings' | 'card' | 'tiles' | 'largest' | 'list' | 'property'; around?: (inside: ReactNode) => ReactNode; children: (came: Came) => ReactNode }) {
  const inRoom = (inside: ReactNode) => <div className={cn(styles.room, styles[`${room}Room`])} data-kept={!here || undefined}>{inside}</div>
  return (
    <Answered answer={here ?? companies} ticker={at.name} {...at} name={title} limit="instrument" minHeight="var(--notice)" compact={room === 'readings'} around={(inside) => inRoom(around(inside))}>
      {(came) => inRoom(came ? children(came) : waiting)}
    </Answered>
  )
}

/** The market as a land, with each industry's part beside it. */
export function MarketMapChapter(at: Place<CountryCompanies<MapRow>>) {
  const label = 'Market map', chapter = (inside: ReactNode) => <ResearchChapter id="market-map" label={label}>{inside}</ResearchChapter>
  return (
    <Block {...at} title={label} room="map" around={chapter}>
      {(came) => {
        const map = countryMap(came), { value, on } = came, lacking = lackingWords(value.without, ' more')
        return map
          ? <MarketMap label={label} name={at.name} value={map.value} currency={came.list.currency} industries={map.industries} about={[`In ${moneyWords(came.list.currency)}${on ? `, ${daysWords(on)}` : ''}.`, lacking && `${lacking}.`, leftWords(came.list, ['change'])].filter(Boolean).join(' ')} />
          : chapter(<InstrumentPanel><TooFew of={label} came={came} /></InstrumentPanel>)
      }}
    </Block>
  )
}

/** What a reader studies a market by, beside what its economy says: `latest`. */
const OF_ECONOMY: readonly FigureKey[] = ['inflation', 'policy_rate']

/**
 * The readings of the market that are not its chart's. With `card`, the place of their card, they are the whole card; without
 * it they stand under those of the chart.
 */
export function CompanyReadings({ latest, says, card, ...at }: At<CountryCompanies<MapRow>> & { latest: Promise<Answer<CountryLatest>>; /** What the place says until there are some. */ says: string; card?: ReactNode }) {
  const title = 'Key readings', whole = card !== undefined
  return (
    <Block {...at} title={title} room={whole ? 'card' : 'readings'} waiting={whole ? card : <BeingBuilt>{says}</BeingBuilt>} around={(inside) => (whole ? <ChapterCard title={title}>{inside}</ChapterCard> : inside)}>
      {(came) => { const rows = <ReadingRows came={came} latest={latest} />; return whole ? <ChapterCard title={title}>{rows}</ChapterCard> : rows }}
    </Block>
  )
}
function ReadingRows({ came, latest }: { came: CountryCompanies<MapRow>; latest: Promise<Answer<CountryLatest>> }) {
  const economy = use(latest), of = (figure: CompanyFigure) => `${many(figure.of)} companies${lackingOf(figure) ? `, ${many(lackingOf(figure))} without the figure` : ''}`
  const figures = [{ key: 'priceToEarnings', figure: came.priceToProfit, write: times }, { key: 'dividendYield', figure: came.dividendYield, write: (value: number) => formatInstrumentValue(value, PERCENT) }] as const
  return (
    <ul className={styles.readings} aria-label="Market readings">
      {figures.map(({ key, figure, write }) => (
        <li key={key}>
          <strong>{FIGURE_WORDS[key].name}</strong>
          <span>{figure.value === null ? <MissingValue variant="label" subject={FIGURE_WORDS[key].name} reason={whyNone(figure, came.companies)} /> : write(figure.value)}</span>
          {figure.missing === 'few_companies' ? null : <small>{of(figure)}{'high' in figure && figure.high !== null && figure.value !== null && figure.value > figure.high && figure.losses ? `. ${many(figure.losses)} lost money, which makes it this high.` : ''}</small>}
        </li>
      ))}
      {economy.state === 'ready' ? economy.data.rows.filter(({ key }) => OF_ECONOMY.includes(key)).map(({ key, label, value, unit, of: period }) => (
        <li key={key}><strong>{label}</strong><span>{formatInstrumentValue(value, unit)}</span><small><time>{formatInstrumentDate(period)}</time></small></li>
      )) : null}
    </ul>
  )
}

/** The same map as tiles, at the width of the page. */
export function MarketTilesBlock(at: Place) {
  const title = 'Market by company'
  return (
    <Block {...at} title={title} room="tiles">
      {(came) => {
        const map = countryMap(came), period = isIn(came.list, 'change') ? 'in 1 year, with dividends' : undefined
        return map
          ? <InstrumentPanel title={title} meta={came.on ? daysWords(came.on) : undefined} note={['Area: share of market value.', countedWords(came.value), leftWords(came.list, ['change'])].filter(Boolean).join(' ')}><div className={styles.plain}><Treemap ariaLabel="Market by sector and company" groups={map.groups} smaller={map.smaller} period={period} strong={SHARES_IN_A_YEAR} /></div></InstrumentPanel>
          : <InstrumentPanel title={title}><TooFew of={title} came={came} /></InstrumentPanel>
      }}
    </Block>
  )
}

/** The part of the largest one, five and ten, each bar on the whole market. */
export function ConcentrationBlock(at: Place) {
  const title = 'Concentration'
  return (
    <Block {...at} title={title} room="largest">
      {(came) => (came.value.value === null ? <InstrumentPanel><TooFew of={title} came={came} /></InstrumentPanel> : (
        <InstrumentPanel meta={`Share of market value${came.on ? `, ${daysWords(came.on)}` : ''}`}>
          <RankedBars ariaLabel="Share of the largest companies" unit={PART} max={100} even rows={came.largest.map(({ companies, share }) => ({ key: String(companies), name: companies === 1 ? 'Largest company' : `Largest ${companies}`, value: share, ...(share === null ? { missing: whyFew(came.value, came.companies, companies) } : {}) }))} />
        </InstrumentPanel>
      ))}
    </Block>
  )
}

export function AllCompaniesBlock({ id, ...at }: Place<ListIn> & { id: string }) {
  return <Block {...at} title="All companies" room="list">{({ list, opens }) => <CompanyList key={opens?.sector ?? 'every'} id={id} name={at.name} page={at.page} first={list} opens={opens} />}</Block>
}

const figure = (row: CompanyRow, key: Exclude<ListSort, 'name'>, label: string, write: (value: number) => string) => { const value = row[key]; return value === null ? <MissingValue subject={`${row.name}, ${label}`} reason={ROW_REASON[row.without[key] ?? 'unavailable']} /> : <OwnFigure written={write(value)} /> }
/** The columns that a list can be without: one that says nothing is not drawn. */
const LEAVING = ['change', 'nextResults'] as const
/** Whether any row has it. */
const isIn = ({ rows }: CompanyPage, key: (typeof LEAVING)[number]) => rows.some((row) => row[key] !== null)
/** Its bar, on the largest of the rows whatever order they are in, while the list is in that of the figure. */
const barOf = (key: 'value' | 'dividendYield', rows: readonly CompanyRow[]) => {
  const most = Math.max(...rows.map((row) => row[key] ?? 0)) || 1
  return function Bar({ [key]: value }: CompanyRow) { return value === null ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${(value / most) * 100}%` }} /></span> }
}
/** Those listed in a country can be based in another, and say in which. */
const columnsOf = (set: ListSet, rows: readonly CompanyRow[], currency: string, has: { change: boolean; nextResults: boolean }): readonly SortColumn<CompanyRow>[] => [
  { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href} data-analytics-id="country_company">{row.name}</Link> : row.name) },
  { key: 'sector', label: 'Sector', cell: (row) => row.sector ?? <MissingValue variant="label" reason={NO_SECTOR} /> },
  ...(set === 'listed' ? [{ key: 'based', label: 'Country', cell: (row: CompanyRow) => row.based ?? <MissingValue variant="label" reason="Not known" /> }] : []),
  {
    key: 'value', label: 'Market value', numeric: true, value: (row) => row.value, cell: (row) => figure(row, 'value', 'Market value', (value) => formatInstrumentValue(value, moneyIn(currency))),
    drawing: barOf('value', rows),
  },
  ...(has.change ? [{ key: 'change', label: '1-year return', numeric: true, value: (row: CompanyRow) => row.change, cell: (row: CompanyRow) => { const written = row.change === null ? null : formatSignedInstrumentValue(row.change, PERCENT); return written === null ? <MissingValue subject={`${row.name}, 1-year return`} reason={ROW_REASON[row.without.change ?? 'unavailable']} /> : <span className={styles.change} data-tone={changeTone(written, 'price')}>{written}<Since late={row.late} /></span> } }] : []),
  { key: 'dividendYield', label: FIGURE_WORDS.dividendYield.name, numeric: true, value: (row) => row.dividendYield, cell: (row) => figure(row, 'dividendYield', FIGURE_WORDS.dividendYield.name, (value) => dividendText(value, (paid) => formatInstrumentValue(paid, PART))), drawing: barOf('dividendYield', rows) },
  { key: 'priceToEarnings', label: FIGURE_WORDS.priceToEarnings.name, numeric: true, value: (row) => row.priceToEarnings, cell: (row) => figure(row, 'priceToEarnings', FIGURE_WORDS.priceToEarnings.name, times) },
  ...(has.nextResults ? [{ key: 'nextResults', label: 'Results expected', cell: (row: CompanyRow) => (row.nextResults ? <time dateTime={row.nextResults}>{formatInstrumentDate(row.nextResults)}</time> : <MissingValue subject={`${row.name}, Results expected`} reason={row.without.nextResults ? ROW_REASON[row.without.nextResults] : 'No day in the calendar'} />) }] : []),
]
/** The address has the sector that is drawn, so that a reload opens on it. Any other word of it stays. */
const keepSector = (sector: string | null) => { const { pathname, search, hash } = window.location; window.history.replaceState(window.history.state, '', withViewParam(`${pathname}${search}${hash}`, 'sector', sector === null ? null : sectorKey(sector))) }

/**
 * Every company, a hundred at a time, in an order and of a sector that the backend works out over all of them. While
 * other rows are read the ones here stay; when they do not come the choices go back to what is drawn.
 * `beside`: what is said of a list that is not of a whole country, and has no choice of which set it is of. One with
 * `columns` stands under other blocks: it has only those, no choice of sector, and opens on fewer rows.
 */
export function CompanyList({ id, name, page, first, opens = FIRST_PAGE, beside }: { id: string; name: string; page: string; first: CompanyPage; /** What `first` was asked for. */ opens?: CompanyAsk; beside?: { title?: string; /** What the table is of. */ label: string; /** Without a row. */ none: string; /** Where the list is of another reading than `first`, which the block above it was drawn from. */ changed?: string; note: (list: CompanyPage, /** Whether the list has the returns of a year. */ returns: boolean) => string; columns?: readonly string[]; /** Where the rest of it is. */ link?: ReactNode; /** Under the note: who published it. */ foot?: ReactNode } }) {
  const start: CompanyAsk = { ...opens, currency: first.currency === 'USD' ? null : first.currency }
  const [drawn, setDrawn] = useState<DrawnList & { again?: boolean }>({ ask: start, list: first })
  const [asked, setAsked] = useState<CompanyAsk>(start), [state, setState] = useState<RowsState>('idle')
  /** The first page of each choice, and the last one asked for: an answer to an earlier one is not drawn. */
  const held = useRef(new Map([[askWords(start), first]])), turn = useRef(0)
  const { ask, list, again } = drawn, has = { change: isIn(first, 'change') || isIn(list, 'change'), nextResults: isIn(first, 'nextResults') || isIn(list, 'nextResults') }
  const busy = state === 'busy', shown = busy ? asked : ask
  const news = [...(again ? [`The list changed while you read it. ${ask.page ? 'These are its next companies.' : 'It starts again here.'}`] : []), ...(beside?.changed && list.version !== first.version ? [beside.changed] : [])]
  const only = beside?.columns, columns = columnsOf(ask.set, list.rows, list.currency, has).filter(({ key }) => !only || only.includes(key))
  const said = [beside ? beside.note(list, has.change) : listWords(list, ask.set), leftWords(list, LEAVING.filter((key) => !has[key] && (!only || only.includes(key))))].filter(Boolean).join(' ')

  async function read(next: CompanyAsk) {
    const words = askWords(next), own = ++turn.current, known = held.current.get(words)
    setAsked(next)
    const draw = (came: typeof drawn) => { setDrawn(came); setState('idle'); if (!beside) keepSector(came.ask.sector) }
    if (known) { draw({ ask: next, list: known }); return }
    setState('busy')
    try {
      const readPage = (one: CompanyAsk) => readMoreRows<CompanyPage>(`/api/instruments/${encodeURIComponent(id)}/market-companies?${askWords(one)}`)
      const came = await withPage(drawn, next, await readPage(next), readPage)
      // The first pages of the other choices were read from the copy that is gone.
      if (came.again) held.current.clear()
      if (came.ask.page === 0) held.current.set(askWords(came.ask), came.list)
      if (own !== turn.current) return
      draw(came)
    } catch (error) {
      if (own === turn.current) setState(stateAfter(error))
    }
  }
  const choose = (change: Partial<CompanyAsk>) => read({ ...shown, page: 0, ...change })
  const left = list.count - (ask.page + 1) * PAGE, turning = busy && asked.page > 0
  const failed = state === 'failed' ? <StatePrompt compact id="company.failed" params={{ ticker: asked.page ? 'The next rows' : 'That list' }} actions={(copy) => <Button size="sm" onClick={() => read(asked)} data-analytics-id="country_companies_retry">{copy.primary}</Button>} /> : null
  return (
    <InstrumentPanel title={beside?.title} meta={`${many(list.count)} ${list.count === 1 ? 'company' : 'companies'}, in ${moneyWords(list.currency)}`} note={beside?.foot ? <>{said ? <span className={styles.said}>{said}</span> : null}{beside.foot}</> : said || undefined} actions={only ? beside.link : (
      <ChoiceRow>
        <ChoiceControl listed label="Sector" value={sectorKey(shown.sector)} options={[{ key: sectorKey(null), label: 'All' }, ...list.sectors.map((sector) => ({ key: sectorKey(sector ?? ''), label: sector ?? NO_SECTOR }))]} onChange={(key) => choose({ sector: sectorOf(key) })} analyticsId="country_companies_sector" />
        {beside ? null : <ChoiceControl label="Companies" value={shown.set} options={[{ key: 'based', label: 'Based in the country' }, { key: 'listed', label: 'Listed in the country' }]} onChange={(set) => choose({ set, sector: null })} analyticsId="country_companies_set" />}
      </ChoiceRow>
    )}>
      <div className={styles.list} aria-busy={busy || undefined} data-company-list="">
        {asked.page === 0 ? failed : null}
        {news.length ? <p className={styles.none} role="status">{news.join(' ')}</p> : null}
        {list.rows.length ? (
          <SortTable
            ariaLabel={beside?.label ?? `Companies ${ask.set} in ${name}`} columns={columns} {...(only ? { wide: 10, phone: 5 } : {})} rows={list.rows} rowKey={(row) => row.key} oneWay
            order={{ key: ask.sort, down: ask.sort !== 'name' }} asked={shown.sort} onOrder={({ key }) => choose({ sort: key as ListSort })}
            more={left > 0 ? (
              <div className={styles.more} aria-live="polite">
                {asked.page > 0 && failed ? failed : <Button variant="secondary" size="sm" aria-disabled={busy} onClick={() => { if (!busy) read({ ...ask, page: ask.page + 1 }) }} data-analytics-id="country_companies_more">{turning ? 'Loading' : `Show ${many(Math.min(PAGE, left))} more`}</Button>}
              </div>
            ) : null}
          />
        ) : <p className={styles.none}>{beside?.none ?? 'No listed company is known here.'}</p>}
        {typeof state === 'object' ? <MarketLimit {...state} page={page} of="instrument" compact /> : null}
      </div>
    </InstrumentPanel>
  )
}
/** Rows of a page, the backend's own number. */
const PAGE = 100
