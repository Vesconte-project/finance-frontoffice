import type { SeriesPoint } from '../../instruments/view'
import { dailySeries, LAST_DAY, seeded } from './seed'
import { round } from './sums'

/**
 * The invented companies that the example funds and the example index hold: one list, so a
 * company has the same sector, country and return on every page that names it. Only boards
 * import this.
 */

export type SectorKey = 'tech' | 'health' | 'finance' | 'industry' | 'shops' | 'media' | 'energy' | 'utilities'
export type PlaceKey = 'us' | 'euro' | 'uk' | 'japan' | 'switzerland' | 'denmark' | 'taiwan' | 'canada' | 'china' | 'other' | 'unknown'
export type Company = {
  code: string
  name: string
  sector: SectorKey
  base: PlaceKey
  /** Its supply chain on the Atlas map. */
  zone: string
  /** Share of the world fund, in percent. */
  weight: number
}

export const SECTORS: Record<SectorKey, string> = {
  tech: 'Technology', finance: 'Banks and insurance', health: 'Health care', energy: 'Energy', shops: 'Shops and food', industry: 'Industry', media: 'Media and telecom', utilities: 'Utilities and property',
}
export const PLACES: Record<PlaceKey, string> = {
  us: 'United States', euro: 'Euro area', uk: 'United Kingdom', japan: 'Japan', switzerland: 'Switzerland', denmark: 'Denmark', taiwan: 'Taiwan', canada: 'Canada', china: 'China', other: 'Other countries', unknown: 'Not disclosed',
}
export const PLACE_SLUGS: Partial<Record<PlaceKey, string>> = { us: 'united-states', uk: 'united-kingdom', japan: 'japan', switzerland: 'switzerland', denmark: 'denmark', taiwan: 'taiwan', canada: 'canada', china: 'china' }

const NAMED: readonly (readonly [code: string, name: string, sector: SectorKey, base: PlaceKey, weight: number, zone: string])[] = [
  ['QANO', 'Qa Northern Oil plc', 'energy', 'uk', 7.2, 'Oil and gas'],
  ['QAQ', 'Qa Fifteen Years of Quarters Inc.', 'tech', 'euro', 5.9, 'Software'],
  ['QAZB', 'Qa Zenith Bank', 'finance', 'us', 4.1, 'Lending'],
  ['QAM', 'Qa Medical', 'health', 'denmark', 3.1, 'Medicines'],
  ['QAR', 'Qa Rail', 'industry', 'us', 2.4, 'Freight'],
  ['QASW', 'Qa Semiconductor Works', 'tech', 'us', 2.2, 'Chips'],
  ['QACS', 'Qa Cloud Systems', 'tech', 'us', 1.9, 'Software'],
  ['QAOM', 'Qa Online Market', 'shops', 'us', 1.8, 'Retail'],
  ['QAVD', 'Qa Video', 'media', 'us', 1.5, 'Entertainment'],
  ['QACN', 'Qa Card Network', 'finance', 'us', 1.3, 'Payments'],
  ['QADV', 'Qa Devices', 'tech', 'us', 1.22, 'Chips'],
  ['QAPN', 'Qa Pharma Nord', 'health', 'us', 1.14, 'Medicines'],
  ['QAMI', 'Qa Mutual Insurance', 'finance', 'us', 1.08, 'Insurance'],
  ['QAMO', 'Qa Motors', 'shops', 'japan', 1.02, 'Cars'],
  ['QAFD', 'Qa Foods', 'shops', 'switzerland', 0.97, 'Food'],
  ['QATB', 'Qa Turbines', 'industry', 'us', 0.93, 'Machines'],
  ['QAMY', 'Qa Memory', 'tech', 'taiwan', 0.89, 'Chips'],
  ['QADX', 'Qa Diagnostics', 'health', 'us', 0.84, 'Medicines'],
  ['QAMN', 'Qa Mobile Networks', 'media', 'us', 0.8, 'Networks'],
  ['QAGD', 'Qa Grid', 'utilities', 'us', 0.77, 'Power'],
  ['QADR', 'Qa Drinks', 'shops', 'us', 0.74, 'Food'],
  ['QAPL', 'Qa Pipelines', 'energy', 'canada', 0.71, 'Oil and gas'],
  ['QAPS', 'Qa Payments Software', 'tech', 'us', 0.68, 'Payments'],
  ['QAAF', 'Qa Air Freight', 'industry', 'us', 0.65, 'Freight'],
  ['QACU', 'Qa Copper', 'industry', 'us', 0.62, 'Metals'],
  ['QASV', 'Qa Savings', 'finance', 'japan', 0.6, 'Lending'],
  ['QAWH', 'Qa Warehouses', 'utilities', 'us', 0.57, 'Property'],
  ['QAHT', 'Qa Hotels', 'shops', 'us', 0.55, 'Travel'],
  ['QACL', 'Qa Clinics', 'health', 'us', 0.52, 'Clinics'],
  ['QAWT', 'Qa Water', 'utilities', 'us', 0.5, 'Power'],
]

const NOUNS: Record<SectorKey, readonly (readonly [noun: string, zone: string])[]> = {
  tech: [['Data', 'Software'], ['Sensors', 'Chips'], ['Networks', 'Networks'], ['Robotics', 'Machines']],
  health: [['Biotech', 'Medicines'], ['Hospitals', 'Clinics'], ['Implants', 'Medicines']],
  finance: [['Bank', 'Lending'], ['Assurance', 'Insurance'], ['Exchange', 'Payments']],
  industry: [['Cement', 'Metals'], ['Aerospace', 'Machines'], ['Logistics', 'Freight']],
  shops: [['Stores', 'Retail'], ['Bakeries', 'Food'], ['Apparel', 'Retail']],
  media: [['Broadcasting', 'Entertainment'], ['Telecom', 'Networks']],
  energy: [['Petroleum', 'Oil and gas'], ['Drilling', 'Oil and gas']],
  utilities: [['Electric', 'Power'], ['Properties', 'Property']],
}
const FIRST = ['Harbour', 'Summit', 'Cedar', 'Granite', 'Delta', 'Meridian', 'Orchard', 'Falcon', 'Lantern', 'Willow', 'Prairie', 'Keystone', 'Juniper', 'Canyon', 'Beacon']
const MIX: readonly SectorKey[] = ['tech', 'finance', 'health', 'tech', 'industry', 'shops', 'media', 'tech', 'finance', 'energy', 'health', 'industry', 'shops', 'utilities']
const HOMES: readonly PlaceKey[] = ['us', 'us', 'us', 'euro', 'us', 'japan', 'us', 'us', 'uk', 'us', 'us', 'canada', 'us']

const made: Company[] = []
const codes = new Set(NAMED.map(([code]) => code))
for (let index = 0; made.length < 90; index += 1) {
  const sector = MIX[index % MIX.length]
  const [noun, zone] = NOUNS[sector][Math.floor(index / MIX.length) % NOUNS[sector].length]
  const first = FIRST[(index * 7 + Math.floor(index / 15)) % FIRST.length]
  const name = `Qa ${first} ${noun}`
  if (made.some((company) => company.name === name)) continue
  const stem = `QA${first[0]}${noun[0].toUpperCase()}`
  const code = codes.has(stem) ? [...first.slice(1).toUpperCase(), ...'XYZW'].map((letter) => `${stem}${letter}`).find((item) => !codes.has(item))! : stem
  codes.add(code)
  made.push({ code, name, sector, base: HOMES[index % HOMES.length], zone, weight: round(0.48 * Math.exp(-made.length / 62)) })
}

/** The 120 largest, largest first. */
export const COMPANIES: readonly Company[] = [
  ...NAMED.map(([code, name, sector, base, weight, zone]) => ({ code, name, sector, base, weight, zone })), ...made,
].sort((a, b) => b.weight - a.weight)

/** What the smaller companies hold together, by sector: everything not listed above. */
const REST_MIX: Record<SectorKey, number> = { tech: 0.21, finance: 0.17, health: 0.12, energy: 0.05, shops: 0.15, industry: 0.16, media: 0.06, utilities: 0.08 }
export const LISTED = round(COMPANIES.reduce((sum, company) => sum + company.weight, 0))
export const NOT_LISTED = round(100 - LISTED)
export const REST: Record<SectorKey, number> = (() => {
  const shares = Object.fromEntries(Object.entries(REST_MIX).map(([key, share]) => [key, round(NOT_LISTED * share)])) as Record<SectorKey, number>
  shares.tech = round(shares.tech + NOT_LISTED - Object.values(shares).reduce((sum, value) => sum + value, 0))
  return shares
})()
/** Where the smaller ones are based. */
export const REST_HOMES: Partial<Record<PlaceKey, number>> = { us: 0.62, euro: 0.11, japan: 0.1, uk: 0.05, canada: 0.05, switzerland: 0.02, other: 0.05 }

/** Share of the world fund's weight based in a place, in percent. */
export const weightIn = (place: PlaceKey) => round(COMPANIES.reduce((sum, company) => sum + (company.base === place ? company.weight : 0), (REST_HOMES[place] ?? 0) * NOT_LISTED), 1)
export const weightOfCompany = (code: string) => COMPANIES.find((company) => company.code === code)!.weight

/** Where a company earns, in percent of its revenue. */
const EARNS: Record<string, Partial<Record<PlaceKey, number>>> = {
  QANO: { uk: 26, euro: 24, us: 30, other: 20 }, QAQ: { us: 64, euro: 22, china: 8, other: 6 },
  QAM: { us: 55, euro: 24, china: 8, other: 13 }, QASW: { us: 34, china: 30, taiwan: 24, unknown: 12 }, QAR: { us: 92, canada: 8 },
}
const SECTOR_EARNS: Record<SectorKey, Partial<Record<PlaceKey, number>>> = {
  tech: { us: 56, euro: 14, china: 9, japan: 6, taiwan: 4, unknown: 11 }, finance: { us: 63, euro: 15, uk: 7, japan: 8, unknown: 7 },
  health: { us: 64, euro: 17, japan: 6, china: 4, unknown: 9 }, energy: { us: 61, uk: 8, other: 22, unknown: 9 },
  shops: { us: 58, euro: 15, japan: 9, china: 8, other: 10 }, industry: { us: 57, euro: 16, china: 7, japan: 8, unknown: 12 },
  media: { us: 78, euro: 9, japan: 5, unknown: 8 }, utilities: { us: 86, euro: 6, uk: 4, unknown: 4 },
}
export const earnsOf = (code: string, sector: SectorKey) => EARNS[code] ?? SECTOR_EARNS[sector]

/* ---------- Returns ---------- */

/** The fund of large US shares, US$: the market every company here moves with. */
export const US_PRICE: SeriesPoint[] = dailySeries('1993-01-29', {
  seed: 211, noise: 0.016,
  through: [['1993-01-29', 44], ['1995-01-03', 46], ['2000-03-24', 152], ['2002-10-09', 78], ['2007-10-09', 156], ['2009-03-09', 68], ['2015-05-20', 213], ['2016-02-11', 185], ['2018-09-20', 292], ['2018-12-24', 236], ['2020-02-19', 338], ['2020-03-23', 224], ['2021-12-31', 477], ['2022-10-12', 357], ['2025-02-19', 612], ['2025-04-08', 498], ['2025-12-18', 652], ['2026-03-30', 611], ['2026-07-15', 702], ['2026-10-14', 668], [LAST_DAY, 706]],
})

/** The dates a move can be measured between: a year ago, each month's last close, and the last days. */
export const STOPS = ['2025-12-18', '2025-12-31', '2026-01-30', '2026-02-27', '2026-03-31', '2026-04-30', '2026-05-29', '2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30', '2026-10-30', '2026-11-18', '2026-11-30', '2026-12-11', '2026-12-17', LAST_DAY] as const
export type Stop = (typeof STOPS)[number]
const DAYS = STOPS.map((date) => (Date.parse(date) - Date.parse(STOPS[0])) / 86_400_000)
const market = STOPS.map((date) => Math.log(US_PRICE.find((point) => point.date === date)!.value))

export const seedOf = (text: string) => [...text].reduce((sum, letter, index) => sum + letter.charCodeAt(0) * (index + 7) * 131, 17)
const normal = (random: () => number) => (random() + random() + random() + random() - 2) * Math.sqrt(3)

const PATHS = new Map(COMPANIES.map(({ code }) => {
  const random = seeded(seedOf(code))
  const beta = 0.6 + random() * 0.8, drift = normal(random) * 0.09
  let own = 0
  return [code, STOPS.map((_, index) => {
    if (index > 0) own += normal(random) * 0.17 * Math.sqrt((DAYS[index] - DAYS[index - 1]) / 365)
    return beta * (market[index] - market[0]) + drift * (DAYS[index] / 365) + own
  })] as const
}))

/** A company's return between two stops, in percent of its price in its own money. */
export function returnBetween(code: string, from: Stop, to: Stop): number {
  const path = PATHS.get(code)!
  return (Math.exp(path[STOPS.indexOf(to)] - path[STOPS.indexOf(from)]) - 1) * 100
}
export const FROM: Record<'1D' | '1W' | '1M' | '1Y', Stop> = { '1D': '2026-12-17', '1W': '2026-12-11', '1M': '2026-11-18', '1Y': '2025-12-18' }
/** Its return over a period, in its own money; five and ten years are paths of their own. */
export function returnOver(code: string, period: '1D' | '1W' | '1M' | '1Y' | '5Y' | '10Y'): number {
  if (period !== '5Y' && period !== '10Y') return returnBetween(code, FROM[period], LAST_DAY)
  const long = period === '10Y', random = seeded(seedOf(code) + (long ? 10 : 5))
  return (Math.exp(Math.log(long ? 2.2 : 1.45) + normal(random) * (long ? 0.55 : 0.42)) - 1) * 100
}
/** Its price through the year in its own money, begun at 100: every small line and change of a company is read from it. */
export const priceOf = (code: string): SeriesPoint[] => PATHS.get(code)!.map((value, index) => ({ date: STOPS[index], value: round(100 * Math.exp(value), 4) }))

/** The funds that more than one page, or the search, names. */
export const FUND_NAMES = {
  QAWLD: 'Qa World Equity ETF', QABND: 'Qa US Bond ETF', QA500: 'Qa 500 ETF', QATEC: 'Qa Technology ETF', QADIV: 'Qa Dividend ETF', QAEUR: 'Qa Europe ETF', QAGOV: 'Qa Government Bond ETF',
} as const
/** The name of a company or a fund, by its code: no page types one again. */
export const nameOfCode = (code: string): string => (FUND_NAMES as Record<string, string>)[code] ?? COMPANIES.find((company) => company.code === code)!.name

export const stockHref = (code: string) => `/stocks/${code}`
