import type { DatedFrame, MirrorRow, MirrorSeries, RiverFlow, RiverNode, RiverStage, SplitPart, SplitTotal, StreamPart, StreamPoint, TreemapGroup } from '@/lib/instruments/charts'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { besideChoice, knownOnChoice } from '@/lib/instruments/view-choices'
import { LAST_DAY, seeded } from '@/lib/qa/instruments/seed'
import type { ViewChoice } from '@/lib/view-params'

/** Invented examples for the charts of parts and wholes. Every number is made up and the same on every load. */

type Company = readonly [name: string, code: string, weight: number]

/** One fund, by sector. The weights add up to 100 with the part not disclosed. */
const SECTORS: readonly (readonly [key: string, name: string, companies: readonly Company[], rest: number])[] = [
  ['tech', 'Technology', [['Qa Semiconductor Works', 'QASW', 7.1], ['Qa Fifteen Years of Quarters Inc.', 'QAQ', 5.9], ['Qa Cloud Systems', 'QACS', 4.6], ['Qa Devices', 'QADV', 3.2], ['Qa Memory', 'QAMY', 1.4], ['Qa Payments Software', 'QAPS', 0.9]], 2.7],
  ['health', 'Health care', [['Qa Medical', 'QAM', 3.8], ['Qa Pharma Nord', 'QAPN', 2.9], ['Qa Diagnostics', 'QADX', 1.7], ['Qa Clinics', 'QACL', 0.8]], 2.6],
  ['finance', 'Banks and insurance', [['Qa Banco do Atlântico', 'QABA', 3.1], ['Qa Mutual Insurance', 'QAMI', 2.2], ['Qa Card Network', 'QACN', 1.9], ['Qa Savings', 'QASV', 0.7]], 3],
  ['industry', 'Industry', [['Qa Rail', 'QAR', 2.4], ['Qa Turbines', 'QATB', 2.1], ['Qa Air Freight', 'QAAF', 1.2]], 3.7],
  ['shops', 'Shops and leisure', [['Qa Online Market', 'QAOM', 3.4], ['Qa Motors', 'QAMO', 1.8], ['Qa Hotels', 'QAHT', 0.9]], 2.5],
  ['media', 'Media and telecom', [['Qa Video', 'QAVD', 3.3], ['Qa Mobile Networks', 'QAMN', 1.6]], 1.8],
  ['staples', 'Food and household', [['Qa Foods', 'QAFD', 2], ['Qa Drinks', 'QADR', 1.5]], 2],
  ['energy', 'Energy', [['Qa Northern Oil plc', 'QANO', 2.2], ['Qa Pipelines', 'QAPL', 0.8]], 1.1],
  ['utilities', 'Utilities', [['Qa Grid', 'QAGD', 1.3], ['Qa Water', 'QAWT', 0.6]], 0.7],
  ['materials', 'Materials', [['Qa Copper', 'QACU', 1.1]], 0.9],
  ['property', 'Property', [['Qa Warehouses', 'QAWH', 0.9]], 0.6],
]
const round = (value: number, digits = 1) => Number(value.toFixed(digits))
const LISTED = SECTORS.reduce((sum, [, , companies, rest]) => sum + rest + companies.reduce((all, company) => all + company[2], 0), 0)

const random = seeded(71)
export const FUND_GROUPS: TreemapGroup[] = [
  ...SECTORS.map(([key, name, companies, rest]) => ({
    key,
    name,
    weight: round(rest + companies.reduce((sum, company) => sum + company[2], 0)),
    members: [
      ...companies.map(([company, code, weight]) => ({
        key: code, name: company, code, weight, href: `/stocks/${code}`,
        change: code === 'QASV' ? null : round((random() - 0.4) * 62),
      })),
      { key: `${key}-rest`, name: 'Others', weight: rest, kind: 'rest' as const, count: Math.round(rest * 38), change: round((random() - 0.4) * 24) },
    ].sort((a, b) => b.weight - a.weight),
  })).map((group) => ({ ...group, change: round(group.members.reduce((sum, member) => sum + member.weight * (member.change ?? 0), 0) / group.weight) })).sort((a, b) => b.weight - a.weight),
  { key: 'unknown', name: 'Not disclosed', weight: round(100 - LISTED), members: [{ key: 'unknown', name: 'Not disclosed', weight: round(100 - LISTED), kind: 'unknown' }] },
]
export const FUND_DATE = LAST_DAY

/** Quarter ends since funds began to report their holdings each quarter. */
const QUARTERS = Array.from({ length: 29 }, (_, index) => {
  const end = new Date(Date.UTC(2019, 9 + index * 3 + 3, 0))
  return end.toISOString().slice(0, 10)
}).filter((date) => date <= LAST_DAY)
const BOUGHT: Record<string, string> = { QAOW: 'bought 2023', QATV: 'failed 2022', QAPC: 'dropped 2024' }
const EVER: readonly Company[] = [
  ...SECTORS.flatMap(([, , companies]) => companies).filter(([, , weight]) => weight >= 1.7),
  ['Qa Old Works', 'QAOW', 0], ['Qa Television', 'QATV', 0], ['Qa Personal Computers', 'QAPC', 0],
]
const STARTS: Record<string, number> = { QAOW: 4.8, QATV: 3.1, QAPC: 5.4, QASW: 0.8, QACS: 2.1, QAOM: 1.5, QANO: 5.2, QABA: 4.4 }
const ENDS: Record<string, number> = { QAOW: 14, QATV: 10, QAPC: 19 }
const wobble = seeded(89)
const PATHS = EVER.map(([name, code, now]) => {
  const start = STARTS[code] ?? now * (0.7 + wobble() * 0.7)
  return {
    name, code,
    values: QUARTERS.map((_, index) => {
      const end = ENDS[code]
      if (end !== undefined && index >= end) return null
      const share = index / (QUARTERS.length - 1)
      return index === QUARTERS.length - 1 ? now : round(start + ((now || start * 0.4) - start) * share + (wobble() - 0.5) * 0.5, 2)
    }),
  }
})
const TOP = 15
const topAt = (index: number) => PATHS.flatMap((path) => (path.values[index] === null || path.values[index]! <= 0 ? [] : [{ ...path, value: path.values[index]! }])).sort((a, b) => b.value - a.value).slice(0, TOP)
export const HOLDING_FRAMES: DatedFrame[] = QUARTERS.map((date, index) => {
  const rows = topAt(index), before = index > 0 ? topAt(index - 1) : rows
  const today = topAt(QUARTERS.length - 1)
  return {
    date,
    rows: rows.map(({ name, code, value, values }) => ({
      key: code, name, value, href: BOUGHT[code] ? undefined : `/stocks/${code}`,
      latest: values.at(-1),
      ...(!before.some((row) => row.code === code) ? { mark: 'entered' as const }
        : BOUGHT[code] || !today.some((row) => row.code === code) ? { mark: 'gone' as const, fate: BOUGHT[code] } : {}),
    })),
    left: before.filter((row) => !rows.some((item) => item.code === row.code)).map(({ name, code, value }) => ({ key: code, name, value, fate: BOUGHT[code] })),
  }
})

export const RETURN_SPLIT: { parts: SplitPart[]; total: SplitTotal } = {
  parts: [
    { key: 'profits', name: 'Profits grew', value: 7.4 },
    { key: 'price', name: 'Price paid for them', value: -2.1 },
    { key: 'payouts', name: 'Payouts', value: 2.3 },
    { key: 'currency', name: 'Currency', value: -1.3 },
  ],
  total: { name: 'My return', value: 6.3 },
}
/** The parts fall 0.9 short of the total: the difference is drawn. */
export const YIELD_SPLIT: { parts: SplitPart[]; total: SplitTotal } = {
  parts: [{ key: 'real', name: 'Real yield', value: 1.6 }, { key: 'inflation', name: 'Inflation priced in', value: 1.7 }],
  total: { name: '10-year yield', value: 4.2 },
}
export const CONTRIBUTIONS: { parts: SplitPart[]; total: SplitTotal } = {
  parts: [
    { key: 'QACS', name: 'Qa Cloud Systems', value: 1.12, href: '/stocks/QACS' },
    { key: 'QAQ', name: 'Qa Fifteen Years of Quarters Inc.', value: 0.84, href: '/stocks/QAQ' },
    { key: 'QASW', name: 'Qa Semiconductor Works', value: -0.78, href: '/stocks/QASW' },
    { key: 'QAMI', name: 'Qa Mutual Insurance', value: 0.52, href: '/stocks/QAMI' },
    { key: 'QAVD', name: 'Qa Video', value: -0.49, href: '/stocks/QAVD' },
    { key: 'QAOM', name: 'Qa Online Market', value: -0.41, href: '/stocks/QAOM' },
    { key: 'QATB', name: 'Qa Turbines', value: 0.36, href: '/stocks/QATB' },
    { key: 'QABA', name: 'Qa Banco do Atlântico', value: 0.28, href: '/stocks/QABA' },
    { key: 'rest', name: '1,241 other companies', value: 1.94, kind: 'rest' },
    { key: 'payouts', name: 'Payouts', value: 0.41 },
    { key: 'currency', name: 'Currency', value: -0.63 },
  ],
  total: { name: 'Fund in 3 months', value: 3.16 },
}
export const INFLATION_STEPS: { start: SplitTotal; parts: SplitPart[]; total: SplitTotal } = {
  start: { name: 'October', value: 2.9 },
  parts: [
    { key: 'energy', name: 'Energy', value: -0.21 },
    { key: 'food', name: 'Food', value: 0.06 },
    { key: 'homes', name: 'Homes', value: -0.09 },
    { key: 'goods', name: 'Other goods', value: 0.05 },
    { key: 'services', name: 'Other services', value: 0.09 },
  ],
  total: { name: 'November', value: 2.8 },
}

/** Where $100 in the fund goes. Each company earns in several places: whole paths, then the sums. */
type Earner = readonly [key: string, name: string, sector: string, value: number, places: Readonly<Record<string, number>>]
const EARNERS: readonly Earner[] = [
  ['QASW', 'Qa Semiconductor Works', 'tech', 9.2, { us: 30, china: 38, taiwan: 20, unknown: 12 }],
  ['QAQ', 'Qa Fifteen Years', 'tech', 8.1, { us: 52, europe: 28, china: 12, other: 8 }],
  ['QACS', 'Qa Cloud Systems', 'tech', 6.4, { us: 61, europe: 25, other: 14 }],
  ['tech-rest', 'Other technology', 'tech', 9.3, { us: 45, europe: 15, japan: 10, china: 10, unknown: 20 }],
  ['QAM', 'Qa Medical', 'health', 5.8, { us: 48, europe: 42, other: 10 }],
  ['health-rest', 'Other health care', 'health', 8.2, { us: 50, europe: 25, japan: 8, unknown: 17 }],
  ['QABA', 'Qa Banco do Atlântico', 'finance', 5.1, { europe: 74, other: 26 }],
  ['finance-rest', 'Other finance', 'finance', 10.4, { us: 44, europe: 21, japan: 9, uk: 14, unknown: 12 }],
  ['QANO', 'Qa Northern Oil plc', 'energy', 4.3, { uk: 34, europe: 26, us: 18, other: 22 }],
  ['energy-rest', 'Other energy', 'energy', 3.9, { us: 55, other: 30, unknown: 15 }],
  ['goods-rest', 'Goods and shops', 'goods', 17.1, { us: 41, europe: 19, china: 11, japan: 10, uk: 6, unknown: 13 }],
  ['industry-rest', 'Industry', 'industry', 12.2, { us: 36, europe: 24, japan: 12, china: 9, uk: 5, unknown: 14 }],
]
const PLACES: Record<string, readonly [name: string, currency: string]> = {
  us: ['United States', 'usd'], europe: ['Euro area', 'eur'], japan: ['Japan', 'jpy'], uk: ['United Kingdom', 'gbp'],
  china: ['China', 'cny'], taiwan: ['Taiwan', 'twd'], other: ['Other countries', 'other-money'], unknown: ['Not disclosed', 'unknown-money'],
}
const FLOWS: RiverFlow[] = EARNERS.flatMap(([key, , sector, value, places]) => Object.entries(places).map(([place, share]) => ({
  path: ['fund', key, `s-${sector}`, place, PLACES[place][1]], value: (value * share) / 100,
})))
const through = (key: string) => round(FLOWS.reduce((sum, flow) => sum + (flow.path.includes(key) ? flow.value : 0), 0), 2)
const riverNode = (stage: string, key: string, name: string, extra: Partial<RiverNode> = {}): RiverNode => ({ key, stage, name, value: through(key), ...extra })
export const RIVER: { stages: RiverStage[]; nodes: RiverNode[]; flows: RiverFlow[] } = {
  stages: [
    { key: 'fund', name: 'Fund' }, { key: 'company', name: 'Companies' }, { key: 'sector', name: 'Sectors' },
    { key: 'country', name: 'Earned in' }, { key: 'currency', name: 'Currencies', note: 'estimate' },
  ],
  nodes: [
    riverNode('fund', 'fund', 'Qa World'),
    ...EARNERS.map(([key, name]) => riverNode('company', key, name, key.endsWith('rest') ? { kind: 'rest' } : { href: `/stocks/${key}` })),
    ...([['tech', 'Technology'], ['health', 'Health care'], ['finance', 'Finance'], ['energy', 'Energy'], ['goods', 'Goods'], ['industry', 'Industry']] as const).map(([key, name]) => riverNode('sector', `s-${key}`, name)),
    ...Object.entries(PLACES).map(([key, [name]]) => riverNode('country', key, name, key === 'unknown' ? { kind: 'unknown' } : key === 'other' ? { kind: 'rest' } : { href: `/qa/instruments/country/${key}` })),
    ...([['usd', 'US dollar'], ['eur', 'Euro'], ['jpy', 'Japanese yen'], ['gbp', 'British pound'], ['cny', 'Chinese yuan'], ['twd', 'Taiwan dollar'], ['other-money', 'Other currencies'], ['unknown-money', 'Not disclosed']] as const)
      .map(([key, name]) => riverNode('currency', key, name, key === 'unknown-money' ? { kind: 'unknown' } : key === 'other-money' ? { kind: 'rest' } : {})),
  ],
  flows: FLOWS,
}

/** Sector shares of a market at each year end since 1990. They sum to 100. */
const drift = seeded(103)
const STREAM: readonly (readonly [key: string, name: string, from: number, peak: number, to: number])[] = [
  ['tech', 'Technology', 7, 27, 31], ['health', 'Health care', 9, 13, 11], ['finance', 'Banks and insurance', 9, 19, 13], ['media', 'Media and telecom', 10, 7, 10],
  ['shops', 'Shops and leisure', 13, 10, 10], ['industry', 'Industry', 15, 10, 8], ['staples', 'Food and household', 13, 9, 6], ['energy', 'Energy', 13, 8, 4], ['utilities', 'Utilities', 6, 3, 3],
]
export const STREAM_PARTS: StreamPart[] = [...STREAM.map(([key, name]) => ({ key, name })), { key: 'unknown', name: 'Not classified', kind: 'unknown' }]
export const STREAM_POINTS: StreamPoint[] = Array.from({ length: 37 }, (_, index) => {
  const year = 1990 + index
  const raw = STREAM.map(([key, , from, peak, to]) => {
    const share = index <= 10 ? from + (peak - from) * (index / 10) : peak + (to - peak) * ((index - 10) / 26)
    const bubble = key === 'tech' && year > 2000 && year < 2014 ? -11 * Math.sin(((year - 2000) / 14) * Math.PI) : 0
    return Math.max(1, share + bubble + (drift() - 0.5) * 1.4)
  })
  const unknown = Math.max(0, 9 - index * 0.5)
  const sum = raw.reduce((all, value) => all + value, 0)
  const shares = raw.map((value) => round((value / sum) * (100 - unknown)))
  shares[0] = round(100 - unknown - shares.slice(1).reduce((all, value) => all + value, 0))
  return { date: year === 2026 ? LAST_DAY : `${year}-12-31`, shares: [...shares, round(unknown)] }
})

/** Two companies' disclosures and what they leave out, as a currency's or a commodity's ledger reads. */
export const LEDGER: { series: MirrorSeries[]; rows: MirrorRow[] } = {
  series: [
    { key: 'costs', name: 'Costs', side: 'left' }, { key: 'debt', name: 'Debt', side: 'left' },
    { key: 'revenue', name: 'Revenue', side: 'right' },
  ],
  rows: [
    { key: 'QABA', name: 'Qa Banco do Atlântico', href: '/stocks/QABA', basis: 'annual report, 2025', values: [61, 34, 74] },
    { key: 'QAFD', name: 'Qa Foods', href: '/stocks/QAFD', basis: 'annual report, 2025', values: [38, 21, 46] },
    { key: 'QAM', name: 'Qa Medical', href: '/stocks/QAM', basis: 'annual report, 2025', values: [22, 40, 42] },
    { key: 'QAQ', name: 'Qa Fifteen Years of Quarters Inc.', href: '/stocks/QAQ', basis: '10-K, 2025', values: [null, 8, 28], missing: 'Not reported' },
    { key: 'QANO', name: 'Qa Northern Oil plc', href: '/stocks/QANO', basis: 'annual report, 2025', values: [17, 0, 26] },
  ],
}

const TRADE_ROWS = [['Crude oil', 3.1, 0], ['Natural gas', 1.4, 0], ['Chips', 0.9, 0.4], ['Wheat', 0.3, 0.1], ['Copper', 0.2, 0], ['Cars', 0.8, 3.6], ['Machines', 0.7, 2.9], ['Medicines', 0.6, 0.5]] as const
export const TRADE: { series: MirrorSeries[]; rows: MirrorRow[] } = {
  series: [{ key: 'bought', name: 'Bought', side: 'left' }, { key: 'sold', name: 'Sold', side: 'right' }],
  rows: TRADE_ROWS.map(([name, bought, sold]) => ({ key: name, name, values: [bought, sold] })),
}

/** Population by age and sex every five years, 1950 to 2100: a triangle that turns into a column. */
const BANDS = Array.from({ length: 21 }, (_, index) => 100 - index * 5)
const AGE_FRAMES = Array.from({ length: 31 }, (_, index) => {
  const year = 1950 + index * 5, turn = index / 30
  const raw = BANDS.map((age) => {
    const young = Math.max(0, 1 - age / 92) ** 1.35
    const old = 1 / (1 + Math.exp((age - 84) / 6)) * (0.72 + 0.28 * (1 - Math.abs(age - (26 + index * 2.2)) / 90))
    return young * (1 - turn) ** 1.2 + old * Math.min(1, turn * 1.5)
  })
  const sum = raw.reduce((all, value) => all + value, 0) * 2
  return {
    date: `${year}-07`,
    rows: BANDS.map((age, row) => {
      const half = (raw[row] / sum) * 100, tilt = age > 60 ? (age - 60) * 0.006 : -0.02
      return { key: String(age), name: age === 100 ? '100+' : `${age}–${age + 4}`, values: [round(half * (1 - tilt)), round(half * (1 + tilt))] }
    }),
  }
})
export const AGES: { series: MirrorSeries[]; frames: { date: string; rows: MirrorRow[] }[]; max: number } = {
  series: [{ key: 'men', name: 'Men', side: 'left' }, { key: 'women', name: 'Women', side: 'right' }],
  frames: AGE_FRAMES,
  max: Math.max(...AGE_FRAMES.flatMap((frame) => frame.rows.flatMap((row) => row.values))),
}

/** Page-wide choices: a country's three, and a page with one of its own. */
export const COUNTRY_VIEWS = [
  { param: 'currency', own: 'JPY', note: 'Exchange price', codes: ['EUR', 'USD', 'GBP', 'CHF', 'BRL'] },
  besideChoice(['Germany', 'France', 'Portugal', 'South Korea', 'United Kingdom', 'United States'].map((label) => ({ value: label.toLowerCase().replace(/ /g, '-'), label }))),
  knownOnChoice(['2026-11', '2026-10', '2026-09', '2026-06', '2025-12', '2025-06', '2024-12', '2023-12', '2022-12']),
] as const
export const CREDIT_VIEW: ViewChoice = { param: 'grade', label: 'Grade', defaultValue: 'high-yield', options: [{ value: 'investment', label: 'Investment grade' }, { value: 'high-yield', label: 'High yield' }] }
export const VIEW_IDENTITY: InstrumentIdentity = {
  kind: 'country', name: 'Qa Country', code: null, line: 'Country · yen · Tokyo exchange',
  value: { value: 2784.1, unit: { kind: 'index' }, date: LAST_DAY, dateLabel: 'Close' },
  change: { value: 11.4, unit: 'percent', period: 'in 1 year', tone: 'price' },
}
