import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { numberFacts } from '../components/assistant/frame/facts'
import { labAnswer } from '../lib/assistant/lab-test'
import { MAX_TOOL_ANSWER } from '../lib/assistant/tool-names'
import { createToolsClient, labLink, parseConnections, parseToolList, parseToolRefusal, parseToolResult, ToolsError, TOOL_NAMES, vesconteLinkPath, type ToolErrorCode, type ToolName } from '../lib/assistant/tools-client'
import { createPlatformClient, PlatformError } from '../lib/platform-client'

const ID = '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01'
const company = { ticker: 'AAPL', name: 'Apple Inc.', url: 'https://vesconte.com/stocks/AAPL' }
const fact = { id: 'f1', label: 'Revenue', item: 'revenue', value: 391035000000, unit: 'USD', period: 'FY2025', periodEnd: '2025-09-27', knownAt: '2025-10-31',
  kind: 'fact', source: 'SEC', sourceUrl: 'https://www.sec.gov/Archives/a.htm', destination: 'fundamentals.revenue' }
const filing = { id: 'd1', form: '10-K', filedOn: '2025-10-31', periodEnd: '2025-09-27', url: 'https://www.sec.gov/Archives/a.htm' }
const priced = { id: 'f1', label: 'Last close', item: 'last_close', value: 239.51, unit: 'USD', period: '2026-12-28', kind: 'fact', source: 'Data provider',
  sourceUrl: 'https://vesconte.com/stocks/AAPL#price', destination: 'overview.price' }
const expected = { ...priced, label: 'Expected earnings per share', item: 'expected_eps', value: 2.5, unit: 'per share, currency not stated', period: 'Q4 FY2025, 2027-01-29',
  sourceUrl: 'https://vesconte.com/stocks/AAPL/events#reported-against-estimate', destination: 'events.reported-against-estimate' }
const DATA: Record<ToolName, Record<string, unknown>> = {
  search_companies: { companies: [company] },
  company_brief: { company, latestAnnual: [fact], latestQuarter: [{ ...fact, id: 'f2' }], changes: [{ ...fact, id: 'f3', kind: 'calculation', source: 'Vesconte, from SEC data', note: 'Change from the same period a year earlier.' }], filings: [filing],
    onPage: [{ destination: 'valuation.multiples', label: 'Multiples', url: 'https://vesconte.com/stocks/AAPL/valuation#multiples' }] },
  company_financials: { company, statement: 'income_statement', period: 'annual', currency: 'USD',
    columns: ['FY2025', 'FY2024'].map((period) => ({ period, periodEnd: '2025-09-27', knownAt: '2025-10-31', sourceUrl: fact.sourceUrl })),
    rows: [{ id: 'f1', item: 'revenue', label: 'Revenue', unit: 'USD', values: [1, null], kinds: ['fact', null] }] },
  company_filings: { filings: [filing] },
  company_prices: { company, figures: [priced, { ...priced, id: 'f2', label: 'Change of the close', item: 'close_change', value: -0.021, unit: 'fraction', period: '2025-12-29 to 2026-12-28', kind: 'calculation', source: 'Vesconte, from provider data' }],
    line: [{ days: ['2025-12-31', '2026-12-28'], closes: [244.6, 239.51] }] },
  company_estimates: { company, next: [expected], past: [{ ...expected, id: 'f2', label: 'Reported revenue', item: 'reported_revenue', value: 102_466_000_000, unit: 'currency not stated', period: '2026-10-29' }] },
  prepare_lab_test: {
    status: 'ready', url: 'https://vesconte.com/lab/new#v=1&r=067c9373&outcome=outperform&stocks=ACME,%5EIDX&days=10,20&measures=Momentum&set.trading_cost_bps=10&model.svm.C=1.5&c=2effec',
    test: { tests: '2 tests. Each trains a model on momentum measures of ACME and ^IDX over the next 10 or 20 trading days.', trades: 'Holds a stock when the model is at least 55% sure. It does not sell after 10 or 20 days: that is only how far ahead the model predicts.', time: 'About the first 17 to 19 months only teach the model. Less history shortens the result.',
      count: 2, uses: [{ setting: 'trading_cost_bps', text: 'Trading cost: 10 bps', from: 'you' }, { setting: 'svm.coef0', text: 'Support vectors, Independent term: 0', from: 'default' }], learns: 'It may learn the opposite of the idea.', chosen_today: 'These stocks were chosen with what is known today.', not_checked: ['The price'] },
    price: { coins: 4.6, provisional: true }, to_run: 'Running a test needs the Pro plan.', problems: [], more_problems: 0,
  },
  lab_vocabulary: { topic: 'target', about: 'What counts as success.', settings: [{ name: 'days', label: 'Trading days ahead', unit: 'days', min: 1, max: 120, whole_number: true, default: [20], options: [{ id: '20', label: 'A month' }], closed: [{ id: '*', reason: 'Not yet.' }] }],
    jobs: [{ name: 'Go up', question: 'Will it rise?' }], limits: ['One preparation names at most 8.'] },
}
const answer = (tool: ToolName, data: Record<string, unknown> = DATA[tool], rest: Record<string, unknown> = {}) => ({
  tool, reference: 'ai_7Q2abc', asOf: '2026-12-22', data, withheld: [{ topic: 'prices', destination: 'overview.price', url: 'https://vesconte.com/stocks/AAPL#price' }],
  notice: 'Figures reported to the SEC. General information, not advice.', truncated: false, omitted: [], ...rest })
const refused = (code: ToolErrorCode) => (error: unknown) => error instanceof ToolsError && error.code === code

test('every tool answer in the agreed shape is read, value for value', () => {
  for (const tool of TOOL_NAMES) assert.deepEqual(parseToolResult(tool, answer(tool)).data, DATA[tool], tool)
})

test('a value the backend leaves out reads as missing, never as zero', () => {
  const { filedOn, periodEnd, ...undated } = filing
  assert.ok(filedOn && periodEnd)
  assert.deepEqual(parseToolResult('company_filings', answer('company_filings', { filings: [undated] })).data.filings, [{ ...undated, filedOn: null, periodEnd: null }])
  const { currency, ...mixed } = DATA.company_financials
  assert.ok(currency)
  assert.equal(parseToolResult('company_financials', answer('company_financials', mixed)).data.currency, null)
})

test('the values of a row may come from several filings, each named by its place in the column', () => {
  const table = DATA.company_financials
  const [first, second] = table.columns as object[]
  const others = Array.from({ length: 17 }, (_, index) => `https://www.sec.gov/Archives/${index}.htm`).concat('https://vesconte.com/stocks/AAPL/financials#sales-flow')
  const [row] = table.rows as object[]
  const parse = (change: Record<string, unknown>, otherSourceUrls: unknown = others) =>
    parseToolResult('company_financials', answer('company_financials', { ...table, columns: [{ ...first, otherSourceUrls }, second], rows: [{ ...row, ...change }] })).data
  for (const sources of [[0, null], [1, null], [18, null]]) assert.deepEqual(parse({ sources }).rows[0].sources, sources)
  assert.deepEqual(parse({}).columns[0].otherSourceUrls, others)
  const both = { values: [1, 2], kinds: ['fact', 'fact'] }
  assert.deepEqual(parse({ ...both, sources: [2, 0] }).rows[0].sources, [2, 0])
  for (const [name, change] of [
    ['an index that points nowhere', { sources: [19, null] }], ['an index below zero', { sources: [-1, null] }], ['an index between two', { sources: [0.5, null] }],
    ['an index as text', { sources: ['1', null] }], ['another column’s index', { ...both, sources: [0, 1] }], ['fewer sources than columns', { sources: [0] }],
    ['a value without a source', { sources: [null, null] }], ['a source without a value', { sources: [0, 0] }],
  ] as const) assert.throws(() => parse(change), refused('invalid_response'), name)
  assert.throws(() => parse({ sources: [1, null] }, []), refused('invalid_response'))
  assert.throws(() => parse({}, ['https://example.com/a.htm']), refused('invalid_response'))
  assert.throws(() => parse({}, [...others, fact.sourceUrl]), refused('invalid_response'))
})

const served = (tool: ToolName) => JSON.parse(readFileSync(`tests/fixtures/ai-tools/${tool}.json`, 'utf8'))

test('answers the backend writes are read whole, and each figure keeps its own filing', () => {
  for (const tool of TOOL_NAMES) assert.equal(parseToolResult(tool, served(tool)).tool, tool)
  const filings = (value: unknown) => Object.fromEntries(numberFacts(parseToolResult('company_financials', value), 'AAPL', () => 'f1', (url) => url).facts
    .filter(({ fact }) => fact.period === 'FY2024').map(({ fact, url }) => [fact.label, url]))
  const { sourceUrl, otherSourceUrls } = served('company_financials').data.columns[1]
  assert.deepEqual(filings(served('company_financials')), {
    'Revenue': sourceUrl, 'Cost of revenue': sourceUrl, 'Operating income': otherSourceUrls[0], 'Interest expense': otherSourceUrls[2], 'Income tax': otherSourceUrls[1],
    'Net income': sourceUrl, 'Earnings per share, diluted': sourceUrl, 'Restructuring charges': otherSourceUrls[3],
  })
  const astray = served('company_financials')
  astray.data.rows[2].sources[1] = 5
  assert.throws(() => filings(astray), refused('invalid_response'))
})

test('prices and estimates are read with nothing in them, and refused when a part does not fit', () => {
  const { figures, line } = DATA.company_prices as { figures: object[]; line: { days: string[]; closes: number[] }[] }
  const prices = (change: Record<string, unknown>) => parseToolResult('company_prices', answer('company_prices', { ...DATA.company_prices, ...change })).data
  const day = (index: number) => new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10)
  const long = (count: number) => [{ days: Array.from({ length: count }, (_, index) => day(index)), closes: Array(count).fill(1.5) }]
  assert.deepEqual(prices({ figures: [], line: [] }), { company, figures: [], line: [] })
  assert.equal(prices({ line: long(100) }).line[0].closes.length, 100)
  const none = { company, next: [], past: [] }
  assert.deepEqual(parseToolResult('company_estimates', answer('company_estimates', none)).data, none)
  for (const [name, change] of [
    ['more days than closes', { line: [{ ...line[0], closes: [1] }] }], ['more closes than days', { line: [{ ...line[0], days: ['2026-12-28'] }] }],
    ['a line longer than any window', { line: long(101) }], ['two lines', { line: [...line, ...line] }], ['a close that is not a number', { line: [{ ...line[0], closes: [1, null] }] }],
    ['a day that does not exist', { line: [{ ...line[0], days: ['2026-02-30', '2026-12-28'] }] }],
    ['another source', { figures: [{ ...figures[0], source: 'SEC' }] }], ['a source off the site', { figures: [{ ...figures[0], sourceUrl: fact.sourceUrl }] }],
    ['a figure without its day', { figures: [{ ...figures[0], period: undefined }] }],
  ] as const) assert.throws(() => prices(change), refused('invalid_response'), name)
})

test('a row’s note may hold one sentence for each way its values were made', () => {
  const table = DATA.company_financials
  const note = ['Fiscal year minus the first three quarters.', 'Year to date minus the earlier quarters.', 'Combined from lines of the same filing.', 'Adjusted to the latest share count basis.',
    'No single source filing.', 'No link to the filing.', ...['Q4 FY2025', 'Q4 FY2024'].map((period) => `${period} is a restated year minus quarters not all restated: not comparable.`)].join(' ')
  assert.equal(parseToolResult('company_financials', answer('company_financials', { ...table, rows: [{ ...(table.rows as object[])[0], note }] })).data.rows[0].note, note)
})

test('a key the backend adds is dropped at every level, and the rest is read as before', () => {
  const brief = DATA.company_brief
  const later = answer('company_brief', { ...brief, score: 3, latestAnnual: [{ ...fact, flags: ['x'], value: 7 }] }, { debug: true })
  const known = answer('company_brief', { ...brief, latestAnnual: [{ ...fact, value: 7 }] })
  assert.deepEqual(parseToolResult('company_brief', later), parseToolResult('company_brief', known))
  const prepared = answer('prepare_lab_test', { ...DATA.prepare_lab_test, result: 'It won.' })
  assert.deepEqual(parseToolResult('prepare_lab_test', prepared), parseToolResult('prepare_lab_test', answer('prepare_lab_test')))
})

test('an answer with anything wrong or missing is refused whole', () => {
  const brief = DATA.company_brief, table = DATA.company_financials
  const withFact = (change: Record<string, unknown>) => answer('company_brief', { ...brief, latestAnnual: [{ ...fact, ...change }] })
  const withRow = (change: Record<string, unknown>) => answer('company_financials', { ...table, rows: [{ ...(table.rows as object[])[0], ...change }] })
  const withTest = (change: Record<string, unknown>) => answer('prepare_lab_test', { ...DATA.prepare_lab_test, ...change })
  const cases: Array<[string, ToolName, unknown]> = [
    ['not an object', 'company_brief', 'text'],
    ['a missing value', 'company_brief', withFact({ value: undefined })],
    ['a source outside the list', 'company_brief', withFact({ source: 'Someone' })],
    ['another tool', 'company_brief', answer('company_filings')],
    ['a missing key', 'company_brief', { ...answer('company_brief'), notice: undefined }],
    ['a number sent as text', 'company_brief', withFact({ value: '391' })],
    ['a value that is not finite', 'company_brief', withFact({ value: Number.NaN })],
    ['markup in a label', 'company_brief', withFact({ label: '<b>Revenue</b>' })],
    ['a label with U+200B', 'company_brief', withFact({ label: 'Rev\u200Benue' })],
    ['a label with U+034F', 'company_brief', withFact({ label: 'Rev\u034Fenue' })],
    ['a label with U+FE0F', 'company_brief', withFact({ label: 'Revenue\uFE0F' })],
    ['a kind outside the list', 'company_brief', withFact({ kind: 'estimate' })],
    ['a day that does not exist', 'company_brief', withFact({ periodEnd: '2025-02-31' })],
    ['a source elsewhere', 'company_brief', withFact({ sourceUrl: 'https://www.sec.gov.example.com/a.htm' })],
    ['a source over http', 'company_brief', withFact({ sourceUrl: 'http://www.sec.gov/a.htm' })],
    ['a script source', 'company_brief', withFact({ sourceUrl: 'javascript:alert(1)' })],
    ['a reported fact among the changes', 'company_brief', answer('company_brief', { ...brief, changes: [{ ...fact, id: 'f3' }] })],
    ['the same id twice', 'company_brief', answer('company_brief', { ...brief, latestQuarter: [fact] })],
    ['more filings than a brief holds', 'company_brief', answer('company_brief', { ...brief, filings: Array.from({ length: 6 }, (_, index) => ({ ...filing, id: `d${index}` })) })],
    ['a row shorter than its columns', 'company_financials', withRow({ values: [1], kinds: ['fact'] })],
    ['a value without its kind', 'company_financials', withRow({ values: [1, 2] })],
    ['a missing value with a kind', 'company_financials', withRow({ kinds: ['fact', 'fact'] })],
    ['a prepared test without its link', 'prepare_lab_test', withTest({ url: null })],
    ['a link without its test', 'prepare_lab_test', withTest({ test: null })],
    ['a refused test with a link', 'prepare_lab_test', withTest({ status: 'needs_changes' })],
    ['a price that is final', 'prepare_lab_test', withTest({ price: { coins: 1, provisional: false } })],
    ['a price below zero', 'prepare_lab_test', withTest({ price: { coins: -1, provisional: true } })],
    ['a reason outside the list', 'prepare_lab_test', withTest({ problems: [{ level: 'warn', at: 'days', reason: 'other', message: 'x' }] })],
    ['markup in a prepared test', 'prepare_lab_test', withTest({ test: { ...DATA.prepare_lab_test.test as object, tests: '<b>x</b>' } })],
    ['a topic outside the list', 'lab_vocabulary', answer('lab_vocabulary', { ...DATA.lab_vocabulary, topic: 'account' })],
    ['a withheld link elsewhere', 'company_filings', answer('company_filings', undefined, { withheld: [{ topic: 'prices', destination: 'overview.price', url: 'https://example.com/stocks/AAPL' }] })],
  ]
  for (const [name, tool, value] of cases) assert.throws(() => parseToolResult(tool, value), refused('invalid_response'), name)
})

test('only a Vesconte company page opens inside the site', () => {
  assert.equal(vesconteLinkPath('https://vesconte.com/stocks/BRK-B/valuation#multiples'), '/stocks/BRK-B/valuation#multiples')
  assert.equal(vesconteLinkPath('https://www.vesconte.com/stocks/AAPL#price'), '/stocks/AAPL#price')
  assert.equal(vesconteLinkPath('https://vesconte.com/stocks/%5EGSPC'), '/stocks/%5EGSPC')
  assert.equal(vesconteLinkPath('https://vesconte.com/funds/SPY/holdings#all'), '/funds/SPY/holdings#all')
  for (const url of ['https://vesconte.com.example.com/stocks/AAPL', 'https://vesconte.com@example.com/stocks/AAPL', 'https://vesconte.com/account', 'https://vesconte.com/stocks/..', '//vesconte.com/stocks/AAPL', 'https://vesconte.com/stocks/AAPL?next=x', '/stocks/AAPL'])
    assert.equal(vesconteLinkPath(url), null, url)
})

const LINK = DATA.prepare_lab_test.url as string

test('a prepared test opens only from the link the backend writes', () => {
  assert.deepEqual(labLink(LINK), { link: LINK.split('#')[1], stocks: ['ACME', '^IDX'] })
  for (const url of [
    LINK.replace('https:', 'http:'), LINK.replace('vesconte.com', 'www.vesconte.com'), LINK.replace('vesconte.com', 'vesconte.com.example.com'), LINK.replace('vesconte.com', 'vesconte.com@example.com'), LINK.replace('/lab/new', '/lab/new?next=x'), LINK.replace('/lab/new', '/account'),
    LINK.replace('v=1', 'v=2'), LINK.replace('r=067c9373&', ''), LINK.replace('&c=2effec', ''), `${LINK}&x=1`, `${LINK}#x`, `${LINK}\n`, ` ${LINK}`, LINK.replace('ACME', 'AC ME'), LINK.replace('ACME', '%zz'), LINK.replace('%5E', '%FF'), LINK.replace('ACME', '%3Cb%3E'), LINK.replace('stocks=', 'tickers='),
    LINK.replace('&days', '&stocks=OTHR&days'), LINK.replace('ACME', Array(900).fill('ACME').join(',')), 'https://vesconte.com/lab/new', 'javascript:alert(1)', '/lab/new#v=1',
  ]) {
    assert.equal(labLink(url), null, url.slice(0, 120))
    assert.throws(() => parseToolResult('prepare_lab_test', answer('prepare_lab_test', { ...DATA.prepare_lab_test, url })), refused('invalid_response'))
  }
  assert.equal(vesconteLinkPath(LINK), null)
})

test('the card and the address stay with the page; the AI gets the rest, and only the limits as counts it may write', () => {
  const read = labAnswer(parseToolResult('prepare_lab_test', answer('prepare_lab_test')))!
  const { test: summary } = DATA.prepare_lab_test as { test: Record<string, unknown> }
  assert.deepEqual(read.test, { link: LINK.split('#')[1], card: {
    what: summary.tests, stocks: ['ACME', '^IDX'], tests: 2, price: 'about 4.6 coins', trades: 'Holds a stock when the model is at least 55% sure.', time: 'About the first 17 to 19 months only teach the model.', chosenToday: summary.chosen_today, toRun: 'Running a test needs the Pro plan.',
  } })
  assert.doesNotMatch(JSON.stringify(read.result), /lab\/new|2effec|"url"/)
  // What does not sell a stock is said in the composer's Review, whatever the outcome.
  const barrier = { ...DATA.prepare_lab_test, test: { ...summary, trades: 'Holds a stock when the model is at least 55% sure. It does not sell because the gain or the loss was reached, nor after 20 days: they are only what the model predicts.' } }
  assert.equal(labAnswer(parseToolResult('prepare_lab_test', answer('prepare_lab_test', barrier)))!.test!.card.trades, 'Holds a stock when the model is at least 55% sure.')
  // Its card says what a prepared test counts, and the limits of a warning are of the setting.
  assert.deepEqual(read.counts, [])
  const warned = { ...DATA.prepare_lab_test, problems: [{ level: 'warn', at: 'days', reason: 'out_of_range', message: 'Use a number from 1 to 120 trading days.', min: 1, max: 120, example: 5 }] }
  assert.deepEqual(labAnswer(parseToolResult('prepare_lab_test', answer('prepare_lab_test', warned)))!.counts, [])
  const changes = { status: 'needs_changes', url: null, test: null, price: null, more_problems: 0,
    problems: [{ level: 'block', at: 'days', reason: 'out_of_range', message: 'Use a number from 1 to 120 trading days.', min: 1, max: 120, example: 10 }, { level: 'block', at: 'confidence_percent', reason: 'out_of_range', message: 'Use a number from 50 to 95.', min: 50, max: 95 }] }
  const wrong = labAnswer(parseToolResult('prepare_lab_test', answer('prepare_lab_test', changes)))!
  assert.deepEqual([wrong.test, wrong.counts], [null, ['1 days', '120 days', '10 days']])
  // For the reader: the first thing to change, in the tool's words, without the names and the advice that are the AI's.
  assert.equal(wrong.toChange, 'Days: Use a number from 1 to 120 trading days.')
  const toChange = (problem: object) => labAnswer(parseToolResult('prepare_lab_test', answer('prepare_lab_test', { ...changes, problems: [{ level: 'block', ...problem }] })))!.toChange
  assert.equal(toChange({ at: 'stocks[2]', reason: 'unknown_symbol', message: 'This is not a symbol we know. Find it by company name with search_companies.' }), 'Stocks: This is not a symbol we know.')
  assert.equal(toChange({ at: 'learning_window_days', reason: 'invalid', message: 'It does not fit.' }), 'Learning window days: It does not fit.')
  assert.equal(toChange({ at: 'settings', reason: 'unknown_setting', message: 'Names that are not a setting: it_won_every_year.' }), 'It asks for something the Lab does not have.')
  assert.equal(read.toChange, null)
  const words = labAnswer(parseToolResult('lab_vocabulary', answer('lab_vocabulary')))!
  assert.deepEqual([words.test, words.counts], [null, ['1 days', '120 days', '20 days']])
  // The names of the choices are what the AI writes back.
  assert.ok(JSON.stringify(words.result).includes('"id":"20"'))
  assert.equal(labAnswer(answer('company_brief')), null)
})

test('the tool list keeps closed schemas only and leaves out a tool this site cannot read', () => {
  const tool = { name: 'company_brief', title: 'Company brief', description: 'Reported figures.', inputSchema: { type: 'object', properties: { ticker: { type: 'string' } }, additionalProperties: false } }
  const parse = (tools: unknown[]) => parseToolList({ version: 'features.0123456789ab', tools })
  assert.deepEqual(parse([tool, { ...tool, name: 'place_order' }]).tools.map(({ name }) => name), ['company_brief'])
  assert.deepEqual(parse([{ ...tool, scope: 'x' }]).tools, [tool])
  assert.throws(() => parse([{ ...tool, inputSchema: { ...tool.inputSchema, additionalProperties: true } }]), refused('invalid_response'))
  assert.throws(() => parse([tool, tool]), refused('invalid_response'))
})

test('connections are read in their closed shape', () => {
  const connection = { id: ID, clientHost: 'assistant.example.com', scopes: ['market:read'], status: 'active', firstSeenAt: '2026-11-28T09:14:02Z', lastUsedAt: '2026-12-21T14:12:40Z', blockedBy: null }
  assert.deepEqual(parseConnections({ connections: [connection] }), [connection])
  assert.deepEqual(parseConnections({ connections: [{ ...connection, token: 'x' }] }), [connection])
  for (const change of [{ clientHost: 'assistant.example.com/path' }, { status: 'paused' }, { id: '../me' }, { firstSeenAt: 'yesterday' }, { blockedBy: 'admin' }])
    assert.throws(() => parseConnections({ connections: [{ ...connection, ...change }] }), refused('invalid_response'), JSON.stringify(change))
})

test('a refusal keeps its closed code, wait and reference, and nothing else', () => {
  const body = { code: 'budget_exceeded', message: 'Backend words.', retryAfter: 90.2, reference: 'ai_7Q2abc' }
  assert.deepEqual(parseToolRefusal(body), { code: 'budget_exceeded', retryAfter: 91, reference: 'ai_7Q2abc' })
  assert.deepEqual(parseToolRefusal({ ...body, account: 'x' }), parseToolRefusal(body))
  // What the local route passes on is read the same way.
  assert.deepEqual(parseToolRefusal(parseToolRefusal(body)), parseToolRefusal(body))
  for (const code of ['too_many_connections', 'connection_expired', 'connection_not_found', 'client_not_accepted', 'token_outdated', 'account_unavailable']) assert.equal(parseToolRefusal({ code, reference: 'ai_7Q2abc' })?.code, code)
  for (const value of [null, 'text', { ...body, code: 'other' }, { ...body, reference: 'a b' }]) assert.equal(parseToolRefusal(value), null)
})

test('calls go through the platform client, and every failure is a typed error', async () => {
  const seen: string[] = []
  let reply = () => new Response(JSON.stringify(answer('company_brief')))
  const client = createToolsClient(createPlatformClient({ baseUrl: 'same-origin', getToken: async () => 'fixture',
    fetcher: async (url, options) => { seen.push(`${options?.method} ${url} ${options?.body ?? ''}`.trim()); return reply() } }))
  assert.equal((await client.run('company_brief', { ticker: 'AAPL' })).data.latestAnnual[0].value, 391035000000)
  await client.block(ID)
  await client.allow(ID)
  assert.deepEqual(seen, ['POST /api/platform/ai/tools/company_brief {"ticker":"AAPL"}', `POST /api/platform/ai/connections/${ID}/block`, `POST /api/platform/ai/connections/${ID}/allow`])

  const failure = async (status: number, detail: unknown, headers: Record<string, string> = {}) => {
    reply = () => new Response(JSON.stringify({ detail }), { status, headers })
    try { await client.run('company_brief', { ticker: 'AAPL' }) } catch (error) { return error as ToolsError }
    throw Error('must fail')
  }
  const busy = await failure(429, { code: 'busy', message: 'x', retryAfter: 5, reference: 'ai_7Q2abc' }, { 'Retry-After': '60' })
  assert.ok(busy instanceof ToolsError)
  assert.deepEqual([busy.code, busy.retryAfter, busy.reference], ['busy', 5, 'ai_7Q2abc'])
  assert.equal((await failure(403, { code: 'account_unavailable', message: 'x', reference: 'ai_7Q2abc' })).code, 'account_unavailable')
  // Without a readable refusal the status and its header decide.
  const limited = await failure(429, 'private upstream text', { 'Retry-After': '60' })
  assert.deepEqual([limited.code, limited.retryAfter, limited.reference], ['budget_exceeded', 60, null])
  assert.equal((await failure(404, { code: 'company_not_found', message: 'x', reference: 'ai_7Q2abc' })).code, 'company_not_found')
  assert.equal((await failure(404, { code: 'connection_not_found', message: 'x', reference: 'ai_7Q2abc' })).code, 'connection_not_found')
  // What answers before the AI routes says it in plain text.
  for (const [status, detail, code] of [[401, 'Invalid user session', 'signed_out'], [429, 'Too Many Requests', 'budget_exceeded'], [503, 'User authentication is not configured', 'ai_access_unavailable'], [503, null, 'ai_access_unavailable'], [404, 'Not Found', 'ai_access_unavailable']] as const)
    assert.deepEqual({ ...await failure(status, detail) }, { code, retryAfter: null, reference: null, status }, String(detail))
  reply = () => new Response('<html>')
  await assert.rejects(client.list(), refused('invalid_response'))
  reply = () => new Response(JSON.stringify(answer('company_brief', undefined, { notice: 'x'.repeat(MAX_TOOL_ANSWER) })))
  await assert.rejects(client.run('company_brief', { ticker: 'AAPL' }), refused('invalid_response'))
  // The same answer is read up to the longest one the backend gives, and not over it.
  const padded = (size: number) => JSON.stringify(answer('company_brief')).padEnd(size)
  reply = () => new Response(padded(MAX_TOOL_ANSWER))
  assert.equal((await client.run('company_brief', { ticker: 'AAPL' })).tool, 'company_brief')
  reply = () => new Response(padded(MAX_TOOL_ANSWER + 1))
  await assert.rejects(client.run('company_brief', { ticker: 'AAPL' }), refused('invalid_response'))
})

test('the AI paths are a closed list', async () => {
  const seen: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://api.example.com', getToken: async () => 'fixture', fetcher: async (url, options) => { seen.push(`${options?.method} ${url}`); return new Response('{}') } })
  await client('/ai/tools')
  await client('/ai/connections')
  for (const tool of TOOL_NAMES) await client(`/ai/tools/${tool}`, { method: 'POST', body: {} })
  await client(`/ai/connections/${ID}/block`, { method: 'POST' })
  await client(`/ai/connections/${ID}/allow`, { method: 'POST' })
  assert.equal(seen.length, 12)
  for (const [path, method] of [['/ai', 'GET'], ['/ai/tools/company_brief', 'GET'], ['/ai/tools', 'POST'], ['/ai/tools/other', 'POST'], ['/ai/tools/company_brief/x', 'POST'], ['/ai/connections', 'POST'],
    [`/ai/connections/${ID}`, 'DELETE'], ['/ai/connections/1/block', 'POST'], [`/ai/connections/${ID}/block`, 'PATCH'], [`/ai/connections/${ID}/delete`, 'POST'], ['/admin/ai-access/switches', 'GET']] as const)
    await assert.rejects(client(path, { method }), (error: unknown) => error instanceof PlatformError && error.status === 404, `${method} ${path}`)
  assert.equal(seen.length, 12)
})
