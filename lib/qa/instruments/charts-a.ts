import type { DatedFrame, TreemapGroup } from '@/lib/instruments/charts'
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
