import raw from './zones/portugal.json'
import shapes from './zones/portugal-shapes.json'
import { formatInstrumentDate, listed } from '../format'
import { instrumentHref } from '../href'
import type { IndicatorSources } from '../indicator'
import { AFTER_INFLATION, BEFORE_INFLATION, LOANS, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed } from '../property'
import type { CountryMeasure, RegionMeasure, RegionsView } from '../regions'
import type { InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange } from '../view'

/**
 * What a country costs, by region and against others, drawn on published figures of Portugal that were read from the
 * sources' files by hand on 2026-12-30 (homes: 2026-12-26). Only the gallery reads it. What is worked out here (a change,
 * a rent over a price, nights per resident) is the backend's to send.
 */
type Raw = (string | number)[][]
type ByRegion = Readonly<Record<string, readonly SeriesPoint[]>>
const points = (rows: Raw): SeriesPoint[] => rows.map(([date, value]) => ({ date: String(date), value: Number(value) }))
const PERCENT: InstrumentUnit = { kind: 'percent', decimals: 1 }, EURO: InstrumentUnit = { kind: 'money', currency: 'EUR', decimals: 0 }, KWH: InstrumentUnit = { kind: 'money', currency: 'EUR', decimals: 3 }
const from = (words: string, figures: readonly string[], ours: readonly string[] = []): IndicatorSources => [{ words, figures, ours }]
const EUROSTAT = 'Source: Eurostat', BIS = 'Source: Bank for International Settlements', INE = 'Source: INE, through Banco de Portugal'

const yearsBefore = (date: string, years: number) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`
const span = (years: number) => `in ${years} ${years === 1 ? 'year' : 'years'}`
/** Lines that all begin at 0% on the first date of each range. */
function compared(series: readonly InstrumentSeries[], years: readonly number[]): SeriesRange[] {
  const start = series.map((item) => item.points[0].date).sort().at(-1)!, end = series.map((item) => item.points.at(-1)!.date).sort()[0]
  const range = (key: string, first: string, period: string): SeriesRange => {
    const drawn = series.map((item) => { const base = item.points.find(({ date }) => date === first)!.value; return { ...item, points: item.points.filter(({ date }) => date >= first && date <= end).map(({ date, value }) => ({ date, value: (value / base - 1) * 100 })) } })
    return { key, from: first, series: drawn, changes: drawn.map(({ key: of, points: line }) => ({ series: of, value: line.at(-1)!.value, unit: 'percent' as const, period, tone: 'neutral' as const })) }
  }
  return [...years.flatMap((count) => (yearsBefore(end, count) > start ? [range(`${count}Y`, yearsBefore(end, count), span(count))] : [])), range('All', start, `since ${start.slice(0, 4)}`)]
}
/** The change of each line in points. */
function levels(series: readonly InstrumentSeries[], years: readonly number[], decimals: number): SeriesRange[] {
  const start = series[0].points[0].date, end = series[0].points.at(-1)!.date
  const range = (key: string, first: string, period: string): SeriesRange => ({ key, from: first, changes: series.map((item) => ({ series: item.key, value: item.points.at(-1)!.value - item.points.find(({ date }) => date >= first)!.value, unit: 'points' as const, period, tone: 'neutral' as const, decimals })) })
  return [...years.flatMap((count) => (yearsBefore(end, count) > start ? [range(`${count}Y`, yearsBefore(end, count), span(count))] : [])), range('All', start, `since ${start.slice(0, 4)}`)]
}

/* By region. */

const all = [{ key: 'whole', price: raw.homes.price, rent: raw.homes.rent }, ...raw.homes.regions].map(({ key, price, rent }) => ({ key, price: points(price), rent: points(rent) }))
const ofHomes = (read: (item: (typeof all)[number]) => readonly SeriesPoint[]): ByRegion => Object.fromEntries(all.map((item) => [item.key, read(item)]))
const ofZones = (key: keyof typeof raw.zones, read: (line: SeriesPoint[], region: string) => SeriesPoint[] = (line) => line): ByRegion => Object.fromEntries(Object.entries(raw.zones[key]).map(([region, line]) => [region, read(points(line), region)]))
/** Each figure over another of its own date. */
const over = (top: readonly SeriesPoint[], under: readonly SeriesPoint[], times = 1) => { const by = new Map(under.map(({ date, value }) => [date, value])); return top.flatMap(({ date, value }) => { const of = by.get(date); return of ? [{ date, value: (value * times) / of }] : [] }) }
const yearly = (line: readonly SeriesPoint[]) => over(line, line.map(({ date, value }) => ({ date: yearsBefore(date, -1), value })), 100).map(({ date, value }) => ({ date, value: value - 100 }))
const people = ofZones('people')

/**
 * The yearly rates of 2020 to 2022 are not drawn. In 2020 those of four areas are not what their own counts of people give
 * (the Algarve: 61 lost per 1,000, against 9 gained), and in 2022 Eurostat marks a break in every region.
 */
const RECOUNT = { gaps: [{ from: '2020', to: '2022', reason: 'Yearly counts do not agree' }] }, without = (line: SeriesPoint[]) => line.filter(({ date }) => date < '2020' || date > '2022')
const REDRAWN = 'Greater Lisbon, Setúbal, Centre, Alentejo and West and Tagus Valley begin in 2024, when the regions were redrawn.'
const STAYS = 'Booked through Airbnb, Booking and Expedia, and until 2024 Tripadvisor.'
const PER_1000: InstrumentUnit = { kind: 'index', decimals: 1 }
const HOMES: readonly RegionMeasure[] = [
  { key: 'price', label: 'Price', counts: 'Paid per m², last 12 months', unit: EURO, note: 'The middle price of homes sold.', sources: from(INE, ['price']), points: ofHomes((item) => item.price) },
  { key: 'change', label: '1-year change', counts: 'Price against a year earlier', unit: PERCENT, signed: true, sources: from(INE, ['change'], ['change']), points: ofHomes((item) => yearly(item.price)) },
  { key: 'rent', label: 'Rent', counts: 'New leases, per m² a month', unit: { kind: 'money', currency: 'EUR', decimals: 2 }, note: 'The middle rent of new leases, last 12 months.', sources: from(INE, ['rent']), points: ofHomes((item) => item.rent) },
  { key: 'over', label: 'Rent over price', counts: 'A year of rent, before costs', unit: PERCENT, note: 'Rented and sold homes differ: a guide between regions, not a return.', sources: from(INE, ['over'], ['over']), points: ofHomes((item) => over(item.rent, item.price, 1200)) },
]
const PEOPLE: readonly RegionMeasure[] = [
  { key: 'growth', label: 'People', counts: 'Gained or lost in a year, per 1,000', unit: PER_1000, signed: true, note: 'Births, deaths and moves.', sources: from(EUROSTAT, ['growth']), points: ofZones('growth', without), ...RECOUNT },
  { key: 'arrivals', label: 'Net arrivals', counts: 'Arrivals less departures in a year, per 1,000', unit: PER_1000, signed: true, note: 'Moves inside the country count too, and so do corrections of the count.', sources: from(EUROSTAT, ['arrivals']), points: ofZones('arrivals', without), ...RECOUNT },
  { key: 'income', label: 'Income', counts: 'After taxes, per person a year', unit: EURO, note: 'Before inflation.', sources: from(EUROSTAT, ['income']), points: ofZones('income') },
  { key: 'unemployment', label: 'Unemployment', counts: 'Of those who work or look for work', unit: PERCENT, note: 'From a survey: small regions move more from year to year.', sources: from(EUROSTAT, ['unemployment']), points: ofZones('unemployment'), breaks: ['2005', '2011', '2021'] },
]
const LETS: readonly RegionMeasure[] = [
  { key: 'head', label: 'Nights per resident', counts: 'Nights of guests in a year', unit: { kind: 'index', decimals: 1 }, note: `${STAYS} ${REDRAWN}`, sources: from(EUROSTAT, ['head'], ['head']), points: ofZones('nights', (line, region) => over(line, people[region])) },
  { key: 'nights', label: 'Nights', counts: 'Nights of guests in a year', unit: { kind: 'count' }, note: `${STAYS} ${REDRAWN}`, sources: from(EUROSTAT, ['nights']), points: ofZones('nights') },
]
export const REGIONS: RegionsView = {
  whole: 'Portugal', regions: raw.homes.regions.map(({ key, name }) => ({ key, name })),
  groups: [{ key: 'homes', label: 'Homes', measures: HOMES }, { key: 'people', label: 'People and income', measures: PEOPLE }, { key: 'lets', label: 'Short lets', measures: LETS }],
  shapes: { ...shapes, credit: 'Outlines: Direção-Geral do Território (DGT), CC BY 4.0, simplified', names: {
    north: { x: 425, y: 78, at: 'middle' }, centre: { x: 405, y: 215, at: 'middle' }, west: { x: 262, y: 318, at: 'end', short: 'West and Tagus' }, lisbon: { x: 255, y: 366, at: 'end' }, setubal: { x: 275, y: 408, at: 'end', short: 'Setúbal' },
    alentejo: { x: 405, y: 415, at: 'middle' }, algarve: { x: 298, y: 560, at: 'end' }, azores: { x: 0, y: 138, at: 'start' }, madeira: { x: 0, y: 466, at: 'start' },
  } },
}

/* The country against others. */

type Rows = readonly { area: string; name: string; slug?: string | null; value: number; last: string }[]
type Words = Pick<CountryMeasure, 'key' | 'label' | 'counts' | 'unit' | 'signed' | 'sources'>
function against(rows: Rows, tab: string, words: Words, gone: readonly string[] = [], opens = ''): CountryMeasure {
  const own = rows.find(({ area }) => area === 'PT')!, others = rows.filter((row) => row !== own).sort((a, b) => b.value - a.value)
  const note = `${opens}${formatInstrumentDate(own.last)}, of the ${rows.length} countries with that ${own.last.includes('Q') ? 'quarter' : own.last.includes('S') ? 'half-year' : 'year'}.${gone.length ? ` Without it: ${listed(gone)}.` : ''}`
  return { ...words, own: own.value, note, rows: others.map(({ area, name, slug, value }) => ({ key: area, name, value, ...(slug ? { href: instrumentHref('country', slug, tab) } : {}) })) }
}
const LEVEL: InstrumentUnit = { kind: 'index', decimals: 1 }
export const COSTS_ELSEWHERE: readonly CountryMeasure[] = [
  against(raw.others.level, '', { key: 'level', label: 'All prices', counts: 'All that households buy, EU average = 100', unit: LEVEL, sources: from(EUROSTAT, ['level']) }),
  against(raw.others.housing, '', { key: 'housing', label: 'Housing', counts: 'Housing, water and energy, EU average = 100', unit: LEVEL, sources: from(EUROSTAT, ['housing']) }),
  against(raw.others.home, '', { key: 'home', label: 'Electricity, homes', counts: 'Per kWh, taxes included', unit: KWH, sources: from(EUROSTAT, ['home']) }, ['Ukraine']),
  against(raw.others.company, '', { key: 'company', label: 'Electricity, companies', counts: 'Per kWh, without VAT', unit: KWH, sources: from(EUROSTAT, ['company']) }, ['Ukraine']),
]
export const PROPERTY_ELSEWHERE: readonly CountryMeasure[] = [
  against(raw.others.homes, 'property', { key: 'prices', label: 'House prices', counts: 'Change in 10 years, after inflation', unit: { kind: 'percent', decimals: 0 }, signed: true, sources: from(BIS, ['prices'], ['prices']) }, [], 'Ten years to '),
  against(raw.others.investment, 'property', { key: 'investment', label: 'Public investment', counts: 'Of the country’s output', unit: PERCENT, sources: from(EUROSTAT, ['investment']) }),
  against(raw.others.tax, 'property', { key: 'tax', label: 'Property taxes', counts: 'Collected in a year, of the country’s output', unit: PERCENT, sources: from(EUROSTAT, ['tax']) }, ['Luxembourg']),
]

/* The country over time. */

export type Line = { series: readonly InstrumentSeries[]; unit: InstrumentUnit; ranges?: readonly SeriesRange[]; domain?: readonly [number, number]; meta: string; note?: string; sources: IndicatorSources }
const beside = (key: 'home' | 'company' | 'investment' | 'tax'): InstrumentSeries[] => [{ key: 'own', label: 'Portugal', points: points(raw.lines[key].own) }, { key: 'eu', label: 'EU average', points: points(raw.lines[key].eu).filter(({ date }) => date >= String(raw.lines[key].own[0][0])) }]
export const PRICE_LEVEL: Line = { series: [{ key: 'level', label: 'All prices', points: points(raw.lines.level.own) }, { key: 'housing', label: 'Housing, water and energy', points: points(raw.lines.housing.own) }], unit: LEVEL, meta: 'EU average = 100', note: 'Compares what the same things cost in each country. It is not inflation. Housing, water and energy begin in 2022.', sources: from(EUROSTAT, ['level']) }
const home = beside('home'), company = beside('company'), charged = [...home, ...company].flatMap((line) => line.points.map(({ value }) => value)), domain = [Math.min(...charged), Math.max(...charged)] as const
export const ELECTRICITY: { homes: Line; companies: Line } = {
  homes: { series: home, unit: KWH, domain, meta: 'Per kWh, taxes included', note: 'Homes that use 2,500 to 5,000 kWh a year.', sources: from(EUROSTAT, ['home']) },
  companies: { series: company, unit: KWH, domain, meta: 'Per kWh, without VAT', note: 'Companies that use 500 to 2,000 MWh a year.', sources: from(EUROSTAT, ['company']) },
}
const investment = beside('investment'), tax = beside('tax')
export const INVESTMENT: Line = { series: investment, unit: PERCENT, meta: 'Of the country’s output', note: 'What the state spent on roads, schools, hospitals and other lasting things.', sources: from(EUROSTAT, ['investment']) }
export const TAXES: Line = { series: tax, unit: PERCENT, meta: 'Of the country’s output', note: 'Yearly taxes on land and buildings, as collected. Not the rate an owner pays.', sources: from(EUROSTAT, ['tax']) }

/** The average of the four quarters of each year, to stand beside a figure that is of a year. */
const years = (line: readonly SeriesPoint[]) => { const by = new Map<string, number[]>(); for (const { date, value } of line) by.set(date.slice(0, 4), [...(by.get(date.slice(0, 4)) ?? []), value]); return [...by].flatMap(([date, values]) => (values.length === 4 ? [{ date, value: values.reduce((sum, value) => sum + value, 0) / 4 }] : [])) }
const nominal = points(raw.prices.nominal), commercial: InstrumentSeries[] = [{ key: 'commercial', label: 'Commercial property', points: points(raw.commercial) }, { key: 'homes', label: 'Homes', points: years(nominal) }]
export const COMMERCIAL: Line = { series: commercial, unit: PERCENT, ranges: compared(commercial, [10]), meta: 'Prices, before inflation', note: 'One yearly figure for all commercial property in the country.', sources: from(BIS, ['commercial'], ['changes']) }

/* The blocks that the tab has already. */

const homes: InstrumentSeries[] = [{ key: 'real', label: AFTER_INFLATION, points: points(raw.prices.real) }, { key: 'nominal', label: BEFORE_INFLATION, points: nominal }], fall = raw.prices.fall
export const PRICES: HomePrices = {
  view: { series: homes, unit: PERCENT, ranges: compared(homes, [5, 10, 20]), measures: [] }, counts: null, anew: [], sources: from(BIS, ['prices'], ['changes']),
  falls: { since: homes[0].points[0].date, to: homes[0].points.at(-1)!.date, largest: { percent: fall.percent, from: fall.from, low: fall.to, back: fall.back, atStart: false } },
}
const rates: InstrumentSeries[] = [{ key: 'new', label: LOANS.own, points: points(raw.newRate) }, { key: 'all', label: LOANS.all, points: points(raw.allRate) }, { key: 'area', label: LOANS.area, points: points(raw.euroRate) }]
export const RATES: LoanRates = { series: rates, ranges: levels(rates, [5, 10], 2), gaps: [], sources: from('Source: European Central Bank', ['rates'], ['changes']) }
export const INCOMES: HomesAndIncomes = { compared: true, gaps: [], points: points(raw.incomes).map(({ date, value }) => ({ date, value: value - 100 })), sources: from(EUROSTAT, ['incomes'], ['distance from the average']) }
const lent = new Map<string, number[]>()
for (const { date, value } of points(raw.lending)) { const quarter = `${date.slice(0, 4)}-Q${Math.ceil(Number(date.slice(5)) / 3)}`; lent.set(quarter, [...(lent.get(quarter) ?? []), value]) }
export const LENT: LoansAgreed = { breaks: [], unit: { kind: 'money-compact', currency: 'EUR' }, sources: from('Source: European Central Bank', ['loans'], ['quarters']), quarters: [...lent].flatMap(([date, months]) => (months.length === 3 ? [{ date, value: months.reduce((sum, value) => sum + value, 0) * 1e6 }] : [])) }
