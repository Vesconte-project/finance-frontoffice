import type { DatedFrame, SplitPart, SplitTotal, TreemapGroup } from '@/lib/instruments/charts'
import { LAST_DAY, seeded } from '@/lib/qa/instruments/seed'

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
    change: round((random() - 0.38) * 40),
    members: [
      ...companies.map(([company, code, weight]) => ({
        key: code, name: company, code, weight, href: `/stocks/${code}`,
        change: code === 'QASV' ? null : round((random() - 0.4) * 62),
      })),
      { key: `${key}-rest`, name: `Other ${name.toLowerCase()}`, weight: rest, kind: 'rest' as const },
    ].sort((a, b) => b.weight - a.weight),
  })).sort((a, b) => b.weight - a.weight),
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
