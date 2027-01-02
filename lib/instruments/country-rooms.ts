import type { CompanyAsk, CompanyPage } from './country-companies'
import { countryFigure, lineFigure, type ByCountry, type CountryFigure, type CountryLine, type LineFigure } from './country-figures'
import { formatInstrumentDate } from './format'
import type { IndicatorSources } from './indicator'
import { OUTLINES } from './outlines'
import { AFTER_INFLATION, BEFORE_INFLATION, COMMERCIAL_KINDS, HOMES, HOMES_PRICED, LOANS, LOAN_TYPES, PERCENT, type AveragePrice, type CommercialPrices, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed, type LoanTypes } from './property'
import { PROPERTY_SECTOR, type PropertyCompanies } from './property-companies'
import { PLACE_FIGURES, type Place, type PlacesView, type RegionsOpening } from './regions'
import { NAMED_GAPS } from './series'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesRange } from './view'

/**
 * The property and the costs of no country: what the blocks of both tabs are drawn from, unseen, to keep the place of figures on
 * their way (`InPlaceOf`). The words are as long as most countries', since which of them take a second line depends on the width
 * and on the letters of the reader's screen. No figure here is of anything.
 */

/** Two ways of naming a source, as long as those of the statistics office and of the central banks. */
const OFFICE = 'Source: Statistics office, tables of its yearly figures by country tab_12_a_code, doi:10.0000/TAB_12_A_CODE (re-use with acknowledgement of the source).', BANKS = 'Source: Central banks, residential property prices (AB_CDE), from national sources.'
const credit = (words: string, figures: readonly string[], ours: readonly string[] = []): IndicatorSources => [{ words, figures, ours }]
/** The line under a chart that says where it stops: most have none, and the place is then a line too tall. */
const GAPS = (from: InstrumentDate, to: InstrumentDate) => [{ from, to, reason: 'Not published' }]
const line = (key: string, label: string, from: InstrumentDate, to: InstrumentDate, value: number, first = value): InstrumentSeries => ({ key, label, points: [{ date: from, value: first }, { date: to, value }] })
/** Each range with a change of every line. */
const ranges = (keys: readonly string[], series: readonly InstrumentSeries[], unit: 'percent' | 'points'): SeriesRange[] => keys.map((key) => ({
  key, from: series[0].points[0].date, series, changes: series.map((one) => ({ series: one.key, value: 100.5, unit, decimals: 1, tone: 'neutral', period: key === 'All' ? `since ${formatInstrumentDate(series[0].points[0].date)}` : `in ${parseInt(key, 10)} years` })),
}))

/* ---------- Property ---------- */

const PRICES = [line('own', AFTER_INFLATION, '2006-Q3', '2026-Q3', 100.5, 0), line('before', BEFORE_INFLATION, '2006-Q3', '2026-Q3', 100.5, 0)]
export const ROOM_PRICES: HomePrices = {
  view: { series: PRICES, unit: PERCENT, ranges: ranges(['6M', '1Y', '5Y', '10Y', '20Y', 'All'], PRICES, 'percent'), measures: [], gaps: [] }, counts: null, anew: [],
  falls: { since: '1970-Q1', to: '2026-Q3', largest: { percent: 30, from: '2000-Q4', low: '2010-Q4', back: '2020-Q4', atStart: false } },
  sources: credit(BANKS, ['prices after inflation', 'prices before inflation', 'largest fall', 'changes'], ['changes', 'largest fall']),
}
const RATES = [line('own', LOANS.own, '2016-12', '2026-12', 3.33), line('all', LOANS.all, '2016-12', '2026-12', 3.33), line('area', LOANS.area, '2016-12', '2026-12', 3.33)]
export const ROOM_RATES: LoanRates = { id: '', series: RATES, ranges: ranges(['6M', '1Y', '5Y', '10Y', 'All'], RATES, 'points'), gaps: GAPS('2020-04', '2020-06'), sources: credit('Source: Central banks, bank interest rates (ABC).', ['new loans', 'all loans', 'euro area', 'changes'], ['changes']) }
/** What the average price is of in the countries that have one, and who counted: on a phone each takes other lines. Only the place is by this list. */
const PRICED_HOMES: Readonly<Record<string, Pick<AveragePrice, 'homes' | 'price' | 'per' | 'every' | 'gaps'> & { currency: string; value: number; by: string }>> = {
  'country:netherlands': { homes: 'existing', price: 'sold', per: 'home', every: 'month', gaps: GAPS('2020-04', '2020-04'), currency: 'EUR', value: 500_000, by: 'Statistics Netherlands (CBS)' },
  'country:poland': { homes: 'flats', price: 'sold', per: 'square metre', every: 'year', gaps: [], currency: 'PLN', value: 9_000, by: 'Statistics Poland' },
  'country:spain': { homes: 'open_market', price: 'appraised', per: 'square metre', every: 'quarter', gaps: [], currency: 'EUR', value: 2_000, by: 'the ministry of Spain in charge of housing' },
}
export function roomAverage(country: string): AveragePrice {
  const { currency, value, by, ...of } = PRICED_HOMES[country] ?? PRICED_HOMES['country:netherlands']
  const [from, to] = ({ month: ['2016-12', '2026-12'], quarter: ['2016-Q4', '2026-Q4'], year: ['2016', '2026'] } as const)[of.every], series = [line('own', HOMES_PRICED[of.homes].label, from, to, value)]
  return {
    ...of, unit: { kind: 'money', currency, decimals: 0 }, series, ranges: ranges(['5Y', '10Y', 'All'], series, 'percent'),
    sources: credit(`Source: BIS, Detailed residential property prices (WS_DPP), from: ${by}.`, ['average price', 'changes'], ['changes']),
  }
}
/** The countries with many months that the source keeps back: a line under their chart counts them. Only the place is by this list. */
const KEPT_BACK: ReadonlySet<string> = new Set(['cyprus', 'czechia', 'denmark', 'greece', 'luxembourg', 'poland'].map((slug) => `country:${slug}`))
/** Of the country by its name, which is written in a sentence too: a longer one can take a second line. */
export function roomTypes(id: string, name: string): LoanTypes {
  const series = [line('own', name, '2016-12', '2026-12', 33.3), line('area', 'Euro area', '2016-12', '2026-12', 33.3)], long = LOAN_TYPES.long.toLowerCase()
  return {
    id, name, month: '2026-12', share: 33.3, rest: 66.7, series, ranges: ranges(['5Y', '10Y', 'All'], series, 'points'),
    gaps: KEPT_BACK.has(id) ? Array.from({ length: NAMED_GAPS + 1 }, (_, at) => GAPS(`${2017 + at}-02`, `${2017 + at}-11`)).flat().map((gap) => ({ ...gap, series: 'own' })) : [],
    sources: credit('Source: Central banks, risk assessment indicators (ABC).', [LOAN_TYPES.short.toLowerCase(), 'euro area', 'changes', long], ['changes', long]),
  }
}
export const ROOM_INCOMES: HomesAndIncomes = { compared: true, points: [{ date: '2000', value: 0 }, { date: '2025', value: 30 }], gaps: [], sources: credit(OFFICE, ['prices over incomes', 'distance from the average'], ['distance from the average']) }
export const ROOM_LOANS: LoansAgreed = { unit: { kind: 'money-compact', currency: 'EUR' }, breaks: [], quarters: [1, 2, 3, 4].map((quarter) => ({ date: `2025-Q${quarter}`, value: 10e9 })), sources: credit('Source: Central banks, bank interest rates (ABC).', ['sum of each quarter'], ['sum of each quarter']) }
const COMMERCIAL = [line('own', COMMERCIAL_KINDS.all.label, '2010', '2024', 100.5, 0), line('homes', HOMES, '2010', '2024', 100.5, 0)]
export const ROOM_COMMERCIAL: CommercialPrices = {
  kind: 'all', id: '', every: 'year', series: COMMERCIAL, unit: PERCENT, ranges: ranges(['5Y', '10Y', 'All'], COMMERCIAL, 'percent'), gaps: [], to: '2024', last: '2025', counts: null, anew: [],
  sources: credit(BANKS, ['commercial property', 'averages of homes', 'changes'], ['changes', 'averages of homes']),
}

/** The money is the source's: most often euros. */
const unitOf = (figure: CountryFigure): InstrumentUnit => { const { unit } = countryFigure(figure); return unit.kind === 'money' ? { kind: 'money', currency: 'EUR', decimals: unit.decimals } : { ...unit } }
const VALUE = { money: 0.25, index: 100.5, percent: 2.5 } as const
export function roomLine(figure: LineFigure): CountryLine {
  const { every, label, beside, unit } = lineFigure(figure), to = every === 'year' ? '2025' : '2026-S1', value = VALUE[unit.kind]
  // The second line of the country itself begins later, which is said.
  return { series: [line('own', beside.key === 'eu_average' ? 'The country' : label, '2008', to, value), line(beside.key, beside.label, beside.key === 'eu_average' ? '2008' : '2020', to, value)], unit: unitOf(figure), gaps: [], sources: credit(OFFICE, [label.toLowerCase(), beside.label]) }
}

/** As many as a list opens on, and what gives it the button for the rest: more would be drawn for nobody. */
const opensOn = (wide: number) => wide + 3

/** The countries that a list opens on, and some that the note names. The first is `OWN`, that of the page. */
export const OWN = 'country:0'
export function roomCountries(figure: CountryFigure): ByCountry {
  const { every, unit } = countryFigure(figure)
  return {
    period: every === 'quarter' ? '2026-Q3' : every === 'half_year' ? '2026-S1' : '2025', unit: unitOf(figure), without: ['Country one', 'Country two', 'Country three'],
    rows: Array.from({ length: opensOn(16) }, (_, at) => ({ id: `country:${at}`, name: `Country ${at}`, value: VALUE[unit.kind] })), sources: credit(figure === 'house_price_index_real_10y' ? BANKS : OFFICE, ['changes'], every === 'quarter' ? ['changes'] : []),
  }
}

/* ---------- Its companies ---------- */

/** One company in a list can have a name of several lines, in words so long that a narrow line holds only one. */
const LONG_NAME = 'International Commercial Properties Development, Construction and Administration Company Limited'
const OPENS: CompanyAsk = { set: 'based', sector: PROPERTY_SECTOR, sort: 'value', page: 0, currency: null }, COMPANIES = 23
export const ROOM_COMPANIES: PropertyCompanies = {
  companies: 200, unplaced: 10, sources: ['Source: company filings.', 'Source: an exchange.'].map((words) => ({ words, figures: ['Companies'], ours: ['Companies'] })),
  opened: { ask: OPENS, list: {
    version: null, currency: 'USD', count: COMPANIES, all: 200, without: {}, unknown: 0, sectors: [PROPERTY_SECTOR],
    rows: Array.from({ length: opensOn(10) }, (_, at) => ({ key: `${at}`, name: at ? 'A property company, limited' : LONG_NAME, href: '/countries', sector: PROPERTY_SECTOR, value: 12.34e9, dividendYield: 3.3, priceToEarnings: 10, change: 10.5, nextResults: null, without: {}, based: null })),
  } satisfies CompanyPage },
}

/* ---------- Its regions ---------- */

/** The countries that the backend has regions of, with how many places the first measure has and how their codes begin: whether there is a map, what shape it has and whether the list has a box to find a place are known by these. */
export const PLACES: Readonly<Record<string, readonly [code: string, places: number]>> = {
  'country:austria': ['AT', 35], 'country:belgium': ['BE', 44], 'country:cyprus': ['CY', 1], 'country:czechia': ['CZ', 14], 'country:denmark': ['DK', 11], 'country:finland': ['FI', 19], 'country:france': ['FR', 101],
  'country:germany': ['DE', 400], 'country:greece': ['EL', 52], 'country:ireland': ['IE', 8], 'country:italy': ['IT', 107], 'country:luxembourg': ['LU', 1], 'country:netherlands': ['NL', 40], 'country:norway': ['NO', 17],
  'country:poland': ['PL', 73], 'country:portugal': ['PT', 26], 'country:spain': ['ES', 59], 'country:sweden': ['SE', 21], 'country:switzerland': ['CH', 26], 'country:turkey': ['TR', 81], 'country:united-kingdom': ['GB', 316], 'country:united-states': ['US', 4],
}
/** A year of rent by place, which one country has in the place of the other measures. */
const RENTS: Pick<PlacesView, 'figure' | 'figures' | 'level' | 'codes' | 'unit' | 'money' | 'period'> = {
  figure: 'year_of_rent_flats', figures: ['year_of_rent_flats', 'year_of_rent_terraced_houses'], level: 'municipality', codes: OUTLINES.GB.codes ?? '', unit: { kind: 'percent', decimals: 1 }, money: { rent: { kind: 'money', currency: 'GBP', decimals: 0 }, price: { kind: 'money', currency: 'GBP', decimals: 0 } }, period: '2026-10',
}
const ARRIVALS: typeof RENTS = { figure: 'net_arrivals', figures: ['net_arrivals', 'population_change'], level: 'nuts3', codes: 'NUTS 2024', unit: { kind: 'index', decimals: 1 }, period: '2024' }
/** What is asked for vacant homes, which another has in the place of them. */
const ASKED: typeof RENTS = { figure: 'asking_price', figures: ['asking_price', 'asking_rent'], level: 'census_region', codes: 'Census regions 2023', unit: { kind: 'money', currency: 'USD', decimals: 0 }, period: '2026-Q3' }
/** What the chapter opens on, and how many places the whole list has. Null for a country without regions. */
export function roomRegions(id: string): RegionsOpening & { many: number } | null {
  if (!Object.hasOwn(PLACES, id)) return null
  const [code, many] = PLACES[id], drawn = Math.min(many, opensOn(16)), rents = code === 'GB', asked = code === 'US', of = rents ? RENTS : asked ? ASKED : ARRIVALS, name = 'A region by its name'
  // Of a change, on both sides of zero, so that the shades of the map are as many as they can be, with one place that has no figure.
  const valueOf = (at: number) => (rents ? 9.9 - (7 * at) / drawn : asked ? 500e3 - 60e3 * at : 19.9 - (30 * at) / drawn)
  const places = Array.from({ length: drawn }, (_, at): Place => ({ id: `${code}${String(at).padStart(3, '0')}`, name, parent: null, value: !asked && at && at === drawn - 1 ? null : valueOf(at), marks: [], ...(rents ? { rent: { month: '2026-10', late: false, rent: 1_000, price: 200e3, yearBefore: 5.5, fiveYearsBefore: 5.5 } } : {}) }))
  const sources = credit(rents ? 'Source: Statistics office, an index of private rents: monthly price statistics, licensed under an open licence v.3.0.' : OFFICE, [PLACE_FIGURES[of.figure].label.toLowerCase()], rents ? [PLACE_FIGURES[of.figure].label.toLowerCase()] : [])
  // What is said under a line that was counted again, and of one quarter, takes room too.
  const [from, to] = asked ? ['1988-Q1', '2026-Q3'] : ['2014', '2024'], anew = asked ? { breaks: ['1989-Q1', '1993-Q1', '2002-Q1'] } : {}
  return {
    many,
    view: { ...of, places, whole: rents ? null : { name: 'The country', value: asked ? 350e3 : 5, marks: [] }, empty: [], sources },
    line: { state: 'ready', data: { figure: of.figure, id: places[0].id, name, unit: of.unit, points: line('own', name, from, to, valueOf(0)).points, ...anew, gaps: asked ? [] : GAPS('2019', '2021'), whole: rents ? null : { name: 'The country', points: line('whole', '', from, to, asked ? 350e3 : 5).points, ...anew }, marks: asked ? [{ date: '2025-Q4', marks: ['other_definition'] }] : [], redrawn: null, sources } },
  }
}
