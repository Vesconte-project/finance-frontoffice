import type { ViewChoice } from '../view-params'
import { COUNTRY_SETS, markDate, type BigDays, type CountryMapView, type CountryMeasure, type CountryRow, type CountrySet, type CountryShade, type LineMark } from './country'
import { ready, type Answer } from './answer'
import type { ScatterAxis, ScatterItem } from './charts-time'
import { decisionsKnown, type InstrumentEvents } from './events'
import { formatInstrumentDate, listed } from './format'
import type { IndicatorSources } from './indicator'
import type { Dividends, WorldRow } from './markets'
import { moneyWords } from './money-words'
import type { ChangeBasis, InstrumentChange, InstrumentDate, InstrumentSeries, InstrumentUnit, InstrumentValue, RankedRow, SeriesGap } from './view'
import type { ReturnParts } from './return-parts'
import type { StudyView } from './study'

/** What the pages of countries are drawn from, once their answers are read (`country-reader.ts`), and what each figure is called. */

export const FIGURE_KEYS = ['output', 'growth', 'inflation', 'unemployment', 'policy_rate', 'ten_year_yield', 'house_prices', 'government_debt', 'household_debt', 'debt_service', 'current_account', 'population', 'manufacturing', 'services'] as const
export type FigureKey = (typeof FIGURE_KEYS)[number]
/** The columns of the table that are figures of an economy, in their order. The other one is the change of the stock market. */
export const REAL_SETS = ['Economy', 'Rates', 'Debt', 'Sectors'] as const satisfies readonly CountrySet[]
export type RealSet = (typeof REAL_SETS)[number]

type Figure = {
  label: string
  /** Over its own chart, where the label alone says too little. */
  title?: string
  /** What is counted. The way of counting that the answer names comes after it. */
  counts: string
  /** The same in the band, where the whole of it takes two lines of a phone. The chapter has it whole. */
  brief?: string
  set: RealSet
}
export const FIGURES: Readonly<Record<FigureKey, Figure>> = {
  output: { label: 'Output', title: 'Economic output', counts: '', set: 'Economy' },
  growth: { label: 'Growth', title: 'Economic growth', counts: 'Change in a year', set: 'Economy' },
  inflation: { label: 'Inflation', counts: 'Change of consumer prices in 12 months', set: 'Economy' },
  unemployment: { label: 'Unemployment', counts: 'Share of the labour force', set: 'Economy' },
  policy_rate: { label: 'Policy rate', counts: '', brief: 'Set by the central bank', set: 'Rates' },
  ten_year_yield: { label: '10-year yield', counts: 'Counted once a year', brief: 'What the government pays to borrow for ten years', set: 'Rates' },
  house_prices: { label: 'House prices', counts: 'Change in 12 months', set: 'Rates' },
  government_debt: { label: 'Government debt', counts: 'Share of output', set: 'Debt' },
  household_debt: { label: 'Household debt', counts: 'Share of output', set: 'Debt' },
  debt_service: { label: 'Debt payments', counts: 'Share of the income of households and companies', brief: 'Share of income', set: 'Rates' },
  current_account: { label: 'Current account', counts: 'Share of output', set: 'Debt' },
  population: { label: 'Population', counts: 'People, in the middle of the year', set: 'Economy' },
  manufacturing: { label: 'Manufacturing', counts: 'Share of output', set: 'Sectors' },
  services: { label: 'Services', counts: 'Share of output', set: 'Sectors' },
}
export const isFigure = (key: string): key is FigureKey => Object.hasOwn(FIGURES, key)
export const figuresOf = (set: RealSet): FigureKey[] => FIGURE_KEYS.filter((key) => FIGURES[key].set === set)
/** The two that have a chart of their own on the page of a country. */
export const SECTORS: readonly FigureKey[] = ['services', 'manufacturing']

/** "Figure": what the first chapter of a country is about. Every figure, until the country has said which are its own. */
export const figureChoice = (lines: readonly FigureKey[] = FIGURE_KEYS): ViewChoice => ({ param: 'figure', label: 'Figure', options: FIGURE_KEYS.filter((key) => lines.includes(key)).map((key) => ({ value: key, label: FIGURES[key].label })) })

export type CountryStudy = {
  name: string
  /** The figures this country has. None: no source has any. */
  lines: readonly FigureKey[]
  /** The one the answer is about. Null when the country has none. */
  figure: FigureKey | null
  title: string
  /** What is counted and how, for the band and under the figure. */
  line: string
  counts: string
  /** Why another page writes the same figure otherwise. */
  note: string | null
  /** Null, with `view`, where this country has none of it. */
  value: InstrumentValue | null
  change: InstrumentChange | null
  view: StudyView | null
  sources: IndicatorSources
  /** The market, of a country whose page opens on it because no source has a figure of its economy. */
  opens: CountryMarket | null
}

/** Why there are no figures of a market: no index, no rate to the reader's money, a fund whose money nobody has said, a fund with a price that is not right, or nobody says. */
export const WITHOUT_MARKET = { no_index: 'No index', no_rate: 'No exchange rate', currency_unknown: 'Currency unknown', price_wrong: 'Price being corrected', no_figures: 'No market figures' } as const
export type MarketMissing = keyof typeof WITHOUT_MARKET
/** The stock market of a country: the line of its main index, or of a fund where it has none. */
export type CountryMarket = {
  missing: MarketMissing | null
  /** `href` is null for a fund that has no page. */
  follows: { name: string; href: string | null; fund: boolean } | null
  basis: Dividends | null
  /** The money its changes are counted in, and the one of the index or the fund itself, null where the answer does not say it. */
  money: string | null
  own: string | null
  /** What its change counts: "without dividends, in US dollars". */
  context: ChangeBasis | null
  /** The money its readings are counted in, where that is not its own. */
  counted: string | null
  /** What is said apart: that it is the price of a fund, and what a change in another money holds. */
  apart: string | null
  value: InstrumentValue | null
  change: InstrumentChange | null
  view: StudyView | null
  /** Its best and worst days. Null where the backend does not say them. */
  days: Answer<LargestDays | null>
  /** How far it moved on the days its central bank decided. Null where the backend does not say it: no bank, or too few decisions. */
  decisions: Answer<DecisionDays | null>
  /** Where its return came from. Null where the backend does not say it. */
  parts: Answer<ReturnParts | null>
  sources: IndicatorSources
}
/** The largest changes from one day with a price to the next, the largest first. */
export type LargestDays = { since: InstrumentDate; /** The last day with a price before each long stretch without one, and the first after it. The change over it is in neither list. */ holes: readonly { from: InstrumentDate; to: InstrumentDate }[]; best: readonly DayStep[]; worst: readonly DayStep[]; sources: IndicatorSources }
export type DayStep = { from: InstrumentDate; to: InstrumentDate; value: number }

/** The size in the middle of some changes, up or down, how many they are, and how many were left out: a price is missing, or the market was closed for more than 14 days. */
export type UsualMove = { usual: number; days: number; without: number }
export type DecisionDays = { since: InstrumentDate; decisions: UsualMove; others: UsualMove; /** The largest of them, up or down. */ largest: readonly DayStep[]; sources: IndicatorSources }
/** The same as it is drawn. */
export type DecisionMoves = { market: string; counts: string; rows: readonly RankedRow[]; largest: readonly RankedRow[]; note: string; sources: IndicatorSources }

/** The same on the line of the market, with what is known to have come out on each day. */
export type MarketDays = BigDays & { market: string; counts: string; unit: InstrumentUnit; /** Since when each kind of event is known, and what is left out. */ notes: readonly string[]; sources: IndicatorSources }
/** Why the country has no market. */
export type NoMarketDays = { missing: MarketMissing; sources: IndicatorSources }
export type MarketDaysAnswer = Answer<MarketDays | NoMarketDays | null>
const IN_FORCE = '“In force” is the first day of a rate, which can be days after its decision.'
/** The answer does not say which session of this market an event falls in, so a day never says that the event moved it. */
const AFTER_CLOSE = 'What came out after the close stands on its own day, and can only move the next one.'
const NONE_THEN = 'None recorded', NO_REPORT = 'No report recorded'
/** The steps over a long stretch without prices, which are in neither list. Why there were none is not known: a holiday, a closed exchange and figures taken back look the same. */
function leftOut(holes: LargestDays['holes']): string[] {
  if (!holes.length) return []
  if (holes.length > 2) return [`${holes.length} times there were no prices for more than two weeks: the changes over them are left out.`]
  const said = holes.map(({ from, to }) => `between ${formatInstrumentDate(from)} and ${formatInstrumentDate(to)}`)
  return [`No prices ${said.join(', nor ')}: the ${said.length > 1 ? 'changes over them are' : 'change over them is'} left out.`]
}
const marketName = ({ follows }: CountryMarket) => (follows ? `${follows.fund ? 'Fund ' : ''}${follows.name}` : 'Stock market')
const inWords = (money: string | null) => (money ? `, in ${moneyWords(money)}` : '')
const counted = (count: number, of: string) => `${count.toLocaleString('en-US')} ${count === 1 ? of : `${of}s`}`
/** With some 50 decisions, chance alone moves the middle one by about 30%. */
export const DECISIONS_NOTE = 'The usual move is the middle one at the close, up or down, whether or not the rate changed. A small difference can be chance.'
/** Null where nothing is said of them: the place then waits. */
export function decisionMoves(market: CountryMarket | null): Answer<DecisionMoves | null> {
  if (!market) return ready(null)
  if (market.decisions.state !== 'ready') return market.decisions
  const { decisions: { data: found }, context, money } = market
  if (!found) return ready(null)
  const { decisions, others } = found, left = [...(decisions.without ? [counted(decisions.without, 'decision day')] : []), ...(others.without ? [counted(others.without, 'other change')] : [])]
  return ready({
    market: marketName(market), counts: `Since ${formatInstrumentDate(found.since)}, ${context}${inWords(money)}`,
    rows: [{ key: 'decisions', name: 'Decision days', basis: counted(decisions.days, 'day'), value: decisions.usual }, { key: 'others', name: 'Other days', basis: counted(others.days, 'day'), value: others.usual }],
    largest: found.largest.map(({ from, to, value }) => ({ key: to, name: markDate({ date: to, ...(Date.parse(to) - Date.parse(from) > 86_400_000 ? { from } : {}) }), value })),
    note: [DECISIONS_NOTE, ...(left.length ? [`Left out for a missing price or a long closure: ${left.join(' and ')}.`] : [])].join(' '), sources: found.sources,
  })
}
/** Null where the backend says no such days. An event is of a day when it came after the price before it, and a figure that is not the one of that day is not said. */
export function marketDays(market: CountryMarket | null, events: InstrumentEvents | null): MarketDaysAnswer {
  if (!market) return ready(null)
  const { missing, view, context, money, value } = market
  if (missing) return ready({ missing, sources: [] })
  if (market.days.state !== 'ready') return market.days
  const days = market.days.data
  if (!days || !view || !value || !(days.best.length || days.worst.length)) return ready(null)
  const cut = events?.more ? events.rows[0]?.date ?? '' : ''
  const starts = ([['release', 'reports'], ['rate_change', 'rate changes']] as const).flatMap(([kind, words]) => {
    const from = (events?.of ?? []).flatMap((one) => (one.kind === kind && one.from ? [one.from] : [])).sort()[0]
    return from ? [{ words, from: from > cut ? from : cut }] : []
  })
  const mark = ({ from, to, value }: DayStep): LineMark => {
    const out = [...new Set((events?.rows ?? []).filter((one) => one.when.state === 'out' && one.date > from && one.date <= to).map(({ name, kind, figure, when }) => (figure && 'text' in figure && !figure.late ? `${name}${kind === 'rate_change' ? ' rate to' : ''} ${figure.text}${when.hourIs === 'starts_the_day' ? ' in force' : ''}` : name)))]
    // A decision that is known only by the day it came into force can be of this one.
    const none = !events || !starts.length || !starts.every((one) => to >= one.from) ? '' : decisionsKnown(events, to) ? NONE_THEN : starts.some(({ words }) => words === 'reports') ? NO_REPORT : '', quiet = !out.length && none !== ''
    return { key: to, date: to, change: value, title: out.length ? listed(out) : none, ...(quiet ? { quiet } : {}), ...(Date.parse(to) - Date.parse(from) > 86_400_000 ? { from } : {}) }
  }
  const up = days.best.map(mark), down = days.worst.map(mark)
  return ready({
    points: view.series[0].points, gaps: view.gaps, up, down, unit: value.unit, sources: days.sources,
    market: marketName(market), counts: `Closes since ${formatInstrumentDate(days.since)}, ${context}${inWords(money)}`,
    notes: [
      ...(starts.length ? [`Beside each day, what came out: ${starts.map(({ words, from }) => `${words} since ${formatInstrumentDate(from)}`).join(' and ')}.`] : []),
      ...([...up, ...down].some(({ title }) => title.includes(' in force')) ? [IN_FORCE] : []), ...([...up, ...down].some(({ title, quiet }) => title !== '' && !quiet) ? [AFTER_CLOSE] : []), ...leftOut(days.holes),
    ],
  })
}
export type LatestFigure = { key: FigureKey; label: string; value: number; unit: InstrumentUnit; /** The period it is of, or the day of a rate. */ of: InstrumentDate; counts: string }
export type CountryLatest = { rows: readonly LatestFigure[]; sources: IndicatorSources }
export type CountrySectors = { series: readonly InstrumentSeries[]; gaps: readonly SeriesGap[]; sources: IndicatorSources }
/** `href` is null for one that has no page. */
export type CountryLink = { key: string; kind: string; name: string; href: string | null; reason: string }
export type CountryLinks = { links: readonly CountryLink[] }

export type CountriesTable = { set: RealSet; years: readonly InstrumentDate[]; measures: readonly CountryMeasure[]; rows: readonly CountryRow[]; /** How each measure is counted. */ counts: readonly string[]; sources: IndicatorSources }
/** `rows` has the highest first, and after them those that have not that month. */
export type YieldsByCountry = { date: InstrumentDate; rows: readonly RankedRow[]; /** The country whose bonds the page is of. */ own: string | null; unit: InstrumentUnit; sources: IndicatorSources }
type CountryName = { key: string; name: string; href: string }
/** The change of every market in one money, those that count dividends apart from those that do not, and the countries without one. */
export type CountriesMarket = { set: 'Market'; missing: 'no_rate' | null; money: string; date: InstrumentDate | null; periods: readonly string[]; groups: readonly { basis: Dividends; rows: readonly WorldRow[] }[]; none: readonly CountryName[]; map: CountryMapView & { /** Those the map does not know where to put. */ unplaced: readonly CountryName[] }; sources: IndicatorSources }
export type CountriesPair = { x: ScatterAxis; y: ScatterAxis; items: readonly ScatterItem[]; /** How both are counted, and of which day of a year. */ notes: readonly string[]; sources: IndicatorSources }

type Asked = Readonly<Record<string, string | readonly string[] | undefined>>
/** `money` is what the stock markets are counted in: one for all, or they could not be compared. */
export type CountriesAsked = { set: CountrySet; x: FigureKey; y: FigureKey; money: string }
export const COUNTRIES_MONEY = 'USD'
const OPENS = { x: 'government_debt', y: 'household_debt' } as const
/** What the address of all countries asks for. */
export function countriesAsked(asked: Asked): CountriesAsked {
  const one = (name: string) => { const value = asked[name]; return typeof value === 'string' ? value : value?.[0] ?? '' }
  const known = (name: 'x' | 'y') => { const key = one(name); return isFigure(key) ? key : null }
  const x = known('x') ?? (known('y') === OPENS.x ? OPENS.y : OPENS.x), y = known('y')
  return { set: COUNTRY_SETS.find((set) => set.toLowerCase() === one('columns')) ?? 'Economy', x, y: y && y !== x ? y : x === OPENS.y ? OPENS.x : OPENS.y, money: /^[A-Z]{3}$/.test(one('currency')) ? one('currency') : COUNTRIES_MONEY }
}
/** The address that asks for it. What the page opens on is not written; the rest of `from`, a query, is kept. */
export function countriesHref({ set, x, y, money }: CountriesAsked, from = ''): string {
  const query = new URLSearchParams(from), opens = countriesAsked({})
  for (const [name, value, first] of [['columns', set.toLowerCase(), opens.set.toLowerCase()], ['x', x, opens.x], ['y', y, opens.y], ['currency', money, opens.money]]) {
    if (value === first) query.delete(name)
    else query.set(name, value)
  }
  return `/countries${query.size ? `?${query}` : ''}`
}

/* ---------- The colours of a change ---------- */

/** How far a market usually goes in each period: the width of a colour, the same on both sides of zero. */
const REACH: Readonly<Record<string, readonly [width: number, name: string]>> = { '1D': [1, 'Change in 1 day'], '1W': [2, 'Change in 1 week'], '1M': [5, 'Change in 1 month'], '1Y': [15, 'Change in 1 year'], '5Y': [50, 'Change in 5 years'] }
export function changeShade(period: string, inMoney: string): CountryShade {
  const [width, name] = REACH[period]
  return { key: period, label: period, name, note: `${name}, ${inMoney}`, unit: { kind: 'percent' }, signed: true, steps: [[-width, '-2', `Below −${width}%`], [0, '-1', `−${width}% to 0%`], [width, '1', `0% to ${width}%`], [2 * width, '2', `${width}% to ${2 * width}%`], [Infinity, '3', `Above ${2 * width}%`]] }
}

/** What each tab of a country is drawn from. */
export type CountryTab = { id: string; name: string; page: string; /** The past day it is read on. */ known: string | null; /** The money of the address. */ money: string | null }
