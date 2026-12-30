import raw from './zones/portugal.json'
import shapes from './zones/portugal-shapes.json'
import type { IndicatorSources } from '../indicator'
import type { RegionMeasure, RegionsView } from '../regions'
import type { InstrumentUnit, SeriesPoint } from '../view'

/**
 * Portugal by region, on published figures that were read from the sources' files by hand on 2026-12-30 (homes: 2026-12-26).
 * Only the gallery reads it: the Regions block of the Property tab has no answer of the backend to draw yet. What is worked out here (a
 * change, a rent over a price, nights per resident) is the backend's to send.
 */
type Raw = (string | number)[][]
type ByRegion = Readonly<Record<string, readonly SeriesPoint[]>>
const points = (rows: Raw): SeriesPoint[] => rows.map(([date, value]) => ({ date: String(date), value: Number(value) }))
const PERCENT: InstrumentUnit = { kind: 'percent', decimals: 1 }, EURO: InstrumentUnit = { kind: 'money', currency: 'EUR', decimals: 0 }
const from = (words: string, figures: readonly string[], ours: readonly string[] = []): IndicatorSources => [{ words, figures, ours }]
const EUROSTAT = 'Source: Eurostat', INE = 'Source: INE, through Banco de Portugal'

const yearsBefore = (date: string, years: number) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`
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
