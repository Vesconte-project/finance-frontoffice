import { APPLE_YEARS, type FiledYear } from '../apple-accounts'

/** Where a year's sales went. The first five are the ends of the flow; the rest are the steps between them. */
export const PARTS = ['costOfSales', 'research', 'selling', 'incomeTax', 'netIncome', 'sales', 'grossProfit', 'operatingIncome'] as const
export type Part = (typeof PARTS)[number]
export type PartRole = 'sales' | 'cost' | 'profit'

export const ENDS = ['costOfSales', 'research', 'selling', 'incomeTax', 'netIncome'] as const satisfies readonly Part[]

export const PART: Record<Part, { label: string; role: PartRole; said: string }> = {
  sales: { label: 'Sales', role: 'sales', said: 'sold by Apple' },
  costOfSales: { label: 'Cost of sales', role: 'cost', said: 'cost of sales' },
  grossProfit: { label: 'Gross profit', role: 'profit', said: 'gross profit' },
  research: { label: 'Research', role: 'cost', said: 'research' },
  selling: { label: 'Selling', role: 'cost', said: 'selling and administration' },
  operatingIncome: { label: 'Operating income', role: 'profit', said: 'operating income' },
  incomeTax: { label: 'Income tax', role: 'cost', said: 'income tax' },
  netIncome: { label: 'Net income', role: 'profit', said: 'kept by Apple' },
}

export const YEARS = APPLE_YEARS
export const LAST_YEAR = YEARS.length - 1

export const shareOfSales = (year: FiledYear, part: Part): number => year[part] / year.sales

/** The filed amounts as shares of sales, in the order of PARTS. */
export const sharesOf = (year: FiledYear): number[] => PARTS.map((part) => shareOfSales(year, part))

/** Each part's reach over the twenty years, and the middle half of them: its usual range. */
export const REACH = Object.fromEntries(PARTS.map((part) => {
  const sorted = YEARS.map((year) => shareOfSales(year, part)).sort((a, b) => a - b)
  const at = (q: number) => {
    const place = (sorted.length - 1) * q, low = Math.floor(place)
    return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (place - low)
  }
  const low = sorted[0], high = sorted[sorted.length - 1], room = (high - low) * 0.04 || 1
  const place = (value: number) => (value - low + room) / (high - low + 2 * room)
  return [part, { place, usual: [place(at(0.25)), place(at(0.75))] as const }]
})) as Record<Part, { place: (value: number) => number; usual: readonly [number, number] }>

/** Said only when a year holds the end of the twenty: the lowest or the highest share. */
export function extremeOf(year: FiledYear, part: Part): string | undefined {
  const shares = YEARS.map((item) => shareOfSales(item, part)), own = shareOfSales(year, part)
  return own === Math.min(...shares) ? 'lowest in 20 years' : own === Math.max(...shares) ? 'highest in 20 years' : undefined
}

/** USD millions as the site writes them: $478.8B. */
export function money(millions: number): string {
  const sign = millions < 0 ? '−' : ''
  const size = Math.abs(millions)
  return size >= 1000 ? `${sign}$${(size / 1000).toFixed(1)}B` : `${sign}$${Math.round(size)}M`
}

/** The words after a part's amount: the same sentence whichever part is read. */
export function saidOf(year: FiledYear, part: Part): string {
  const fiscal = `fiscal ${year.fiscalYear}`
  if (part === 'sales') return `${PART.sales.said}, ${fiscal}`
  if (part === 'netIncome') return `${PART.netIncome.said} from ${money(year.sales)} of sales, ${fiscal}`
  return `${PART[part].said}, out of ${money(year.sales)} sold by Apple, ${fiscal}`
}

/* ---------------- The flow ---------------- */

export type FlowBox = { width: number; height: number; tall: boolean }
type Span = { part: Part; level: number; from: number; size: number }
export type FlowNode = { part: Part; x: number; y: number; width: number; height: number }
export type FlowBand = { from: Part; to: Part; d: string }

export const NODE = 12

/** One band between two levels; `tall` runs down the page instead of across it. */
function band(tall: boolean, a: number, a0: number, a1: number, b: number, b0: number, b1: number): string {
  const middle = (a + b) / 2
  const p = (along: number, across: number) => (tall ? `${across.toFixed(2)},${along.toFixed(2)}` : `${along.toFixed(2)},${across.toFixed(2)}`)
  return `M${p(a, a0)}C${p(middle, a0)} ${p(middle, b0)} ${p(b, b0)}L${p(b, b1)}C${p(middle, b1)} ${p(middle, a1)} ${p(a, a1)}Z`
}

/**
 * Sales split into what it paid for and what was left, one step at a time. Every size is its
 * share of sales on one scale; what was left runs along one edge, and costs leave from the other.
 */
export function flowOf(shares: readonly number[], box: FlowBox, levels: readonly number[], room: { cross: number; research: number; selling: number; step: number; tax: number }): { nodes: FlowNode[]; bands: FlowBand[] } {
  const s = Object.fromEntries(PARTS.map((part, index) => [part, Math.max(0, shares[index] ?? 0)])) as Record<Part, number>
  const across = box.tall ? box.width : box.height
  const scale = across - room.cross
  const size = (part: Part) => s[part] * scale
  const kept = (part: Part, level: number): Span => ({ part, level, size: size(part), from: across - size(part) })
  const spans: Record<Part, Span> = {
    sales: { part: 'sales', level: 0, size: size('sales'), from: across - size('sales') },
    costOfSales: { part: 'costOfSales', level: 1, size: size('costOfSales'), from: 0 },
    grossProfit: kept('grossProfit', 1),
    research: { part: 'research', level: 2, size: size('research'), from: room.research },
    selling: { part: 'selling', level: 2, size: size('selling'), from: room.research + Math.max(room.step, size('research') + room.selling) },
    operatingIncome: kept('operatingIncome', 2),
    incomeTax: { part: 'incomeTax', level: 3, size: size('incomeTax'), from: room.tax },
    netIncome: kept('netIncome', 3),
  }
  const split = (from: Part, to: readonly Part[]): FlowBand[] => {
    const source = spans[from]
    // Other income joins after operating income, so the two ends may be a hair wider than their source.
    const fit = Math.min(1, source.size / (to.reduce((sum, part) => sum + spans[part].size, 0) || 1))
    let at = source.from
    return to.map((part, index) => {
      const target = spans[part], width = target.size * fit
      const start = index === to.length - 1 ? source.from + source.size - width : at
      at += width
      return { from, to: part, d: band(box.tall, levels[source.level] + NODE, start, start + width, levels[target.level], target.from, target.from + target.size) }
    })
  }
  return {
    nodes: PARTS.map((part) => {
      const span = spans[part], along = levels[span.level]
      return box.tall
        ? { part, x: span.from, y: along, width: span.size, height: NODE }
        : { part, x: along, y: span.from, width: NODE, height: span.size }
    }),
    bands: [...split('sales', ['costOfSales', 'grossProfit']), ...split('grossProfit', ['research', 'selling', 'operatingIncome']), ...split('operatingIncome', ['incomeTax', 'netIncome'])],
  }
}
