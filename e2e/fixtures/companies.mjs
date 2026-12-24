/**
 * About 640 invented companies with their figures, as finance-backend's
 * `GET /v1/screener/figures` answers them: the density the companies page is drawn for.
 * Seeded, so every run sees the same clouds. No name, code or number is a real company's.
 */
import { createHash } from 'node:crypto'

const SIZE = 642
export const COMPANIES_DAY = '2026-12-18'
const FIRST = 'Abernale Aldermoss Arkwend Balterby Belhurst Brackenfell Brindlow Calverstock Carrowmere Cobblegate Corvanda Dunmarrow Eastvane Eldermoor Fallowick Fennimoor Galbrook Glaswater Harrowdene Hexlow Inverlock Jarrowby Kestrelholm Kingsmarrow Larkvane Lindqvale Marrowstone Meridew Netherquay Northquill Oakhurstle Orrinford Pellworth Quillhaven Ravensedge Rowanmere Silverbeck Stonemarch Tamarwick Umberfield Vantrey Wexmoor Yarrowgate'.split(' ')
const KINDS = [
  ['Foods', 'Consumer staples'], ['Rail', 'Industrials'], ['Glass', 'Materials'], ['Energy', 'Energy'],
  ['Water', 'Utilities'], ['Health', 'Health care'], ['Shipping', 'Industrials'], ['Steel', 'Materials'],
  ['Paper', 'Materials'], ['Insurance', 'Financials'], ['Software', 'Technology'], ['Tools', 'Industrials'],
  ['Orchards', 'Consumer staples'], ['Air', 'Industrials'], ['Devices', 'Technology'], ['Homes', 'Consumer discretionary'],
]
/** Registered names are often longer than a column. */
const LONG = {
  'Glaswater Insurance': 'and Reinsurance Holdings', 'Harrowdene Devices': 'International Corporation',
  'Larkvane Software': 'and Services Incorporated', 'Orrinford Homes': 'and Communities Corporation',
}
const NEW_YORK = ['NYSE', 'XNYS']
const NASDAQ = ['NASDAQ', 'XNAS']
const EXCHANGES = [NEW_YORK, NASDAQ, NEW_YORK, NASDAQ, ['ELI', 'XLIS'], ['CPH', 'XCSE'], ['LSE', 'XLON'], ['HKG', 'XHKG']]
/** Codes that real listings have: the invented companies pass over them. */
const REAL_CODES = 'QARP QBTS QCRH QGRO QLVA QSEA QTAP QUBT'.split(' ')
/** Places where some companies report every six months. */
const HALF_YEARLY = new Set(['XLIS', 'XLON', 'XHKG'])

/** `first`: the figures the page starts with, before the three that need more of the payments data. */
const FIGURES = [
  { key: 'dividendYield', unit: 'fraction', period: 'last-12-months', zeros: true, priced: true, end: COMPANIES_DAY, source: 'yahoo' },
  { key: 'earningsGrowth', first: true, unit: 'fraction', period: 'last-fiscal-year', end: '2025-12-31', source: 'filings' },
  { key: 'marketCap', first: true, unit: 'usd', period: 'latest', logarithmic: true, priced: true, end: null, source: 'yahoo' },
  { key: 'netMargin', first: true, unit: 'fraction', period: 'last-four-quarters', end: '2026-09-30', source: 'filings' },
  { key: 'payoutRatio', unit: 'fraction', period: 'last-12-months', zeros: true, end: COMPANIES_DAY, source: 'yahoo' },
  { key: 'priceToEarnings', unit: 'multiple', period: 'last-12-months', logarithmic: true, priced: true, end: null, source: 'yahoo' },
  { key: 'priceToSales', first: true, unit: 'multiple', period: 'last-four-quarters', logarithmic: true, priced: true, end: '2026-09-30', source: 'both' },
  { key: 'revenueGrowth', first: true, unit: 'fraction', period: 'last-fiscal-year', end: '2025-12-31', source: 'filings' },
]
const MISSING = {
  earningsGrowth: 'earlier-loss', netMargin: 'half-yearly', payoutRatio: 'loss',
  priceToEarnings: 'loss', priceToSales: 'out-of-date', revenueGrowth: 'no-sales',
}

/** The raw figures of every company: percentages as written, market cap in thousands of millions. */
function invented() {
  let first = 20261218
  const random = () => {
    first = (first * 1664525 + 1013904223) >>> 0
    return first / 4294967296
  }
  let second = 77123
  const other = () => (second = (second * 48271) % 2147483647) / 2147483647
  const normal = () => Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(6.28318 * random())
  const spread = (width, middle) => Math.exp(normal() * width + middle)

  const companies = []
  const used = new Set(REAL_CODES)
  FIRST.forEach((name, turn) => KINDS.forEach(([kind, sector]) => {
    if (companies.length >= SIZE || (random() < 0.045 && companies.length + (FIRST.length - turn) * KINDS.length > SIZE + 18)) return
    let symbol = `Q${name[0]}${name[Math.floor(random() * 3) + 2].toUpperCase()}${kind[0]}`
    for (let next = 0; used.has(symbol); next += 1) symbol = `Q${name[0]}${String.fromCharCode(65 + (next % 26))}${kind[(next + 1) % kind.length].toUpperCase()}`
    used.add(symbol)

    const loss = random() < 0.27
    const netMargin = loss ? -Math.abs(normal() * 11) - 0.4 : spread(0.75, 2.1)
    const marketCap = spread(1.35, 2.5)
    const dividendYield = loss ? (random() < 0.85 ? 0 : random() * 4) : random() < 0.38 ? 0 : spread(0.55, 0.65)
    const figures = {
      dividendYield, marketCap, netMargin,
      priceToEarnings: loss ? null : spread(0.5, 2.95),
      priceToSales: random() < 0.03 ? null : spread(0.8, 0.9),
      revenueGrowth: random() < 0.02 ? null : normal() * 9 + 5.5,
    }
    figures.earningsGrowth = loss ? (other() < 0.45 ? null : -104 - other() * 70) : random() < 0.1 ? null : normal() * 26 + 7
    figures.payoutRatio = loss ? null : dividendYield === 0 ? 0 : spread(0.5, 3.6)
    const [exchange, exchangeMic] = EXCHANGES[Math.floor(random() * EXCHANGES.length)]
    const halfYearly = HALF_YEARLY.has(exchangeMic) && other() < 0.14
    if (halfYearly) figures.netMargin = figures.priceToSales = null
    const short = `${name} ${kind}`
    companies.push({ symbol, name: LONG[short] ? `${short} ${LONG[short]}` : short, sector, exchange, exchangeMic, halfYearly, figures, price: spread(0.8, 3.8) })
  }))
  return companies.sort((a, b) => (a.name < b.name ? -1 : 1))
}

const COMPANIES = invented()
const SCALE_OF = { fraction: 0.01, usd: 1e9, multiple: 1 }

/** The ends of a scale, by the contract's rule: the tightest round numbers with at most 3 in 100 beyond each. */
function ends(values, { unit, logarithmic, zeros }) {
  const [from, to] = { fraction: [-5, 4], multiple: [-3, 6], usd: [6, 15] }[unit]
  const up = []
  for (let power = from; power <= to; power += 1) for (const digit of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8]) up.push(Number(`${digit}e${power}`))
  const line = logarithmic ? up : [...up.map((end) => -end).reverse(), 0, ...up]
  const most = Math.floor((3 * values.length) / 100)
  const deciding = zeros ? values.filter((value) => value !== 0) : values
  const high = line.find((end) => deciding.filter((value) => value > end).length <= most)
  const low = zeros ? 0 : line.findLast((end) => deciding.filter((value) => value < end).length <= most)
  return { low, high }
}

function valueOf(company, { key, unit, priced, end, source }) {
  const raw = company.figures[key]
  if (raw === null) {
    const reason = key === 'priceToSales' && company.halfYearly ? 'half-yearly' : MISSING[key]
    return { value: null, asOf: null, periodEnd: reason === 'out-of-date' ? '2025-12-31' : null, source: null, reason }
  }
  return { value: Number((raw * SCALE_OF[unit]).toPrecision(6)), asOf: priced ? COMPANIES_DAY : null, periodEnd: end, source, reason: null }
}

/** `figures`: how many are offered, 5 (ready first), 6 (with P/E) or all 8. */
export function companyFiguresFixture({ figures: offered = 8 } = {}) {
  const shapes = FIGURES.filter((shape) => offered === 8 || shape.first || (offered > 5 && shape.key === 'priceToEarnings'))
  const companies = COMPANIES.map((company, index) => ({
    entityId: `qa:${company.symbol.toLowerCase()}`,
    symbol: company.symbol,
    // Some have a second listing, which the site search also knows.
    otherSymbols: index % 40 === 7 ? [`${company.symbol}.CO`] : [],
    name: company.name,
    sector: company.sector,
    exchange: company.exchange,
    exchangeMic: company.exchangeMic,
    currency: 'USD',
    values: Object.fromEntries(shapes.map((shape) => [shape.key, valueOf(company, shape)])),
  }))
  const figures = shapes.map((shape) => {
    const values = companies.map((company) => company.values[shape.key].value).filter((value) => value !== null)
    return {
      key: shape.key,
      unit: shape.unit,
      period: shape.period,
      sources: shape.source === 'both' ? ['filings', 'yahoo'] : [shape.source],
      count: values.length,
      missing: companies.length - values.length,
      ...ends(values, shape),
    }
  })
  const answer = { asOf: COMPANIES_DAY, figures, companies }
  return { version: createHash('sha256').update(JSON.stringify(answer)).digest('hex').slice(0, 16), ...answer }
}

/** The companies as the site search lists them. */
export const companyTickersFixture = () =>
  COMPANIES.map(({ symbol, name, exchange }) => ({ id: symbol, kind: 'company', name, exchange, hasSignals: false }))

/** By the code of either listing. */
const companyOf = (symbol) => COMPANIES.find((company) => company.symbol === symbol.replace(/\.CO$/, ''))
export const isFixtureCompany = (symbol) => companyOf(symbol) !== undefined

const YEAR = 365

/** Daily closes that end at the company's price: a year for the line of its open card, more for its own page. */
export function companyHistoryFixture(symbol, days = YEAR) {
  const { price } = companyOf(symbol)
  let seed = [...symbol].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 2147483647
  const closes = [price]
  for (let day = 1; day <= days; day += 1) {
    seed = (seed * 48271) % 2147483647
    closes.unshift(closes[0] * (1 + (seed / 2147483647 - 0.52) * 0.03))
  }
  const last = Date.parse(`${COMPANIES_DAY}T00:00:00Z`)
  return closes
    .map((close, index) => ({ price_basis: 'adjusted', date: new Date(last - (closes.length - 1 - index) * 86_400_000).toISOString().slice(0, 10), close: Number(close.toFixed(2)) }))
    .filter(({ date }) => ![0, 6].includes(new Date(date).getUTCDay()))
}

/** The bars of the chart on its own page, three years of them unless the page asks for fewer. */
export const companyOhlcFixture = (symbol, days = 3 * YEAR) =>
  companyHistoryFixture(symbol, days).map((bar) => ({
    ...bar, open: bar.close, high: Number((bar.close * 1.01).toFixed(2)), low: Number((bar.close * 0.99).toFixed(2)), volume: 1_000_000,
  }))

/** The company's summary, in the shape of `base` (a synthetic ticker's). */
export function companySummaryFixture(symbol, base) {
  const { name, price } = companyOf(symbol)
  const summary = JSON.parse(JSON.stringify(base).replaceAll(JSON.stringify(base.ticker), JSON.stringify(symbol)))
  return { ...summary, quote: { ...summary.quote, name, price: Number(price.toFixed(2)) } }
}
