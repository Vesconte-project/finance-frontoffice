/** Apple's year 2026 as its own page has it (/stocks/AAPL/financials): in parts of its sales, with the site's words for each. */
export const PARTS = {
  sales: { name: 'Sales', share: 100, short: '$479B', amount: '$478.83B', what: 'What customers paid for the company’s products and services in the year.' },
  costOfSales: { name: 'Cost of sales', share: 51.2, short: '$245B', amount: '$245.23B', what: 'The reported direct cost of the goods and services sold.' },
  grossProfit: { name: 'Gross profit', share: 48.8, short: '$234B', amount: '$233.6B', what: 'What was left of sales after the direct cost of what was sold.' },
  operatingCosts: { name: 'Operating costs', share: 15.8, short: '$75.5B', amount: '$75.54B', what: 'The total operating expenses reported for the year.' },
  operatingIncome: { name: 'Operating income', share: 33, short: '$158B', amount: '$158.06B', what: 'What the business earned from its operations, after running costs.' },
  taxes: { name: 'Income tax', share: 5.7, short: '$27.1B', amount: '$27.06B', what: 'The income tax expense reported for the year.' },
  netIncome: { name: 'Net income', share: 27.6, short: '$132B', amount: '$132.18B', what: 'What was left after every cost, interest and tax.' },
} as const

export type Part = keyof typeof PARTS
export type Role = 'sales' | 'cost' | 'profit'

export const roleOf = (part: Part): Role => part === 'sales' ? 'sales' : part === 'costOfSales' || part === 'operatingCosts' || part === 'taxes' ? 'cost' : 'profit'

/** Where the four columns stand in the drawing, how high the whole year is in it, and how far down each cost begins. */
export type Shape = { width: number; height: number; whole: number; columns: [number, number, number, number]; bar: number; costs: [number, number, number] }
export const WIDE: Shape = { width: 518, height: 300, whole: 216, columns: [0, 142, 278, 414], bar: 11, costs: [24, 24, 24] }
export const NARROW: Shape = { width: 330, height: 252, whole: 176, columns: [0, 86, 172, 248], bar: 9, costs: [56, 46, 8] }

/** The bars and the bands between them: every cost turns up and away, what is left goes on along the foot. */
export function draw({ height, whole, columns, bar, costs }: Shape) {
  const high = (part: Part) => whole * PARTS[part].share / 100
  const nodes: { part: Part; x: number; y: number; high: number }[] = [
    { part: 'sales', x: columns[0], y: height - whole, high: whole },
    { part: 'costOfSales', x: columns[1], y: costs[0], high: high('costOfSales') },
    { part: 'grossProfit', x: columns[1], y: height - high('grossProfit'), high: high('grossProfit') },
    { part: 'operatingCosts', x: columns[2], y: costs[1], high: high('operatingCosts') },
    { part: 'operatingIncome', x: columns[2], y: height - high('operatingIncome'), high: high('operatingIncome') },
    { part: 'taxes', x: columns[3], y: costs[2], high: high('taxes') },
    { part: 'netIncome', x: columns[3], y: height - high('netIncome'), high: high('netIncome') },
  ]
  const at = (part: Part) => nodes.find((node) => node.part === part)!
  const band = (from: Part, to: Part, top: number) => {
    const a = at(from), b = at(to), x = a.x + bar, middle = (x + b.x) / 2
    const curve = (y0: number, x1: number, y1: number) => `C${middle} ${y0.toFixed(1)} ${middle} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}`
    return { part: to, d: `M${x} ${top.toFixed(1)}${curve(top, b.x, b.y)}V${(b.y + b.high).toFixed(1)}${curve(b.y + b.high, x, top + b.high)}Z` }
  }
  const bands = ([['sales', 'costOfSales', 'grossProfit'], ['grossProfit', 'operatingCosts', 'operatingIncome'], ['operatingIncome', 'taxes', 'netIncome']] as const).flatMap(([from, cost, left]) => {
    const { y, high: all } = at(from)
    return [band(from, cost, y), band(from, left, y + all - at(left).high)]
  })
  return { nodes, bands }
}
