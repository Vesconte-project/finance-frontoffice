import { APPLE_OWNERS, APPLE_YEARS } from '../apple-accounts'

/*
 * Apple's latest filed year as a flow. Every size comes from the filed figures; only where a
 * bar stands is set by hand. `along` runs with the money, `across` is a bar's place beside it,
 * so one drawing serves the wide page (left to right) and the phone (top to bottom).
 */
export type FlowTone = 'sales' | 'cost' | 'profit'
export type FlowBar = {
  key: Key
  label: string
  amount: number
  tone: FlowTone
  along: number
  across: number
  size: number
  /** The middle of the widest band leaving the bar, where its name fits; an end of the flow has none. */
  widest: number | null
}
export type FlowBand = { key: string; tone: FlowTone; from: number; to: number; start: number; end: number; size: number }

type Key = 'sales' | 'cost' | 'gross' | 'research' | 'selling' | 'operating' | 'tax' | 'net' | 'buybacks' | 'dividends' | 'kept'

const year = APPLE_YEARS[APPLE_YEARS.length - 1]!
const owners = APPLE_OWNERS.find(({ fiscalYear }) => fiscalYear === year.fiscalYear)!

export const APPLE_FILING = {
  fiscalYear: year.fiscalYear,
  filed: year.filed,
  href: `https://www.sec.gov/Archives/edgar/data/320193/${year.accession.replaceAll('-', '')}/${year.accession}-index.htm`,
}

/** The filed amounts, USD millions. Tax is net of other income, so each split adds up. */
const AMOUNTS: Record<Key, number> = {
  sales: year.sales,
  cost: year.costOfSales,
  gross: year.grossProfit,
  research: year.research,
  selling: year.selling,
  operating: year.operatingIncome,
  tax: year.operatingIncome - year.netIncome,
  net: year.netIncome,
  buybacks: owners.buybacks,
  dividends: owners.dividends,
  kept: year.netIncome - owners.buybacks - owners.dividends,
}

export const APPLE_TAX = { incomeTax: year.incomeTax, otherIncome: year.otherIncome }

const LABELS: Record<Key, [label: string, tone: FlowTone]> = {
  sales: ['Sales', 'sales'],
  cost: ['Cost of sales', 'cost'],
  gross: ['Gross profit', 'profit'],
  research: ['Research', 'cost'],
  selling: ['Selling and admin', 'cost'],
  operating: ['Operating profit', 'profit'],
  tax: ['Tax and other', 'cost'],
  net: ['Net profit', 'profit'],
  buybacks: ['Share buybacks', 'profit'],
  dividends: ['Dividends', 'profit'],
  kept: ['Kept', 'profit'],
}

const SPLITS: [Key, Key[]][] = [
  ['sales', ['cost', 'gross']],
  ['gross', ['research', 'selling', 'operating']],
  ['operating', ['tax', 'net']],
  ['net', ['buybacks', 'dividends', 'kept']],
]

/** Where the money ends, top to bottom. Together these are the whole of sales. */
export const ENDS = ['cost', 'research', 'selling', 'tax', 'buybacks', 'dividends', 'kept'] as const satisfies readonly Key[]

export type FlowPlan = {
  width: number
  height: number
  /** Drawing units for a billion dollars. */
  perBillion: number
  /** How thick a bar is, along the money. */
  bar: number
  places: Record<Key, [along: number, across: number]>
  labels?: Partial<Record<Key, string>>
}

const sizeOf = (key: Key, perBillion: number) => (AMOUNTS[key] / 1000) * perBillion

/** The ends of the flow on one line across `room`, with the same space between them. */
export function lineUpEnds(along: number, perBillion: number, room: number) {
  const gap = (room - ENDS.reduce((sum, key) => sum + sizeOf(key, perBillion), 0)) / (ENDS.length - 1)
  let across = 0
  return Object.fromEntries(ENDS.map((key) => {
    const place: [number, number] = [along, across]
    across += sizeOf(key, perBillion) + gap
    return [key, place]
  })) as Record<(typeof ENDS)[number], [along: number, across: number]>
}

export function layFlow({ perBillion, bar, places, labels }: FlowPlan): { bars: FlowBar[]; bands: FlowBand[] } {
  const size = (key: Key) => sizeOf(key, perBillion)
  const bands = SPLITS.flatMap(([source, parts]) => {
    let start = places[source][1]
    return parts.map((part) => {
      const band = {
        key: `${source}-${part}`,
        source,
        tone: LABELS[part][1],
        from: places[source][0] + bar,
        to: places[part][0],
        start,
        end: places[part][1],
        size: size(part),
      }
      start += size(part)
      return band
    })
  })
  const bars = (Object.keys(LABELS) as Key[]).map((key) => {
    const [label, tone] = LABELS[key]
    const [along, across] = places[key]
    const [widest] = bands.filter(({ source }) => source === key).sort((a, b) => b.size - a.size)
    return {
      key, label: labels?.[key] ?? label, amount: AMOUNTS[key], tone, along, across, size: size(key),
      widest: widest ? widest.start + widest.size / 2 : null,
    }
  })
  return { bars, bands }
}

/** USD millions as whole billions: at this rounding every split of the drawing still adds up. */
export function billions(amount: number) {
  return `$${Math.round(amount / 1000)}B`
}
