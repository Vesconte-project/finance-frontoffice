import { fixtureCurrency, tickerFinancialStatementsFixture, tickerHistoryFixture, tickerSummaryFixture } from './ticker-page.mjs'
import map from '../../lib/page-map.json' with { type: 'json' }

/**
 * Synthetic AI tools and AI connections (`/v1/ai/*`), in the shapes finance-backend sends
 * (`app/ai_access`). Companies and figures are those of the ticker page fixtures; all invented.
 */
const SITE = 'https://vesconte.com'
const AS_OF = '2026-12-22'
const FILINGS = 'https://www.sec.gov/Archives/edgar/data/1/'
const REFERENCE = 'ai_0000000000000001'

const object = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false })
const ticker = { type: 'string', description: 'Stock symbol, for example AAPL.', pattern: '^[A-Za-z0-9][A-Za-z0-9.\\-^=_]{0,31}$' }

const values = { type: 'object', additionalProperties: { type: 'array', items: { type: ['number', 'string'] } } }
const numbers = (type, minimum, maximum) => ({ type: 'array', items: { type, minimum, maximum }, minItems: 1, maxItems: 8 })

export const AI_TOOLS = [
  { name: 'search_companies', title: 'Search companies', description: 'Finds companies and funds covered by Vesconte by name or stock symbol.',
    inputSchema: object({ query: { type: 'string', minLength: 2, maxLength: 64 } }, ['query']) },
  { name: 'company_brief', title: 'Company brief', description: 'Key figures of one company from its SEC filings, recent reports, and links to its Vesconte page.',
    inputSchema: object({ ticker }, ['ticker']) },
  { name: 'company_financials', title: 'Company financial statements', description: 'One financial statement of one company from its SEC filings, as columns of periods, newest first.',
    inputSchema: object({ ticker, statement: { type: 'string', enum: ['income_statement', 'balance_sheet', 'cash_flow'] },
      period: { type: 'string', enum: ['annual', 'quarterly'] }, periods: { type: 'integer', minimum: 1, maximum: 8, default: 4 } }, ['ticker', 'statement', 'period']) },
  { name: 'company_filings', title: 'Company filings', description: 'Lists the most recent SEC filings of one company, newest first.',
    inputSchema: object({ ticker, form: { anyOf: [{ type: 'string', enum: ['10-K', '10-K/A', '10-Q', '10-Q/A', '8-K', '8-K/A', '20-F', '20-F/A', '40-F', '40-F/A', '6-K', '6-K/A', 'DEF 14A'] }, { type: 'null' }], default: null },
      limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 } }, ['ticker']) },
  { name: 'company_prices', title: 'Company prices', description: 'Closing prices of one company from a data provider.',
    inputSchema: object({ ticker, window: { type: 'string', enum: ['1m', '3m', '1y', '5y'], default: '1y' } }, ['ticker']) },
  { name: 'company_estimates', title: 'Company estimates', description: 'What analysts expect of one company, from a data provider.',
    inputSchema: object({ ticker }, ['ticker']) },
  { name: 'prepare_lab_test', title: 'Prepare a Model Lab test', description: 'Checks a test of an idea on past prices and returns a link that opens it filled in. It runs nothing.',
    inputSchema: object({
      outcome: { type: 'string', enum: ['rise', 'outperform', 'barrier'] },
      stocks: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 32 }, minItems: 1, maxItems: 100 },
      days: numbers('integer', 1, 1000), measures: { type: 'array', items: { type: 'string', enum: ['Momentum', 'Volatility', 'Liquidity'] }, minItems: 1 },
      gains: numbers('number', 1, 50), losses: numbers('number', 1, 50), settings: values, model_settings: values,
    }, ['outcome', 'stocks', 'days', 'measures']) },
  { name: 'lab_vocabulary', title: 'Model Lab settings', description: 'What a Model Lab test can state today, one topic at a time.',
    inputSchema: object({ topic: { type: 'string', enum: ['job', 'stocks', 'target', 'features', 'model', 'model_settings', 'rules', 'review'], default: 'job' } }, []) },
]

/** The tools that stay off until someone turns them on, and what each answers that the others leave out. */
const TURNED_ON = { company_prices: 'prices', company_estimates: 'estimates' }
const offered = (all) => AI_TOOLS.filter(({ name }) => all || !TURNED_ON[name])

export function aiToolsFixture(all = false) {
  return { version: 'features.0123456789ab', tools: offered(all) }
}

const kindOf = (symbol) => symbol === 'QAFUND' ? 'fund' : 'equity'

/** A place of the company's page, or nothing when its kind has none. */
function place(symbol, id) {
  const { tab, chapter, label, kinds } = map.destinations.find((destination) => destination.id === id)
  if (!kinds.includes(kindOf(symbol))) return []
  return [{ destination: id, label, url: `${SITE}/stocks/${symbol}${tab === 'overview' ? '' : `/${tab}`}#${chapter}` }]
}

const LINES = {
  income_statement: {
    revenue: ['Revenue', 'fundamentals.revenue'], gross_profit: ['Gross profit', 'financials.sales-flow'],
    operating_income: ['Operating income', 'fundamentals.operating-margin'], net_income: ['Net income', 'financials.sales-flow'],
  },
  balance_sheet: { cash_and_equivalents: ['Cash and equivalents', 'fundamentals.cash-and-debt'], total_debt: ['Total debt', 'fundamentals.cash-and-debt'] },
  cash_flow: { operating_cash_flow: ['Operating cash flow', 'fundamentals.free-cash-flow'], free_cash_flow: ['Free cash flow', 'fundamentals.free-cash-flow'] },
}
const RATIOS = { operating_income_share_of_revenue: ['Operating margin', 'fundamentals.operating-margin'], revenue_growth_yoy: ['Revenue growth', 'fundamentals.revenue'] }

function noteOf({ lineItemId, dataQualityFlags, composition }) {
  if (lineItemId.endsWith('_growth_yoy')) return 'Change from the same period a year earlier.'
  if (RATIOS[lineItemId]) return 'Share of revenue.'
  if (dataQualityFlags?.derived === 'annual_minus_q1_q2_q3') return 'Fiscal year minus the first three quarters.'
  if (dataQualityFlags?.derived) return 'Year to date minus the earlier quarters.'
  return composition ? 'Combined from lines of the same filing.' : undefined
}

/** The figures of one statement as the page's own rows hold them, newest period first. The next annual report restates operating income. */
function facts(symbol, statement, period) {
  const lines = { ...LINES[statement], ...RATIOS }
  const restated = new Map()
  return tickerFinancialStatementsFixture(symbol, statement, period).rows.filter((row) => lines[row.lineItemId] && row.value !== null).map((row) => {
    const [label, destination] = lines[row.lineItemId]
    const note = noteOf(row)
    const filed = (period === 'annual' && row.lineItemId === 'operating_income' && restated.get(row.fiscalYear + 1)) || row.periodEnd
    restated.set(row.fiscalYear, row.periodEnd)
    const at = `${period === 'annual' ? '' : `${row.fiscalQuarter} `}FY${row.fiscalYear}`
    return { label, item: row.lineItemId, value: RATIOS[row.lineItemId] ? row.value : Math.round(row.value), unit: RATIOS[row.lineItemId] ? 'fraction' : fixtureCurrency(symbol),
      period: at, periodEnd: row.periodEnd, knownAt: row.knownAt, ...(note ? { kind: 'calculation', note, source: 'Vesconte, from SEC data' } : { kind: 'fact', source: 'SEC' }),
      sourceUrl: `${FILINGS}${symbol.toLowerCase()}-${filed}.htm`, destination }
  })
}

// A missing date is left out, as the backend does. The fiscal year ends on Sep 30, as in the statements.
const filings = (symbol) => [
  ['10-Q', '2026-07-31', '2026-06-30'], ['8-K', '2026-07-30'], ['10-Q', '2026-05-01', '2026-03-31'],
  ['10-Q', '2026-01-30', '2025-12-31'], ['10-K', '2025-11-01', '2025-09-30'],
].map(([form, filedOn, periodEnd]) => ({ form, filedOn, ...(periodEnd ? { periodEnd } : {}), url: `${FILINGS}${symbol.toLowerCase()}-${periodEnd ?? filedOn}.htm` }))

/** Ids go on from one list of an answer to the next. */
function numbered(data) {
  let count = 0
  const lists = ['latestAnnual', 'latestQuarter', 'changes', 'filings', 'figures', 'next', 'past', 'rows']
  return Object.fromEntries(Object.entries(data).map(([name, value]) => [name, lists.includes(name) ? value.map((item) => ({ id: `f${++count}`, ...item })) : value]))
}

const WITHHELD = [['prices', 'overview.price'], ['readings', 'overview.technicals'], ['estimates', 'events.reported-against-estimate']]

const LONGEST = 120
const listed = (items, last) => items.length > 1 ? `${items.slice(0, -1).join(', ')} ${last} ${items.at(-1)}` : `${items[0]}`

/** A prepared test in the backend's words, with a link that the invented composer opens (lib/model-lab/fixtures/prepared.ts). */
function preparedTest({ outcome, stocks, days, measures, settings = {} }) {
  const far = days.find((day) => day > LONGEST)
  if (far) {
    return { status: 'needs_changes', url: null, test: null, price: null, more_problems: 0, problems: [
      { level: 'block', at: 'days', reason: 'out_of_range', message: `Use a number from 1 to ${LONGEST} trading days: the longest is about five and a half months.`, min: 1, max: LONGEST, example: 10 },
    ] }
  }
  const count = Object.values(settings).reduce((total, chosen) => total * chosen.length, days.length)
  const pairs = [['outcome', outcome], ['stocks', stocks], ['days', days], ['measures', measures], ...Object.entries(settings).map(([name, chosen]) => [`set.${name}`, chosen])]
  const { confidence_percent: sure = [55], years_of_history: [years] = [3] } = settings
  const goal = outcome === 'outperform' ? 'which will beat the market' : 'whether they will rise'
  return {
    status: 'ready',
    url: `${SITE}/lab/new#v=1&r=067c9373&${pairs.map(([name, chosen]) => `${name}=${[chosen].flat().map(encodeURIComponent).join(',')}`).join('&')}&c=5f2c1b`,
    test: {
      tests: `${count > 1 ? `${count} tests. Each trains` : 'Trains'} a model on ${listed(measures.map((name) => name.toLowerCase()), 'and')} measures of ${stocks.length > 5 ? `${stocks.length} stocks` : listed(stocks, 'and')} to predict ${goal} over the next ${listed(days, 'or')} trading days, and checks how following it would have done in the past, after trading costs.`,
      trades: `Holds a stock only on days when the model is at least ${listed(sure.map((value) => `${value}%`), 'or')} sure. It does not sell after ${listed(days, 'or')} days: that is only how far ahead the model predicts.`,
      time: `If prices go back ${years} years, about the first 17 months only teach the model and the result covers about ${years * 12 - 17} months after them. Less history shortens the result.`,
      count,
      uses: [
        ...Object.entries(settings).map(([setting, chosen]) => ({ setting, text: `${setting}: ${listed(chosen, 'or')}`, from: 'you' })),
        ...(settings.years_of_history ? [] : [{ setting: 'years_of_history', text: 'How much history: 3 years', from: 'default' }]),
      ],
      learns: 'The model finds in the past what these measures meant, whichever way: it may learn the opposite of the idea, such as that stocks that rose lately fall next.',
      chosen_today: 'These stocks were chosen with what is known today, so past results can look better than they would have been.',
      not_checked: ['The price'],
    },
    price: { coins: 3.1 * count, provisional: true }, problems: [], more_problems: 0,
  }
}

const WINDOW_DAYS = { '1m': 31, '3m': 92, '1y': 365, '5y': 1826 }
/** The figures of a data provider, each with the day it is of. */
const provided = (symbol, id, rows) => rows.filter(([, , value]) => value !== null).map(([item, label, value, unit, period, calculated]) => ({
  item, label, value, unit, period, kind: calculated ? 'calculation' : 'fact', source: calculated ? 'Vesconte, from provider data' : 'Data provider',
  destination: id, sourceUrl: place(symbol, id)[0].url,
}))
const resultsOf = (symbol, rows) => provided(symbol, 'events.reported-against-estimate', rows.flatMap(({ fiscalPeriod, earningsDate, epsEstimate, revenueEstimate, epsActual = null, revenueActual = null }) => {
  const period = [fiscalPeriod, earningsDate].filter(Boolean).join(', ')
  return [['expected_eps', 'Expected earnings per share', epsEstimate, 'per share, currency not stated', period], ['expected_revenue', 'Expected revenue', revenueEstimate, 'currency not stated', period],
    ['reported_eps', 'Reported earnings per share', epsActual, 'per share, currency not stated', period], ['reported_revenue', 'Reported revenue', revenueActual, 'currency not stated', period]]
}))

const DATA = {
  company_prices: ({ window = '1y' }, _companies, company) => {
    const rows = tickerHistoryFixture(company.ticker, WINDOW_DAYS[window])
    const [first, last] = [rows[0], rows.at(-1)]
    const unit = fixtureCurrency(company.ticker) ?? 'currency not known'
    const by = [...rows].sort((a, b) => a.close - b.close)
    // One close in so many that 60 are left at the most, the last one always.
    const step = Math.ceil(rows.length / 60)
    const kept = rows.filter((_, index) => (rows.length - 1 - index) % step === 0)
    return { company, figures: provided(company.ticker, 'overview.price', [
      ['last_close', 'Last close', last.close, unit, last.date], ['close_change', 'Change of the close', last.close / first.close - 1, 'fraction', `${first.date} to ${last.date}`, true],
      ['highest_close', 'Highest close', by.at(-1).close, unit, by.at(-1).date], ['lowest_close', 'Lowest close', by[0].close, unit, by[0].date],
    ]), line: [{ days: kept.map(({ date }) => date), closes: kept.map(({ close }) => close) }] }
  },
  company_estimates: (_input, _companies, company) => {
    const { nextEarnings, earningsHistory } = tickerSummaryFixture(company.ticker)
    return { company, next: resultsOf(company.ticker, [nextEarnings]), past: resultsOf(company.ticker, earningsHistory.slice(0, 4)) }
  },
  prepare_lab_test: preparedTest,
  lab_vocabulary: ({ topic = 'job' }) => ({
    topic, about: 'What counts as success, over how long and against what.',
    settings: [{ name: 'days', label: 'Trading days ahead', meaning: 'What the model learns to predict, not when the test sells.', unit: 'days', min: 1, max: LONGEST, whole_number: true }],
    limits: ['Every extra value multiplies the tests; one preparation names at most 8.'],
  }),
  search_companies: ({ query }, companies) => ({
    companies: companies.filter((item) => `${item.ticker} ${item.name}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 10),
  }),
  company_brief: (_input, _companies, company) => {
    const symbol = company.ticker
    const latest = (period) => {
      const all = Object.keys(LINES).flatMap((statement) => facts(symbol, statement, period))
      const end = all.find(({ item }) => item === 'revenue')?.periodEnd
      return all.filter(({ periodEnd }) => periodEnd === end)
    }
    const pick = (found, items) => items.flatMap((item) => found.filter((fact) => fact.item === item))
    const annual = latest('annual')
    return {
      company,
      latestAnnual: pick(annual, ['revenue', 'operating_income', 'operating_income_share_of_revenue', 'net_income', 'free_cash_flow', 'cash_and_equivalents', 'total_debt']),
      latestQuarter: pick(latest('quarterly'), ['revenue', 'operating_income', 'net_income']),
      changes: pick(annual, ['revenue_growth_yoy']),
      filings: filings(symbol),
      onPage: ['fundamentals.revenue', 'financials.sales-flow', 'valuation.multiples', 'ownership.who-owns', 'business.how-it-works', 'fundamentals.portfolio',
        'fundamentals.distributions', 'fundamentals.risk', 'business.what-it-holds', 'relationships.related-companies'].flatMap((id) => place(symbol, id)),
    }
  },
  company_financials: ({ statement, period, periods = 4 }, _companies, company) => {
    const found = facts(company.ticker, statement, period).filter(({ item }) => LINES[statement][item])
    const columns = [...new Map(found.map((fact) => [fact.periodEnd, fact])).values()].slice(0, periods).map((column) => ({
      ...column, sources: [...new Set([column, ...found].filter(({ periodEnd }) => periodEnd === column.periodEnd).map(({ sourceUrl }) => sourceUrl))],
    }))
    const rows = Object.entries(LINES[statement]).map(([item, [label]]) => {
      const line = columns.map(({ periodEnd }) => found.find((fact) => fact.item === item && fact.periodEnd === periodEnd))
      const note = [...new Set(line.flatMap((fact) => fact?.note ?? []))].join(' ')
      const sources = line.map((fact, index) => fact ? columns[index].sources.indexOf(fact.sourceUrl) : null)
      return { item, label, unit: fixtureCurrency(company.ticker), values: line.map((fact) => fact?.value ?? null), kinds: line.map((fact) => fact?.kind ?? null), ...(sources.some(Boolean) ? { sources } : {}), ...(note ? { note } : {}) }
    }).filter(({ values }) => values.some((value) => value !== null))
    return {
      company, statement, period, currency: rows.length ? fixtureCurrency(company.ticker) : null,
      columns: columns.map(({ period: name, periodEnd, knownAt, sources: [sourceUrl, ...otherSourceUrls] }) => ({ period: name, periodEnd, knownAt, sourceUrl, ...(otherSourceUrls.length ? { otherSourceUrls } : {}) })), rows,
    }
  },
  company_filings: ({ form, limit = 10 }, _companies, company) => ({
    filings: filings(company.ticker).filter((item) => !form || item.form === form).slice(0, limit),
  }),
}

const NOTICES = {
  company_estimates: 'Estimates and results from a data provider, not from the SEC. General information, not advice.',
  company_prices: 'Prices from a data provider, not from the SEC. General information, not advice.',
  prepare_lab_test: 'Nothing was run or saved. The person reviews this test and its cost in Vesconte and decides whether to run it. A test of the past is hypothetical performance, not advice.',
  lab_vocabulary: 'What the Model Lab can test today. General information, not advice.',
}

const REFUSALS = {
  ai_access_unavailable: 503, unknown_tool: 404, invalid_arguments: 422, connection_not_found: 404,
  company_not_found: 404, budget_exceeded: 429, busy: 429, too_many_connections: 409, data_unavailable: 503, internal_error: 500,
}

/** A refusal as FastAPI sends it: the closed code under `detail`. */
export function aiRefusal(code, retryAfter) {
  return { status: REFUSALS[code], retryAfter,
    body: { detail: { code, message: 'Synthetic refusal.', ...(retryAfter ? { retryAfter } : {}), reference: REFERENCE } } }
}

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

function fits(rule, value) {
  if (rule.anyOf) return rule.anyOf.some((other) => fits(other, value))
  if (Array.isArray(rule.type)) return rule.type.some((type) => fits({ ...rule, type }, value))
  switch (rule.type) {
    case 'null': return value === null
    case 'object': return isRecord(value) && Object.values(value).every((entry) => fits(rule.additionalProperties, entry))
    case 'array': return Array.isArray(value) && value.length >= (rule.minItems ?? 0) && value.length <= (rule.maxItems ?? Infinity) && value.every((entry) => fits(rule.items, entry))
    case 'integer': if (!Number.isInteger(value)) return false
    // falls through
    case 'number': return Number.isFinite(value) && value >= (rule.minimum ?? -Infinity) && value <= (rule.maximum ?? Infinity)
  }
  if (typeof value !== 'string') return false
  if (rule.enum) return rule.enum.includes(value)
  const { length } = value.trim()
  return rule.pattern ? new RegExp(rule.pattern).test(value.trim()) : length >= (rule.minLength ?? 0) && length <= (rule.maxLength ?? Infinity)
}

function valid({ properties, required }, input) {
  return isRecord(input) && required.every((key) => Object.hasOwn(input, key))
    && Object.entries(input).every(([key, value]) => Object.hasOwn(properties, key) && fits(properties[key], value))
}

/**
 * One tool call. `rows` are those of the search list; the tools know its companies only. A refusal can be asked for by ticker:
 * `all` also has the tools that stay off until someone turns them on.
 * AILIMIT (budget_exceeded, three hours), AIBUSY (busy, five seconds), AIDOWN (data_unavailable).
 */
export function aiToolAnswer(name, input, rows, all = false) {
  const tool = offered(all).find((item) => item.name === name)
  if (!tool) return aiRefusal('unknown_tool')
  if (!valid(tool.inputSchema, input)) return aiRefusal('invalid_arguments')
  const known = rows.filter(({ kind }) => kind === 'company').map(({ id, name: title }) => ({ ticker: id, name: title, url: `${SITE}/stocks/${id}` }))
  const symbol = input.ticker?.trim().toUpperCase()
  if (symbol === 'AILIMIT') return aiRefusal('budget_exceeded', 10_800)
  if (symbol === 'AIBUSY') return aiRefusal('busy', 5)
  if (symbol === 'AIDOWN') return aiRefusal('data_unavailable')
  const company = known.find((item) => item.ticker === symbol)
  if (symbol && !company) return aiRefusal('company_not_found')
  return { status: 200, body: {
    tool: name, reference: REFERENCE, asOf: AS_OF, data: numbered(DATA[name](input, known, company)),
    withheld: (symbol ? WITHHELD : []).filter(([topic]) => topic !== TURNED_ON[name]).flatMap(([topic, id]) => place(symbol, id).map(({ destination, url }) => ({ topic, destination, url }))),
    notice: NOTICES[name] ?? 'Figures reported to the SEC or calculated from them. General information, not advice.', truncated: false, omitted: [],
  } }
}

const connection = (last, clientHost, status, firstSeenAt, lastUsedAt, more = []) => ({
  id: `00000000-0000-4000-8000-00000000000${last}`, clientHost, scopes: ['market:read', ...more], status, firstSeenAt, lastUsedAt, blockedBy: status === 'blocked' ? 'user' : null,
})

/** One connection in each state, last used first, one with a second permission; example.com hosts, so no real app is named. */
export function aiConnectionsFixture() {
  return [
    connection(1, 'assistant.example.com', 'active', '2026-11-28T09:14:02Z', '2026-12-21T14:12:40Z'),
    connection(2, 'research-desk.example.com', 'blocked', '2026-10-02T17:40:00Z', '2026-12-04T08:03:11Z', ['watchlist:read']),
    connection(3, 'notebook.example.com', 'expired', '2026-06-11T11:25:30Z', '2026-09-01T19:47:05Z'),
  ]
}
