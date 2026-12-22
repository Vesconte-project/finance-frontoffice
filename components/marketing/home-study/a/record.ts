import { withCurrency } from '@/lib/currency'
import { APPLE_YEARS, type FiledYear } from '../apple-accounts'

/** The lines of the income statement the record can draw, one at a time over twenty years or together in one. */
export type LineId = 'sales' | 'costOfSales' | 'grossProfit' | 'research' | 'selling' | 'operatingIncome' | 'incomeTax' | 'netIncome'
export type Role = 'sales' | 'cost' | 'profit'

export const AMOUNT = 'Amount'
export const SHARE = '% of sales'
export type Unit = typeof AMOUNT | typeof SHARE

export type Line = {
  id: LineId
  /** The name our Financials tab uses. */
  label: string
  /** The same, where a phone's drawing has less room. */
  short?: string
  /** Its share of sales, as a reading. */
  reading: string
  /** Finishes "$45.8B …". */
  phrase: string
  /** Finishes "9.6% of sales went …" and "27.6% of sales kept …". */
  share: string
  role: Role
}

export const LINES: readonly Line[] = [
  { id: 'sales', label: 'Sales', reading: 'Sales', phrase: 'in sales', share: 'as sales', role: 'sales' },
  { id: 'costOfSales', label: 'Cost of sales', short: 'Cost', reading: 'Cost of sales', phrase: 'cost of sales', share: 'to cost of sales', role: 'cost' },
  { id: 'grossProfit', label: 'Gross profit', reading: 'Gross margin', phrase: 'gross profit', share: 'as gross profit', role: 'profit' },
  { id: 'research', label: 'Research', reading: 'Research', phrase: 'on research', share: 'to research', role: 'cost' },
  { id: 'selling', label: 'Selling and admin', short: 'Selling', reading: 'Selling', phrase: 'on selling and admin', share: 'to selling and admin', role: 'cost' },
  { id: 'operatingIncome', label: 'Operating income', short: 'Operating', reading: 'Operating margin', phrase: 'operating income', share: 'as operating income', role: 'profit' },
  { id: 'incomeTax', label: 'Income tax', reading: 'Income tax', phrase: 'in income tax', share: 'to income tax', role: 'cost' },
  { id: 'netIncome', label: 'Net income', reading: 'Net margin', phrase: 'net income', share: 'as net income', role: 'profit' },
]

export const lineOf = (id: LineId): Line => LINES.find((line) => line.id === id)!

export const YEARS: readonly FiledYear[] = APPLE_YEARS
export const LAST = YEARS.length - 1

/** Filed amounts are in USD millions: $478.8B, $782M. Rounded as whole millions, so $34,550M is $34.6B. */
export function money(millions: number): string {
  const size = Math.abs(millions)
  return withCurrency(size >= 1000 ? `${(Math.round(size / 100) / 10).toFixed(1)}B` : `${Math.round(size)}M`, 'USD')
}

export const percent = (fraction: number): string => (fraction === 1 ? '100%' : `${(fraction * 100).toFixed(1)}%`)

/** A line's share of the same year's sales. */
export const shareOf = (year: FiledYear, id: LineId): number => year[id] / year.sales

export type Place = { id: LineId; low: number; high: number; usual: readonly [low: number, high: number] }

/** The readings, in the order the money leaves: where each year stands among the twenty. */
export const READINGS: readonly Place[] = (['grossProfit', 'research', 'selling', 'operatingIncome', 'incomeTax', 'netIncome'] as const).map((id) => {
  const shares = YEARS.map((year) => shareOf(year, id)).sort((a, b) => a - b)
  // The usual range is the middle ten of the twenty years.
  return { id, low: shares[0], high: shares[LAST], usual: [shares[5], shares[14]] }
})

/* ---- The drawing of one year ---- */

export type Shape = {
  /** As high as it is drawn, so heights are in CSS px; the width stretches with the frame. */
  box: { width: number; height: number }
  /** Where each line's bar stands, and how wide a bar is. */
  x: Record<LineId, number>
  bar: number
  /** Room between what is spent and what is kept. */
  gap: number
  /** Where selling starts, when it hangs under research. */
  second: number
  /** The lowest a cost is named beside its bar: under that, the next bands rise past it. */
  named: number
  /**
   * Where names go, so that none ever lies on another line's band. Beside: what is spent is named to
   * the right of its bar, what is kept in its own band, or on it while the band is thin. Rows: what is spent over the drawing, what is
   * kept under it, each at its bar.
   */
  names: 'beside' | 'rows'
}

const BESIDE = { sales: 80, costOfSales: 288, grossProfit: 288, research: 514, selling: 514, operatingIncome: 514, incomeTax: 808, netIncome: 808 } as const

export const SHAPES = {
  wide: { box: { width: 1000, height: 400 }, x: BESIDE, bar: 12, gap: 50, second: 50, named: 66, names: 'beside' },
  /** A laptop's screen, where the whole record still has to fit. */
  low: { box: { width: 1000, height: 300 }, x: BESIDE, bar: 12, gap: 40, second: 44, named: 46, names: 'beside' },
  /** A phone: selling has a column of its own, so every name finds room at its bar. */
  compact: { box: { width: 350, height: 270 }, x: { sales: 0, costOfSales: 70, grossProfit: 70, research: 140, selling: 204, operatingIncome: 204, incomeTax: 341, netIncome: 341 }, bar: 9, gap: 40, second: 0, named: 0, names: 'rows' },
} as const satisfies Record<string, Shape>

/** A name and its figure, in px. */
const NAME = 39

/** How tall every line stands when the largest year of sales, or each year's own, fills the drawing. */
export function heightsOf(year: FiledYear, unit: Unit): number[] {
  const whole = unit === SHARE ? year.sales : YEARS[LAST].sales
  return LINES.map((line) => year[line.id] / whole)
}

export type FlowNode = {
  id: LineId
  role: Role
  x: number
  y: number
  height: number
  /** Where its name is, and how high. In: on its own band, at the bar. On: standing on that band and its bar. */
  name: { side: 'left' | 'right' | 'in' | 'on' | 'over' | 'under'; at: number }
}
export type FlowBand = { to: LineId; role: Role; d: string }

function bandPath(x1: number, top1: number, bottom1: number, x2: number, top2: number, bottom2: number): string {
  const mid = (x1 + x2) / 2
  return `M${x1},${top1}C${mid},${top1} ${mid},${top2} ${x2},${top2}L${x2},${bottom2}C${mid},${bottom2} ${mid},${bottom1} ${x1},${bottom1}Z`
}

function nameOf(id: LineId, role: Role, y: number, height: number, { box, named, names }: Shape): FlowNode['name'] {
  if (names === 'rows') return { side: role === 'cost' ? 'over' : 'under', at: 0 }
  const middle = y + height / 2
  if (role === 'cost') return { side: 'right', at: Math.min(Math.max(middle, y + NAME / 2 - 3), y + named) }
  // Sales is read at the level its bar reaches. Net income has a line more: what closes its sum.
  if (role === 'sales') return { side: 'left', at: Math.min(y, box.height - NAME) + NAME / 2 }
  if (id === 'netIncome') return { side: 'right', at: Math.min(middle, box.height - 25) }
  return height >= NAME + 4 ? { side: 'in', at: middle } : { side: 'on', at: y - 4 - NAME / 2 }
}

/**
 * The flow of our Financials tab at one scale for every year: what is spent hangs from the
 * top, what is kept runs along the bottom, so a year only changes how thick each band is.
 */
export function flowOf(heights: readonly number[], shape: Shape): { nodes: FlowNode[]; bands: FlowBand[] } {
  const { box, x, bar, gap, second } = shape
  const whole = box.height - gap
  const h = Object.fromEntries(LINES.map((line, index) => [line.id, heights[index] * whole])) as Record<LineId, number>
  const nodes = LINES.map(({ id, role }): FlowNode => {
    const y = role !== 'cost' ? box.height - h[id] : id === 'selling' ? second : 0
    return { id, role, x: x[id], y, height: h[id], name: nameOf(id, role, y, h[id], shape) }
  })

  const from = (id: LineId) => x[id] + bar
  const bottom = box.height
  // Other income is not a band: when it adds to what is left, both bands share the bar they leave.
  const leaving = Math.min(1, h.operatingIncome / Math.max(1e-6, h.incomeTax + h.netIncome))
  const salesTop = bottom - h.sales, grossTop = bottom - h.grossProfit, operatingTop = bottom - h.operatingIncome
  const band = (to: LineId, role: Role, source: LineId, y1: number, y2: number, y3: number, y4: number): FlowBand =>
    ({ to, role, d: bandPath(from(source), y1, y2, x[to], y3, y4) })
  return {
    nodes,
    bands: [
      band('grossProfit', 'profit', 'sales', grossTop, bottom, grossTop, bottom),
      band('operatingIncome', 'profit', 'grossProfit', operatingTop, bottom, operatingTop, bottom),
      band('netIncome', 'profit', 'operatingIncome', bottom - h.netIncome * leaving, bottom, bottom - h.netIncome, bottom),
      band('costOfSales', 'cost', 'sales', salesTop, salesTop + h.costOfSales, 0, h.costOfSales),
      band('research', 'cost', 'grossProfit', grossTop, grossTop + h.research, 0, h.research),
      band('selling', 'cost', 'grossProfit', grossTop + h.research, grossTop + h.research + h.selling, second, second + h.selling),
      band('incomeTax', 'cost', 'operatingIncome', operatingTop, operatingTop + h.incomeTax * leaving, 0, h.incomeTax),
    ],
  }
}

/** Each year's bar on the rail, as a part of the tallest: the line, and for sales what was kept of it. */
export function railOf(line: LineId, unit: Unit): number[] {
  const value = (year: FiledYear, id: LineId) => (unit === SHARE ? shareOf(year, id) : year[id])
  const tallest = Math.max(...YEARS.map((year) => value(year, line)))
  return YEARS.flatMap((year) => [value(year, line) / tallest, line === 'sales' ? year.netIncome / tallest : 0])
}
