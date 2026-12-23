import { APPLE_OWNERS, APPLE_YEARS } from '../apple-accounts'

/** Apple's latest filed year. Every figure in the drawing is read from here. */
export const YEAR = APPLE_YEARS[APPLE_YEARS.length - 1]!
const OWNERS = APPLE_OWNERS[APPLE_OWNERS.length - 1]!

export type FlowTone = 'sales' | 'cost' | 'profit'
/** `end` is a line of the list on the right, `over` lies on the band, `above` and `below` stand clear of a bar on the left. */
export type FlowNode = { id: string; name: string; value: number; tone: FlowTone; x: number; top: number; height: number; label: 'end' | 'over' | 'above' | 'below'; labelY: number }
export type FlowDrawing = { width: number; height: number; bar: number; nodes: FlowNode[]; bands: { key: string; tone: FlowTone; path: string }[] }

type Placed = Omit<FlowNode, 'height' | 'labelY'> & { labelY?: number }
type Link = [from: string, to: string, value: number, tone: FlowTone]

/** Dollars in billions, whole. In fiscal 2026 the rounded parts add up to the rounded totals. */
export const billions = (millions: number) => `$${Math.round(millions / 1000)}B`

const KEPT = YEAR.netIncome - OWNERS.dividends - OWNERS.buybacks
/** What sales alone leave once every cost and the tax is paid; other income makes up the rest of net profit. */
const FROM_SALES = YEAR.netIncome - YEAR.otherIncome

const round = (value: number) => Number(value.toFixed(2))

function draw({ width, height, bar, scale, placed, links }: { width: number; height: number; bar: number; scale: number; placed: Placed[]; links: Link[] }): FlowDrawing {
  const nodes = placed.map((node): FlowNode => {
    const size = node.value * scale
    return { ...node, top: round(node.top), height: round(size), labelY: round(node.labelY ?? node.top + size / 2) }
  })
  const at = new Map(nodes.map((node) => [node.id, node]))
  const out = new Map(nodes.map((node) => [node.id, node.top]))
  const into = new Map(nodes.map((node) => [node.id, node.top]))
  const bands = links.map(([from, to, value, tone]) => {
    const size = value * scale
    const start = out.get(from)!
    const end = into.get(to)!
    out.set(from, start + size)
    into.set(to, end + size)
    const x0 = at.get(from)!.x + bar
    const x1 = at.get(to)!.x
    const middle = round((x0 + x1) / 2)
    const [a, b, c, d] = [start, end, end + size, start + size].map(round)
    return { key: `${from}-${to}`, tone, path: `M${x0} ${a}C${middle} ${a} ${middle} ${b} ${x1} ${b}V${c}C${middle} ${c} ${middle} ${d} ${x0} ${d}Z` }
  })
  return { width, height, bar, nodes, bands }
}

/** Where the money ends, top to bottom in the order it leaves, one under the other. */
function ends(x: number, scale: number, gap: number): Placed[] {
  const list: [string, string, number, FlowTone][] = [
    ['cost', 'Cost of sales', YEAR.costOfSales, 'cost'],
    ['research', 'Research', YEAR.research, 'cost'],
    ['selling', 'Selling and admin', YEAR.selling, 'cost'],
    ['tax', 'Income tax', YEAR.incomeTax, 'cost'],
    ['dividends', 'Dividends', OWNERS.dividends, 'profit'],
    ['buybacks', 'Share buybacks', OWNERS.buybacks, 'profit'],
    ['kept', 'Kept', KEPT, 'profit'],
  ]
  let top = 0
  return list.map(([id, name, value, tone]) => {
    const node: Placed = { id, name, value, tone, x, top, label: 'end' }
    top += value * scale + gap
    return node
  })
}

const topOf = (nodes: Placed[], id: string) => nodes.find((node) => node.id === id)!.top

function wide(): FlowDrawing {
  const scale = 455 / YEAR.sales
  const last = ends(512, scale, 17)
  const sales = 58
  const gross = sales + YEAR.costOfSales * scale + 20
  const operating = gross + (YEAR.research + YEAR.selling) * scale + 8
  const operatingEnd = operating + YEAR.operatingIncome * scale
  const net = operating + YEAR.incomeTax * scale + 6
  const names = topOf(last, 'buybacks') + (OWNERS.buybacks * scale) / 2
  return draw({
    width: 710,
    height: 588,
    bar: 12,
    scale,
    placed: [
      { id: 'sales', name: 'Sales', value: YEAR.sales, tone: 'sales', x: 0, top: sales, label: 'above' },
      { id: 'gross', name: 'Gross profit', value: YEAR.grossProfit, tone: 'profit', x: 120, top: gross, label: 'over', labelY: names },
      { id: 'operating', name: 'Operating profit', value: YEAR.operatingIncome, tone: 'profit', x: 242, top: operating, label: 'over', labelY: names },
      { id: 'other', name: 'Other income', value: YEAR.otherIncome, tone: 'sales', x: 242, top: operatingEnd + 12, label: 'below' },
      { id: 'net', name: 'Net profit', value: YEAR.netIncome, tone: 'profit', x: 382, top: net, label: 'over', labelY: names },
      ...last,
    ],
    links: [
      ['sales', 'cost', YEAR.costOfSales, 'cost'],
      ['sales', 'gross', YEAR.grossProfit, 'profit'],
      ['gross', 'research', YEAR.research, 'cost'],
      ['gross', 'selling', YEAR.selling, 'cost'],
      ['gross', 'operating', YEAR.operatingIncome, 'profit'],
      ['operating', 'tax', YEAR.incomeTax, 'cost'],
      ['operating', 'net', FROM_SALES, 'profit'],
      ['other', 'net', YEAR.otherIncome, 'sales'],
      ['net', 'dividends', OWNERS.dividends, 'profit'],
      ['net', 'buybacks', OWNERS.buybacks, 'profit'],
      ['net', 'kept', KEPT, 'profit'],
    ],
  })
}

/** For phones: the same money without the two profits in between. */
function narrow(): FlowDrawing {
  const scale = 350 / YEAR.sales
  const last = ends(154, scale, 14)
  const sales = 46
  const net = sales + (YEAR.sales - FROM_SALES) * scale + 20
  return draw({
    width: 318,
    height: 446,
    bar: 9,
    scale,
    placed: [
      { id: 'sales', name: 'Sales', value: YEAR.sales, tone: 'sales', x: 0, top: sales, label: 'above' },
      { id: 'other', name: 'Other income', value: YEAR.otherIncome, tone: 'sales', x: 0, top: sales + 350 + 10, label: 'below' },
      { id: 'net', name: 'Net profit', value: YEAR.netIncome, tone: 'profit', x: 78, top: net, label: 'over' },
      ...last,
    ],
    links: [
      ['sales', 'cost', YEAR.costOfSales, 'cost'],
      ['sales', 'research', YEAR.research, 'cost'],
      ['sales', 'selling', YEAR.selling, 'cost'],
      ['sales', 'tax', YEAR.incomeTax, 'cost'],
      ['sales', 'net', FROM_SALES, 'profit'],
      ['other', 'net', YEAR.otherIncome, 'sales'],
      ['net', 'dividends', OWNERS.dividends, 'profit'],
      ['net', 'buybacks', OWNERS.buybacks, 'profit'],
      ['net', 'kept', KEPT, 'profit'],
    ],
  })
}

export const WIDE_FLOW = wide()
export const NARROW_FLOW = narrow()

export const FLOW_DESCRIPTION = `Apple, fiscal ${YEAR.fiscalYear}. Of ${billions(YEAR.sales)} in sales, ${billions(YEAR.costOfSales)} was the cost of sales, ${billions(YEAR.research)} research, ${billions(YEAR.selling)} selling and administration and ${billions(YEAR.incomeTax)} income tax. With ${billions(YEAR.otherIncome)} of other income, net profit was ${billions(YEAR.netIncome)}: ${billions(OWNERS.dividends)} paid in dividends, ${billions(OWNERS.buybacks)} spent on buybacks and ${billions(KEPT)} kept.`
