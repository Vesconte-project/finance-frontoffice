import { APPLE_OWNERS, APPLE_YEARS } from '../apple-accounts'

/**
 * Apple's last fiscal year as a flow, in USD millions, and the geometry of its two drawings.
 * Every bar and band is drawn from the filed figure; names carry it rounded to a billion, which
 * adds up at every step.
 */

export const YEAR = APPLE_YEARS[APPLE_YEARS.length - 1]
export const YEAR_BEFORE = APPLE_YEARS[APPLE_YEARS.length - 2]
export const OWNERS = APPLE_OWNERS[APPLE_OWNERS.length - 1]
export const OWNERS_BEFORE = APPLE_OWNERS[APPLE_OWNERS.length - 2]

/** Dividends declared per share, US dollars, both years as the 2026 annual report files them (CommonStockDividendsPerShareDeclared). */
export const PER_SHARE = { now: 1.06, before: 1.02 }

export const usd = (millions: number) => `$${Math.round(millions / 1000)}B`

export type Tone = 'sales' | 'cost' | 'profit'
/** `along` is where the bar stands from sales to what was kept; `from` and `to` are its two ends across. */
export type Bar = { key: string; label: string; value: number; tone: Tone; along: number; from: number; to: number }
export type Band = { key: string; tone: Tone; start: number; end: number; a: readonly [number, number]; b: readonly [number, number] }

const PARTS = {
  sales: { label: 'Sales', value: YEAR.sales, tone: 'sales' },
  cost: { label: 'Cost of sales', value: YEAR.costOfSales, tone: 'cost' },
  gross: { label: 'Gross profit', value: YEAR.grossProfit, tone: 'profit' },
  research: { label: 'Research', value: YEAR.research, tone: 'cost' },
  selling: { label: 'Selling and admin', value: YEAR.selling, tone: 'cost' },
  running: { label: 'Running costs', value: YEAR.research + YEAR.selling, tone: 'cost' },
  operating: { label: 'Operating profit', value: YEAR.operatingIncome, tone: 'profit' },
  tax: { label: 'Income tax', value: YEAR.incomeTax, tone: 'cost' },
  net: { label: 'Net profit', value: YEAR.netIncome, tone: 'profit' },
  buybacks: { label: 'Buybacks', value: OWNERS.buybacks, tone: 'profit' },
  dividends: { label: 'Dividends', value: OWNERS.dividends, tone: 'profit' },
  kept: { label: 'Kept', value: YEAR.netIncome - OWNERS.buybacks - OWNERS.dividends, tone: 'profit' },
} as const satisfies Record<string, { label: string; value: number; tone: Tone }>
type Key = keyof typeof PARTS

/** A stage divides one bar of the stage before it, in this order; each part starts at its own place across. */
type Stage = { of?: Key; along: number; parts: readonly (readonly [Key, number])[] }

function draw(stages: readonly Stage[], perMillion: number, thick: number) {
  const bars: Bar[] = [], bands: Band[] = []
  for (const { of, along, parts } of stages) {
    const parent = bars.find(({ key }) => key === of)
    let left = parent?.from ?? 0
    parts.forEach(([key, from], index) => {
      const { label, value, tone } = PARTS[key], to = from + value * perMillion
      bars.push({ key, label, value, tone, along, from, to })
      if (!parent) return
      // The last part takes what is left of the bar it comes from, so the $1B of other income, under a pixel, opens no gap.
      const right = index === parts.length - 1 ? parent.to : left + value * perMillion
      bands.push({ key, tone, start: parent.along + thick, end: along, a: [left, right], b: [from, to] })
      left = right
    })
  }
  return { bars, bands }
}

/** Read from left to right. Costs rise and end; what is left goes on. */
export const WIDE = { width: 1000, height: 476, bar: 12 }
export const WIDE_FLOW = draw([
  { along: 0, parts: [['sales', 14]] },
  { of: 'sales', along: 232, parts: [['cost', 0], ['gross', 256]] },
  { of: 'gross', along: 470, parts: [['research', 36], ['selling', 112], ['operating', 212]] },
  { of: 'operating', along: 700, parts: [['tax', 134], ['net', 208]] },
  { of: 'net', along: 900, parts: [['buybacks', 150], ['dividends', 274], ['kept', 340]] },
], 0.92 / 1000, WIDE.bar)

/** Phone: read downwards. What is left goes straight down the left side; costs leave to the right. */
export const TALL = { width: 350, height: 528, bar: 8 }
export const TALL_FLOW = draw([
  { along: 40, parts: [['sales', 0]] },
  { of: 'sales', along: 150, parts: [['gross', 0], ['cost', 183]] },
  { of: 'gross', along: 260, parts: [['operating', 0], ['running', 236]] },
  { of: 'operating', along: 370, parts: [['net', 0], ['tax', 236]] },
  { of: 'net', along: 480, parts: [['buybacks', 0], ['dividends', 118], ['kept', 236]] },
], 0.68 / 1000, TALL.bar)
