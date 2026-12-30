import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { INSTRUMENT_KINDS, type InstrumentKind } from '../lib/instruments/kinds'
import { KINDS_READ, WITHOUT_FIGURES, withPagesBeingBuilt } from '../lib/instruments/without-figures'
import { instrumentHref, type PageKind } from '../lib/instruments/href'
import { searchHref } from '../lib/search/href'
import { prepare, prepareSteps, rankRows, type SearchableRow } from '../lib/search/rank'
import { KIND_WORDS, TOPICS } from '../lib/search/vocabulary'
import {
  explainSearch,
  filterTickerIndexItems,
  getFeaturedIndexItems,
  listingsOnly,
  normalizeTickerIndexPayload,
  prepareSearchSoon,
  searchIndexItems,
} from '../lib/ticker-search'
import { allStockResearchItems } from '../components/stocks/stock-nav-config'
import { examplePages } from './fixtures/example-pages'
import { MORE_CURRENCIES, SERVED_CURRENCIES } from './fixtures/currency-rows'
import { OTHER_ROWS } from './fixtures/search-rows'

/* Real names, because the ranking is about how real things are named. No values. */
const REAL: Array<[string, string, string, number, string?]> = [
  ['NVDA', 'NVIDIA CORP', 'NMS', 1], ['AAPL', 'Apple Inc.', 'NMS', 2], ['MSFT', 'Microsoft Corporation', 'NMS', 3], ['GOOGL', 'Alphabet Inc.', 'NMS', 4],
  ['META', 'Meta Platforms, Inc.', 'NMS', 8], ['BRK.B', 'Berkshire Hathaway Inc. Class B', 'NYQ', 25], ['BRK.A', 'Berkshire Hathaway Inc. Class A', 'NYQ', 260],
  ['T', 'AT&T Inc.', 'NYQ', 90], ['TSLA', 'Tesla, Inc.', 'NMS', 5], ['TGT', 'Target Corporation', 'NYQ', 160], ['DE', 'Deere & Company', 'NYQ', 150],
  ['APP', 'AppLovin Corporation', 'NMS', 110], ['JNJ', 'Johnson & Johnson', 'NYQ', 85], ['JPM', 'JPMorgan Chase & Co.', 'NYQ', 30],
  ['MC.PA', 'LVMH Moet Hennessy Louis Vuitton SE', 'PAR', 120], ['EDP.LS', 'EDP, S.A.', 'LIS', 200], ['NOVO-B.CO', 'Novo Nordisk A/S', 'CPH', 60],
  ['GOLD', 'Gold.com, Inc.', 'NYQ', 1400], ['ZAP', 'Zapata Appliances Inc.', 'NYQ', 1500], ['SPY', 'State Street SPDR S&P 500 ETF Trust', 'PCX', 7, 'fund'], ['GLD', 'SPDR Gold Shares', 'PCX', 40, 'fund'],
]

const index = normalizeTickerIndexPayload({
  items: [
    ...REAL.map(([symbol, name, exchange, rank, kind = 'company']) => ({ id: symbol, name, exchange, rank, kind, hasSignals: false })),
    ...OTHER_ROWS,
  ],
}, null)!

const ids = (query: string, recent: string[] = []) => searchIndexItems(index.items, query, { recent }).map(({ item }) => item.id)
const first = (query: string) => ids(query)[0]

test('1. half a word finds the row, wherever the word stands', () => {
  assert.equal(first('microso'), 'MSFT')
  assert.equal(first('hathaw'), 'BRK.B')
  assert.equal(first('german'), 'country:germany')
})

test('2. how well a row matches counts together with how wanted it is', () => {
  // "APP" is a code in full and "app" begins the most wanted name: both lead.
  assert.deepEqual(new Set(ids('app').slice(0, 2)), new Set(['APP', 'AAPL']))
  assert.ok(ids('app').indexOf('ZAP') !== 0)
  assert.deepEqual(new Set(ids('t').slice(0, 2)), new Set(['T', 'TSLA']))
  assert.equal(first('brk-a'), 'BRK.A')
  assert.equal(first('berkshire'), 'BRK.B')
})

test('3. a slip of the finger still finds the row, and never beats a clean match', () => {
  for (const [typed, id] of [['mircosoft', 'MSFT'], ['microsft', 'MSFT'], ['appple', 'AAPL'], ['nvidua', 'NVDA'], ['berkshrie hathway', 'BRK.B']]) {
    assert.equal(first(typed), id, typed)
  }
  assert.equal(first('target'), 'TGT')
  assert.equal(first('meta'), 'META')
})

test('4. rows are found by the names people use', () => {
  for (const [typed, id] of [['google', 'GOOGL'], ['gogle', 'GOOGL'], ['facebook', 'META'], ['jp morgan', 'JPM'], ['johnson and johnson', 'JNJ'], ['louis vuitton', 'MC.PA'],
    ['moët', 'MC.PA'], ['nordisk novo', 'NOVO-B.CO'], ['at&t', 'T'], ['apple inc', 'AAPL']]) {
    assert.equal(first(typed), id, typed)
  }
})

test('5. names in other languages work', () => {
  for (const [typed, id] of [['alemanha', 'country:germany'], ['estados unidos', 'country:united-states'], ['ouro', 'commodity:gold'], ['petróleo', 'commodity:crude-oil'],
    ['deutschland', 'country:germany'], ['desemprego', 'macro:us-unemployment'], ['libra', 'currency:pound-sterling']]) {
    assert.equal(first(typed), id, typed)
  }
})

test('a name the index gives a row counts more than the same name lent by our vocabulary', () => {
  // As wanted as each other, and the alphabet would put the euro area first.
  const rows = [
    { id: 'macro:euro-area-inflation', kind: 'macro', name: 'Euro area inflation', aliases: ['HICP'] },
    { id: 'macro:us-inflation', kind: 'macro', name: 'US inflation', aliases: ['CPI', 'consumer prices'] },
  ], order = (typed: string) => rankRows(prepare(rows), typed).map(({ row }) => row.id)
  for (const typed of ['cpi', 'consumer prices']) assert.deepEqual(order(typed), ['macro:us-inflation', 'macro:euro-area-inflation'], typed)
  // Lent to both, it says nothing of either; and the euro area's own name is its own.
  assert.deepEqual(order('inflacao'), ['macro:euro-area-inflation', 'macro:us-inflation'])
  assert.equal(order('hicp')[0], 'macro:euro-area-inflation')
})

test('6. things that are not companies, and pairs of currencies', () => {
  assert.equal(first('cpi'), 'macro:us-inflation')
  assert.equal(first('us 10y'), 'yields:united-states')
  assert.equal(first('s&p'), 'SPY')
  for (const pair of ['eurusd', 'eur/usd', 'eur usd', 'usd to eur']) {
    const [top] = searchIndexItems(index.items, pair)
    assert.equal(top.item.id, 'currency:euro', pair)
    assert.equal(top.against, 'USD', pair)
    assert.equal(searchHref(top), '/currencies/euro?currency=USD', pair)
  }
})

test('a word many currencies end in is the one the index calls by it alone, in every pair and language', async () => {
  // Through the site's own route, which writes each currency's code, and with no ranks: as a reader's browser gets them.
  const listed = async (rows: readonly { name: string }[]) => normalizeTickerIndexPayload(await (await withPagesBeingBuilt(new Request('https://site.test/api'), async () => Response.json({ items: rows }))).json(), null)!.items.filter(({ kind }) => kind === 'currency')
  const served = await listed(SERVED_CURRENCIES), all = await listed([...SERVED_CURRENCIES, ...MORE_CURRENCIES].sort((a, b) => (a.name < b.name ? -1 : 1)))
  assert.deepEqual([served.length, all.length], [31, 58])
  const page = (slug: string, money?: string) => `/currencies/${slug}${money ? `?currency=${money}` : ''}`
  const one: Array<[string, string]> = [
    ['dollar', page('us-dollar')], ['us dollar', page('us-dollar')], ['dólar', page('us-dollar')], ['dollars', page('us-dollar')],
    ['euro dollar', page('euro', 'USD')], ['dólar euro', page('euro', 'USD')], ['pound dollar', page('british-pound', 'USD')],
    ['dollar yen', page('japanese-yen', 'USD')], ['yen dollar', page('japanese-yen', 'USD')], ['usd cad', page('canadian-dollar', 'USD')],
    // A dollar is what each of these is: its name, not a pair.
    ['NT dollar', page('taiwan-dollar')], ['kiwi dollar', page('new-zealand-dollar')], ['aussie dollar', page('australian-dollar')], ['nzd dollar', page('new-zealand-dollar')], ['hong kong dollar', page('hong-kong-dollar')],
    ['pound', page('british-pound')], ['libra', page('british-pound')], ['pound euro', page('british-pound', 'EUR')], ['libra euro', page('british-pound', 'EUR')],
    ['franc', page('swiss-franc')], ['franc euro', page('swiss-franc', 'EUR')], ['franken euro', page('swiss-franc', 'EUR')],
    ['rupee', page('indian-rupee')], ['rupee euro', page('indian-rupee', 'EUR')], ['real', page('brazilian-real')], ['real euro', page('brazilian-real', 'EUR')], ['reais', page('brazilian-real')],
    ['koruna', page('czech-koruna')], ['koruna euro', page('czech-koruna', 'EUR')], ['lira euro', page('turkish-lira', 'EUR')], ['won dollar', page('south-korean-won', 'USD')],
    // Two names of one currency are no pair of it with itself.
    ['pound sterling', page('british-pound')], ['swedish krona', page('swedish-krona')], ['danish krone', page('danish-krone')], ['mexican peso', page('mexican-peso')],
  ]
  // The index gives these words to nobody alone, so every currency that goes by one stands there, in the pair too.
  const several = (rows: typeof served, word: string) => rows.filter(({ name }) => name.endsWith(` ${word}`)).map(({ id }) => id.slice('currency:'.length))
  for (const [size, items] of [['31', served], ['58', all]] as const) {
    for (const [query, href] of one) assert.equal(searchHref(searchIndexItems(items, query)[0]), href, `${size}: ${query}`)
    for (const [word, count] of [['krone', [2, 2]], ['krona', [2, 2]], ['peso', [2, 6]], ['dinar', [0, 3]]] as const) {
      const slugs = several(items, word), lead = (query: string) => new Set(searchIndexItems(items, query).slice(0, slugs.length).map(searchHref))
      assert.equal(slugs.length, count[size === '31' ? 0 : 1], `${size}: ${word}`)
      if (slugs.length === 0) continue
      assert.deepEqual(lead(word), new Set(slugs.map((slug) => page(slug))), `${size}: ${word}`)
      for (const query of [`${word} euro`, `euro ${word}`]) assert.deepEqual(lead(query), new Set(slugs.map((slug) => page(slug, 'EUR'))), `${size}: ${query}`)
      assert.deepEqual(lead(`${word} dollar`), new Set(slugs.map((slug) => page(slug, 'USD'))), `${size}: ${word} dollar`)
    }
  }
  const named = (query: string) => new Set(searchIndexItems(served, query).map(({ item }) => item.id))
  assert.deepEqual(named('coroa euro'), new Set(['danish-krone', 'norwegian-krone', 'swedish-krona', 'icelandic-krona', 'czech-koruna', 'euro'].map((slug) => `currency:${slug}`)))
  // Two words that several go by name no pair at all.
  assert.ok(searchIndexItems(served, 'krone krona').every(({ against }) => against === undefined))
  // In another language too the money is before a company or a fund that has the word in its name.
  const beside = [...served, ...normalizeTickerIndexPayload({ items: [
    { id: 'FNV', kind: 'company', name: 'Franco-Nevada Corporation', exchange: 'NYQ', rank: 400 }, { id: 'LIBR', kind: 'fund', name: 'Libra Income Fund', exchange: 'PCX', rank: 900 }, { id: 'LBRA', kind: 'company', name: 'Libra Holdings', exchange: 'NYQ', rank: 950 },
  ] }, null)!.items]
  for (const [query, href] of [['libra', page('british-pound')], ['franco', page('swiss-franc')]]) assert.equal(searchHref(searchIndexItems(beside, query)[0]), href, query)
})

test('a coin and a currency with one word have it by who has it as a code, whichever is listed first', () => {
  const rows: SearchableRow[] = [{ id: 'currency:peruvian-sol', kind: 'currency', name: 'Peruvian sol', code: 'PEN', aliases: ['PEN'] }, { id: 'crypto:solana', kind: 'crypto', name: 'Solana', code: 'SOL' }, { id: 'currency:us-dollar', kind: 'currency', name: 'US dollar', code: 'USD', aliases: ['USD', 'dollar'] }]
  for (const order of [rows, [...rows].reverse()]) assert.deepEqual(rankRows(prepare(order), 'sol usd').slice(0, 1).map(({ row, against }) => [row.id, against?.code]), [['crypto:solana', 'USD']])
})

test('a pair written as one word is read from the codes the list has, however long, and never out of a word or a ticker', () => {
  const coin = (code: string, name: string): SearchableRow => ({ id: `crypto:${name.toLowerCase()}`, kind: 'crypto', name, code }), money = (code: string, name: string): SearchableRow => ({ id: `currency:${code.toLowerCase()}`, kind: 'currency', name, code })
  const coins = [coin('BTC', 'Bitcoin'), coin('DOGE', 'Dogecoin'), coin('LINK', 'Chainlink'), coin('AVAX', 'Avalanche'), coin('NEAR', 'Near'), coin('HYPE', 'Hyperliquid'), coin('S', 'Sonic'), coin('OP', 'Optimism'), coin('SAND', 'Sandbox'), coin('USDT', 'Tether'), coin('T', 'Threshold')]
  const others: SearchableRow[] = [money('USD', 'US dollar'), money('EUR', 'Euro'), money('TOP', 'Tongan paanga'), money('TRY', 'Turkish lira'), { id: 'STOP', kind: 'company', name: 'Stop Shops', code: 'STOP' }, { id: 'OPTY', kind: 'company', name: 'Optryx', code: 'OPTY' }, { id: 'LINE', kind: 'company', name: 'Lineage', code: 'LINE' }]
  const with_ = prepare([...coins, ...others]), without = prepare(others), top = (typed: string) => { const [one] = rankRows(with_, typed); return one && [one.row.id, one.against?.code] }
  for (const [typed, id, against] of [['btcusd', 'bitcoin', 'USD'], ['dogeusd', 'dogecoin', 'USD'], ['DOGEUSD', 'dogecoin', 'USD'], ['usddoge', 'dogecoin', 'USD'], ['linkeur', 'chainlink', 'EUR'], ['avaxusd', 'avalanche', 'USD'], ['neareur', 'near', 'EUR'], ['hypeusd', 'hyperliquid', 'USD'], ['opeur', 'optimism', 'EUR'], ['usdteur', 'tether', 'EUR'], ['doge/usd', 'dogecoin', 'USD'], ['link eur', 'chainlink', 'EUR']])
    assert.deepEqual(top(typed), [`crypto:${id}`, against], typed)
  // The other half is a currency: two coins are no pair, and a word of the list or the start of one is itself.
  for (const typed of ['sandlink', 'stop', 'optry', 'usdt', 'near', 'link', 'hype']) assert.ok(rankRows(with_, typed).every(({ against }) => !against), typed)
  assert.deepEqual([top('stop'), top('optry'), top('usdt')], [['STOP', undefined], ['OPTY', undefined], ['crypto:tether', undefined]])
  // A commodity of two letters is an ending of a ticker and a small word; one of three is a pair as before.
  const metals = prepare([...others, money('PAB', 'Panamanian balboa'), money('CSK', 'Koruna of old'), { id: 'commodity:palladium', kind: 'commodity', name: 'Palladium', code: 'PA' }, { id: 'commodity:cattle', kind: 'commodity', name: 'Live cattle', code: 'LE' }, { id: 'commodity:gold', kind: 'commodity', name: 'Gold', code: 'XAU' }, { id: 'CS.PA', kind: 'company', name: 'AXA', code: 'CS.PA' }])
  for (const typed of ['CS.PA', 'le dollar', 'le usd', 'leusd', 'paeur', 'pa eur']) assert.ok(rankRows(metals, typed).every(({ row, against }) => !against || row.kind !== 'commodity'), typed)
  assert.equal(rankRows(metals, 'CS.PA')[0].row.id, 'CS.PA')
  assert.deepEqual(rankRows(metals, 'xauusd').slice(0, 1).map(({ row, against }) => [row.id, against?.code]), [['commodity:gold', 'USD']])
  // Without the coin there is no pair to read.
  assert.ok(rankRows(without, 'dogeusd').every(({ against }) => !against))
})

test('7. an ambiguous word shows its meanings first', () => {
  const gold = searchIndexItems(index.items, 'gold').slice(0, 4).map(({ item }) => item.kind)
  assert.equal(gold[0], 'commodity')
  assert.ok(gold.includes('fund') && gold.includes('company'))
  const de = ids('de').slice(0, 3)
  assert.ok(de.includes('DE') && de.includes('country:germany'))
})

test('8. a second word opens the tab that answers it', () => {
  for (const [typed, href] of [['apple dividend', '/stocks/AAPL/fundamentals'], ['nvidia earnings', '/stocks/NVDA/events'], ['spy holdings', '/stocks/SPY/holdings'], ['spy dividends', '/stocks/SPY/income'], ['spy exposure', '/stocks/SPY/exposure'],
    ['germany inflation', '/countries/germany/economy'], ['euro rates', '/currencies/euro/rates'], ['apple signals', '/stocks/AAPL'], ['apple', '/stocks/AAPL']]) {
    assert.equal(searchHref(searchIndexItems(index.items, typed)[0]), href, typed)
  }
  const [apple] = searchIndexItems(index.items, 'apple')
  assert.equal(searchHref({ ...apple, tab: 'ai-research' }), '/stocks/AAPL/ai-research')
})

test('every tab a second word can open is a tab of that kind of page', () => {
  for (const [topic, { tabs }] of Object.entries(TOPICS)) {
    for (const [kind, tab] of Object.entries(tabs)) {
      const known = kind === 'company' ? allStockResearchItems : INSTRUMENT_KINDS[kind as InstrumentKind].tabs
      assert.ok(known.some(({ key }) => key === tab), `${topic}: ${kind} has no "${tab}" tab`)
    }
  }
  // A fund's page draws only some of its kind's tabs, and the search offers no other.
  const drawn = [...readFileSync('components/instruments/pages/fund.tsx', 'utf8').matchAll(/^        (?:\.\.\.\(has\.[a-z]+ !== false \? \{ )?([a-z]+): \(.*=> <Fund/gm)].map((match) => match[1])
  assert.deepEqual(drawn, ['overview', 'holdings', 'exposure', 'income'])
  for (const [topic, { tabs }] of Object.entries(TOPICS)) if (tabs.fund) assert.ok(drawn.includes(tabs.fund), topic)
})

test('9. rows opened lately rise, but not above a clearly better match', () => {
  const before = ids('app')
  const after = ids('app', [before[1]])
  assert.equal(after[0], before[1])
  assert.equal(ids('apple', ['ZAP'])[0], 'AAPL')
  assert.equal(ids('microsoft', ['country:germany'])[0], 'MSFT')
})

test('10. something close is shown when it exists, and nothing when it does not', () => {
  assert.ok(ids('nvidia microsoft').length > 0)
  assert.deepEqual(ids('zzqxv'), [])
  assert.deepEqual(ids('   '), [])
})

test('the score of a row can be read in parts', () => {
  const why = explainSearch(index.items, 'apple dividend')
  assert.match(why, /^1\. Apple Inc\. \[AAPL\] → fundamentals · score [\d.]+ = sure [\d.]+\^[\d.]+ × wanted [\d.]+/)
})

test('one index holds every kind; whoever needs symbols asks for the listings', () => {
  const mixed = normalizeTickerIndexPayload({
    items: [
      { id: 'QAA', kind: 'company', name: 'Qa A' },
      { id: 'QAF', name: 'Qa Fund', kind: 'fund', line: 'ETF', rank: 9 },
      { id: 'currency:euro', kind: 'currency', slug: 'euro', code: 'EUR', name: 'Euro', line: 'Currency', aliases: ['single currency'], rank: 2 },
      { id: 'country:', kind: 'country', name: 'Nowhere' },
      { id: 'currency:euro', kind: 'country', slug: 'euro', name: 'Wrong kind' },
      { id: 'planet:mars', kind: 'planet', slug: 'mars', name: 'Mars' },
    ],
  }, null)!
  assert.deepEqual(mixed.items.map(({ id, kind }) => [id, kind]), [['QAA', 'company'], ['QAF', 'fund'], ['currency:euro', 'currency']])
  assert.deepEqual(listingsOnly(mixed.items).map(({ symbol }) => symbol), ['QAA', 'QAF'])
  assert.deepEqual(filterTickerIndexItems(listingsOnly(mixed.items), 'euro'), [])
  // The copy kept for the session reads back the same.
  assert.deepEqual(normalizeTickerIndexPayload(JSON.parse(JSON.stringify(mixed)), null)!.items, mixed.items)
  assert.deepEqual(getFeaturedIndexItems(mixed.items).map(({ id }) => id), ['currency:euro', 'QAF'])
})

/** The index as the site sends it, over what the backend answers to the question it is asked. */
const asSent = (answer: (asked: string | null) => Response, held?: string) =>
  withPagesBeingBuilt(new Request('https://example.com/api/tickers/index', held ? { headers: { 'if-none-match': held } } : {}), async (request) => answer(request.headers.get('if-none-match')))

test('the search lists every page that is being built, whether or not its kind already asks for figures', async () => {
  const body = await (await asSent(() => Response.json({ version: 'v', items: [{ id: 'QAA', kind: 'company', name: 'Qa A' }] }))).json()
  assert.equal(body.version, 'v')
  const { items } = normalizeTickerIndexPayload(body, null)!
  assert.equal(items.length, WITHOUT_FIGURES.length + 1)
  // One whose kind asks for figures keeps its row and its page until the backend lists it. Indicators have no drawn page.
  const pages = [...Object.entries(examplePages()).flatMap(([kind, drawn]) => Object.keys(drawn.pages).map((slug) => instrumentHref(kind as PageKind, slug))), '/economy/us-inflation', '/economy/euro-area-inflation', '/economy/us-unemployment', '/economy/euro-area-unemployment']
  assert.deepEqual(items.slice(1).map((item) => searchHref({ item })).sort(), pages.sort())
  // The row says so as it was sent, as the browser reads it, and as the reader's session keeps it.
  const kept = normalizeTickerIndexPayload(JSON.parse(JSON.stringify({ items })), null)!.items
  for (const rows of [items, kept]) assert.deepEqual(rows.filter((item) => item.beingBuilt).map(({ id }) => id), WITHOUT_FIGURES.map(({ id }) => id))
  // None of them is a listing, so no list that works with symbols takes one.
  for (const rows of [items, kept]) assert.deepEqual(listingsOnly(rows).map(({ symbol }) => symbol), ['QAA'])
  for (const [typed, id] of [['gold', 'commodity:gold'], ['high yield', 'credit:united-states'], ['portug', 'country:portugal'], ['s&p 500', 'index:sp-500'], ['treasuries', 'yields:united-states'], ['fed', 'central-bank:federal-reserve'], ['cpi', 'macro:us-inflation'], ['us unemployment', 'macro:us-unemployment'], ['jobless rate', 'macro:us-unemployment'], ['eurozone unemployment', 'macro:euro-area-unemployment'], ['desemprego', 'macro:euro-area-unemployment']])
    assert.equal(searchIndexItems(items, typed)[0]?.item.id, id, typed)
})

test('unemployment has the names of the catalogue, so its row says the same once the backend sends it', () => {
  // `instruments` of reference_series.json in finance-data-ops.
  const CATALOGUE = {
    'macro:us-unemployment': ['US unemployment', 'US unemployment rate', 'unemployment rate', 'United States unemployment', 'American unemployment', 'USA unemployment', 'US jobless rate', 'jobless rate', 'US joblessness'],
    'macro:euro-area-unemployment': ['Euro area unemployment', 'euro area unemployment rate', 'eurozone unemployment', 'eurozone unemployment rate', 'euro zone unemployment', 'euro area jobless rate', 'eurozone jobless rate'],
  }
  assert.deepEqual(Object.fromEntries(WITHOUT_FIGURES.filter(({ id }) => id.endsWith('-unemployment')).map(({ id, name, aliases }) => [id, [name, ...aliases]])), CATALOGUE)
})

test('a row the backend lists says «Being built» when its kind has no figures, and no other does', async () => {
  const sent = [{ id: 'QAA', kind: 'company', name: 'Qa A' }, { id: 'QAF', kind: 'fund', name: 'Qa Fund' }, ...(Object.keys(INSTRUMENT_KINDS) as InstrumentKind[]).filter((kind) => kind !== 'company' && kind !== 'fund').map((kind) => ({ id: `${kind}:qa`, kind, slug: 'qa', name: 'Qa' }))]
  const items = normalizeTickerIndexPayload(await (await asSent(() => Response.json({ items: sent }))).json(), null)!.items.slice(0, sent.length)
  assert.deepEqual(items.filter((item) => !item.beingBuilt).map(({ id }) => id).sort(), ['QAA', 'QAF', ...KINDS_READ.map((kind) => `${kind}:qa`)].sort())
})

test('the backend’s own row of a country takes the place of ours, and no longer says «Being built»', async () => {
  const { items } = await (await asSent(() => Response.json({ items: [{ id: 'country:portugal', kind: 'country', slug: 'portugal', name: 'Portugal' }] }))).json() as { items: { id: string; beingBuilt?: true }[] }
  assert.deepEqual(items.filter(({ id }) => id.startsWith('country:')).map(({ id, beingBuilt }) => [id, beingBuilt]), [['country:portugal', undefined], ['country:japan', true]])
})

test("the backend's own row wins over one of a page being built, and an error goes through as it came", async () => {
  const real = { id: 'commodity:gold', kind: 'commodity', slug: 'gold', code: null, name: 'Gold', line: 'Commodity', aliases: [], rank: 3 }
  const { items } = await (await asSent(() => Response.json({ items: [real] }))).json()
  assert.deepEqual(items.filter(({ id }: { id: string }) => id === 'commodity:gold'), [real])
  assert.equal(items.length, WITHOUT_FIGURES.length)
  const refused = Response.json({ error: 'backend_unreachable' }, { status: 502 })
  assert.equal(await asSent(() => refused), refused)
  assert.equal(await (await asSent(() => new Response('not json'))).text(), 'not json')
})

test('a reader who holds other rows of ours is sent the index again', async () => {
  const backend = (asked: string | null) => (asked === '"v"' ? new Response(null, { status: 304, headers: { etag: '"v"' } }) : Response.json({ items: [] }, { headers: { etag: '"v"' } }))
  const first = await asSent(backend), etag = first.headers.get('etag')!
  assert.equal(first.status, 200)
  assert.notEqual(etag, '"v"')
  const again = await asSent(backend, etag)
  assert.deepEqual([again.status, again.headers.get('etag'), await again.text()], [304, etag, ''])
  // The backend's own etag, from before the rows were added, and one with rows that have changed since.
  for (const held of ['"v"', '"v+00000000"']) assert.equal((await asSent(backend, held)).status, 200, held)
  assert.equal((await asSent((asked) => { assert.equal(asked, 'W/"v"'); return new Response(null, { status: 304 }) }, `W/${etag}`)).status, 304)
})

test('5,000 rows are ranked in under 8 ms per key at the 95th percentile', () => {
  const parts = 'ba ce di fo gu ha je ki lo mu na pe qui ro sa te vi wo xa ye zu tran lex cor bio tech gen star'.split(' ')
  let seed = 7
  const next = (n: number) => (seed = (seed * 16807) % 2147483647) % n
  const word = () => Array.from({ length: 2 + next(3) }, () => parts[next(parts.length)]).join('')
  const rows: SearchableRow[] = Array.from({ length: 5000 }, (_, i) => ({
    id: `X${i}`, kind: 'company', code: word().slice(0, 4).toUpperCase(), name: `${word()} ${word()} ${['Inc.', 'Group', 'Holdings plc'][i % 3]}`, exchange: 'NYSE', rank: i + 1,
  }))
  const prepared = prepare(rows)
  const typed = rows.filter((_, i) => i % 250 === 0).flatMap(({ name }) => Array.from({ length: Math.min(14, name.length) }, (_, n) => name.slice(0, n + 1)))
  // The best of ten passes for each key, so a busy machine does not fail the test;
  // nothing is kept between passes but the prepared index.
  const best = typed.map(() => Infinity)
  for (let pass = 0; pass < 10; pass += 1) {
    prepared.lookups.clear()
    typed.forEach((query, i) => {
      const from = performance.now()
      rankRows(prepared, query)
      best[i] = Math.min(best[i], performance.now() - from)
    })
  }
  const times = best.sort((a, b) => a - b)
  const p95 = times[Math.floor(times.length * 0.95)]
  assert.ok(p95 < 8, `p95 ${p95.toFixed(2)} ms over ${times.length} keys`)
})

/* The practice list: [kind, id, code, name, exchange, rank] of 1,629 real things. */
const NAMES = JSON.parse(readFileSync('tests/fixtures/search-names.json', 'utf8')) as Array<[string, string, string | null, string, string | null, number]>
const LISTED = NAMES.filter(([kind]) => kind === 'company' || kind === 'fund')
/* What the backend sends today: listings by code, with their kind and no rank or other names. */
const today = normalizeTickerIndexPayload({
  items: LISTED.map(([kind, id, , name, exchange]) => ({ id, kind, name, exchange, hasSignals: false })).sort((a, b) => (a.id < b.id ? -1 : 1)),
}, null)!.items
/* Every kind, with ranks. */
const every = normalizeTickerIndexPayload({
  items: NAMES.map(([kind, id, code, name, exchange, rank]) => ({ kind, id, slug: id.split(':')[1], code, name, exchange, rank })),
}, null)!.items
const SHAPES = [['today', today], ['every kind', every]] as const
const opens = (items: typeof today, query: string) => {
  const [top] = searchIndexItems(items, query)
  return top ? searchHref(top) : null
}

const idsIn = (items: typeof today, query: string) => searchIndexItems(items, query).map(({ item }) => item.id)

test('the full name of every company and fund opens its own first page', () => {
  // Two listings of Toyota share one name to the letter, so either may lead.
  const twins = new Set(['TM', '7203.T'])
  for (const [shape, items] of SHAPES) {
    const listed = new Set(items.map(({ id }) => id))
    const wrong = LISTED.flatMap(([, symbol, , name]) => {
      if (!listed.has(symbol)) return []
      const page = opens(items, name)
      const right = twins.has(symbol) ? [...twins] : [symbol]
      return right.some((code) => page === `/stocks/${encodeURIComponent(code)}`) ? [] : [`${shape}: "${name}" opens ${page}, not ${symbol}`]
    })
    assert.deepEqual(wrong, [])
  }
  // The index drops a symbol longer than ten characters; nothing else is missing.
  const kept = new Set(today.map(({ id }) => id))
  assert.ok(LISTED.every(([, symbol]) => kept.has(symbol) || symbol.length > 10))
})

test('searches that went wrong once open the right page on both shapes', () => {
  const both: Array<[string, string | null]> = [
    ['Apple Inc.', '/stocks/AAPL'], ['Apple Inc. (AAPL)', '/stocks/AAPL'], ['AAPL.US', '/stocks/AAPL'], ['NASDAQ:AAPL', '/stocks/AAPL'],
    ['Capital One', '/stocks/COF'], ['Realty Income', '/stocks/O'],
    ['eon', '/stocks/EOAN.DE'], ['e.on', '/stocks/EOAN.DE'], ['E.ON SE', '/stocks/EOAN.DE'],
    ['State Street SPDR S&P Bank ETF', '/stocks/KBE'], ['Alphabet Inc. Class A', '/stocks/GOOGL'], ['goog class c', '/stocks/GOOG'],
    ['micro', '/stocks/MSFT'], ['tsmc', '/stocks/TSM'], ['sales force', '/stocks/CRM'], ['energy t', '/stocks/ET'], ['space ex', '/stocks/SPCX'],
    ['aplle', '/stocks/AAPL'], ['tsela', '/stocks/TSLA'], ['nividia', '/stocks/NVDA'], ['mircosoft', '/stocks/MSFT'], ['addidas', '/stocks/ADS.DE'],
    ['luis vuitton', '/stocks/MC.PA'], ['microsoft earnings date', '/stocks/MSFT/events'], ['tesla stock today', '/stocks/TSLA'], ['maersk', '/stocks/MAERSK-B.CO'],
    ['openai', null], ['twitter', null], ['bosch', null], ['stripe', null], ['cars', null],
  ]
  for (const [shape, items] of SHAPES) for (const [query, page] of both) assert.equal(opens(items, query), page, `${shape}: ${query}`)

  for (const [query, page] of [['ON', '/stocks/ON'], ['msci world', '/stocks/URTH'], ['world', '/stocks/URTH'], ['bund', null]] as const) assert.equal(opens(today, query), page, query)
  assert.deepEqual(new Set(searchIndexItems(today, 's&p 500 ucits').map(({ item }) => item.id)), new Set(['CSPX.L', 'VUAA.DE', 'VUSA.AS']))

  for (const [query, page] of [
    ['dollar tr', '/stocks/DLTR'], ['saudi ar', '/stocks/2222.SR'], ['novo-b', '/stocks/NVO'], ['solar', '/stocks/SEDG'], ['bund', '/yields/de'],
    ['gold price today', '/commodities/gold'], ['how much is gold today', '/commodities/gold'], ['price of gold', '/commodities/gold'],
    ['ouro hoje', '/commodities/gold'], ['preço do ouro hoje', '/commodities/gold'], ['eurusd', '/currencies/eur?currency=USD'],
  ] as const) assert.equal(opens(every, query), page, query)
  const [dividend] = searchIndexItems(every, 'best dividend etf')
  assert.equal(dividend.item.kind, 'fund')
  // The local code of a listing in the list opens that listing.
  assert.equal(first('novo-b'), 'NOVO-B.CO')
})

/** Each search and the page it opens (null: nothing found), on the shapes named. */
const checkPages = (shapes: ReadonlyArray<readonly [string, typeof today]>, pages: ReadonlyArray<readonly [string, string | null]>) => {
  for (const [shape, items] of shapes) for (const [query, page] of pages) assert.equal(opens(items, query), page, `${shape}: ${query}`)
}
const EVERY = SHAPES.slice(1)

test('a half-typed everyday word finds the thing before a company of that name', () => {
  checkPages(EVERY, [
    ['petrol', '/commodities/wti'], ['petroleu', '/commodities/wti'], ['gas', '/commodities/natgas'], ['our', '/commodities/gold'], ['platin', '/commodities/platinum'],
    ['dola', '/currencies/usd'], ['peso', '/currencies/mxn'], ['franc', '/currencies/chf'], ['krona', '/currencies/sek'], ['sterl', '/currencies/gbp'],
  ])
  for (const query of ['petrol', 'gas']) assert.equal(searchIndexItems(every, query)[1].item.id, 'commodity:gasoline', query)
  // Half of a brand does not beat the company whose own name begins so.
  assert.equal(opens(today, 'cad'), '/stocks/CDNS')
})

test('a question with several extra words finds its subject and the tab that answers it', () => {
  checkPages(SHAPES, [
    ['pfizer free cash flow', '/stocks/PFE/financials'], ['costco net income', '/stocks/COST/financials'], ['who owns ford', '/stocks/F/ownership'],
    ['quem controla a galp', '/stocks/GALP.LS/ownership'], ['visa market cap', '/stocks/V/valuation'], ['when does boeing report results', '/stocks/BA/events'],
    ['nestle dividendo 2027', '/stocks/NESN.SW/fundamentals'], ['nvidea earnings date', '/stocks/NVDA/events'], ['netflix password sharing', '/stocks/NFLX'],
  ])
  checkPages(EVERY, [
    ['next ecb meeting', '/economy/ea-depositrate'], ['gold price per ounce', '/commodities/gold'], ['gdp per capita', '/economy/us-gdp'], ['us trade balance', '/countries/us/debt-trade'], ['portugal mortgage', '/countries/pt/property'], ['casas em portugal', '/countries/pt/property'], ['us housing', '/countries/us/property'], ['cost of living portugal', '/countries/pt/cost-of-living'], ['custo de vida em portugal', '/countries/pt/cost-of-living'], ['portugal electricity', '/countries/pt/cost-of-living'], ['portugal gas', '/countries/pt/cost-of-living'], ['price level portugal', '/countries/pt/cost-of-living'], ['portugal price level', '/countries/pt/cost-of-living'], ['gas portugal', '/countries/pt/cost-of-living'],
    ['gas price portugal', '/countries/pt/cost-of-living'], ['us price level', '/countries/us/cost-of-living'],
    // A cost by itself is a fund's, and gas is a commodity.
    ['cost of debt portugal', '/countries/pt'], ['portugal fees', '/countries/pt'], ['gas', '/commodities/natgas'], ['oil gas stocks', '/stocks/XOP'], ['us gas price', '/stocks/UNG'],
    ['ienes para euros', '/currencies/jpy?currency=EUR'], ['libras em reais', '/currencies/gbp?currency=BRL'],
  ])
  const both = searchIndexItems(every, 'visa or mastercard').map(({ item }) => item.id)
  assert.deepEqual(new Set(both), new Set(['V', 'MA']))
})

test('a question whose subject is not in the index finds nothing', () => {
  checkPages(SHAPES, [['new york times', null], ['new jersey devils', null], ['best buy earnings date', null], ['who owns', null], ['real estate agent', null], ['red bull net income', null]])
  // Without its number it would be another thing.
  assert.equal(opens(today, 's&p 500 pe ratio'), null)
})

test('a slip or a piece of a word never makes another word', () => {
  checkPages(SHAPES, [
    // Another first letter, a changed letter, a translation or another name a letter away.
    ['roof', null], ['coat', null], ['garden', null], ['spice', null], ['crime', null], ['livro', null], ['carne', null], ['porta', null], ['horse', null],
    // Letters inside a word, where no part of a name begins or ends; two words are never looked for inside others.
    ['road', null], ['rice', null], ['tempo', null], ['luxo', null], ['pao', null],
    // The slips people make still work, short words too.
    ['intil', '/stocks/INTC'], ['nkie', '/stocks/NKE'], ['bvidia', '/stocks/NVDA'], ['wells fergo', '/stocks/WFC'],
    // The last part of a compound name.
    ['flix', '/stocks/NFLX'], ['zeneca', '/stocks/AZN'], ['stone', '/stocks/BX'],
    // The article of a French name is a word of its own.
    ['air liquide', '/stocks/AI.PA'], ["l'oreal", '/stocks/OR.PA'], ['oreal', '/stocks/OR.PA'], ['loreal', '/stocks/OR.PA'],
  ])
  assert.equal(opens(today, 'house loans'), null)
  for (const [, items] of SHAPES) assert.match(opens(items, 'gogle')!, /^\/stocks\/GOOGL?$/)
})

test('a word that names the kind counts when the words around it add nothing', () => {
  for (const query of ['best uranium etf', 'top semiconductor etfs', 'melhor etf ouro', 'best bond etf', 'best currency etf']) {
    assert.equal(searchIndexItems(every, query)[0].item.kind, 'fund', query)
  }
  checkPages(EVERY, [['swiss currency', '/currencies/chf'], ['top crypto', '/crypto/btc']])
  checkPages(SHAPES, [['best etf', null], ['best stock', null]])
})

test('a code typed in full beats a weaker name and is always among the first three', () => {
  // Names equal to the code only without "Holding", "Limited" or "Class A", and local codes of other markets.
  for (const code of ['ON', 'FOX', 'TSCO', 'SU', 'DTE', 'COR', 'SLB']) assert.equal(idsIn(every, code)[0], code)
  // A whole name or a country far more wanted may come first.
  assert.equal(opens(every, 'GOLD'), '/commodities/gold')
  for (const [shape, items] of SHAPES) {
    const low = LISTED.flatMap(([, symbol]) => {
      const place = idsIn(items, symbol).indexOf(symbol)
      return items.some(({ id }) => id === symbol) && (place < 0 || place > 2) ? [`${shape}: ${symbol} is ${place + 1}`] : []
    })
    assert.deepEqual(low, [])
  }
})

test('rows that score the same are listed by code', () => {
  const { items } = normalizeTickerIndexPayload({ items: [{ id: 'QAB', name: 'Qa Beta' }, { id: 'QAC', name: 'Qa Gamma Longer' }, { id: 'QAA', name: 'Qa Alpha Group' }] }, null)!
  assert.deepEqual(searchIndexItems(items, 'qa').map(({ item }) => item.id), ['QAA', 'QAB', 'QAC'])
})

test('a malformed code leaves the search working', () => {
  const { items } = normalizeTickerIndexPayload({ items: [
    { id: 'AAPL', kind: 'company', name: 'Apple Inc.' },
    { id: 'currency:usdc', kind: 'currency', slug: 'usdc', code: 'USDC', name: 'Not a currency code' },
    { id: 'country:euro', kind: 'country', slug: 'euro', code: 'EURO', name: 'Not a country code' },
  ] }, null)!
  assert.equal(opens(items, 'apple'), '/stocks/AAPL')
  assert.equal(opens(items, 'not a currency'), '/currencies/usdc')
})

test('a listing is a listing whatever its kind, and any other kind needs a page here', () => {
  const { items } = normalizeTickerIndexPayload({ items: [
    { id: 'QAA', kind: 'company', name: 'Qa A' },
    { id: 'QAX', kind: 'trust', name: 'Qa X' },
    { id: 'planet:mars', kind: 'planet', slug: 'mars', name: 'Mars' },
    { id: 'toString:a', kind: 'toString', slug: 'a', name: 'A' },
    { id: 'fund:a', kind: 'fund', slug: 'a', name: 'A' },
    { id: 'central-bank:ecb', kind: 'central-bank', slug: 'ecb', code: 'ECB', name: 'European Central Bank' },
  ] }, null)!
  assert.deepEqual(items.map(({ id, kind }) => [id, kind]), [['QAA', 'company'], ['QAX', 'unclassified'], ['central-bank:ecb', 'central-bank']])
  assert.deepEqual(listingsOnly(items).map(({ id }) => id), ['QAA', 'QAX'])
})

test('a listing the registry does not classify is found and opened, and its row does not say what it is', () => {
  const { items } = normalizeTickerIndexPayload({ items: [{ id: 'QAU', kind: 'unclassified', code: 'QAU', name: 'Qa Unknown Trust', exchange: 'NYSE', hasSignals: false }] }, null)!
  assert.deepEqual([items[0].kind, items[0].line], ['unclassified', undefined])
  assert.equal(opens(items, 'qa unknown'), '/stocks/QAU')
  assert.equal(opens(items, 'qau financials'), '/stocks/QAU/financials')
})

test('a registry row of another kind reaches the search and opens its page, with no code for that kind', async () => {
  // As GET /v1/instruments/index sends them: tests/test_instrument_index.py in finance-backend has the same two rows.
  const sent = [
    { id: 'currency:qa-crown', kind: 'currency', slug: 'qa-crown', name: 'Qa crown', aliases: ['QAK'] },
    { id: 'macro:qa-prices', kind: 'macro', slug: 'qa-prices', name: 'Qa prices' },
  ]
  const { items } = normalizeTickerIndexPayload(await (await asSent(() => Response.json({ items: sent }))).json(), null)!
  for (const [typed, href] of [['qa crown', '/currencies/qa-crown'], ['qak', '/currencies/qa-crown'], ['qa prices', '/economy/qa-prices'], ['qa crown rates', '/currencies/qa-crown/rates']]) {
    assert.equal(opens(items, typed), href, typed)
  }
  assert.ok(!listingsOnly(items).some(({ id }) => id.includes(':')))
})

test('a word names a kind or a topic, never both', () => {
  const topics = Object.values(TOPICS).flatMap(({ words }) => [...words])
  assert.deepEqual(topics.filter((word) => Object.hasOwn(KIND_WORDS, word)), [])
})

test('the list is made ready in slices, and a key typed early gets the same answer', async () => {
  const rows = every.map((item) => ({ ...item }))
  const steps = prepareSteps(rows)
  let pauses = 0
  while (!steps.next().done) pauses += 1
  assert.ok(pauses > 50, `${pauses} pauses`)

  const early = every.slice()
  const stop = prepareSearchSoon(early)
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.deepEqual(searchIndexItems(early, 'apple').map(({ item }) => item.id), searchIndexItems(every, 'apple').map(({ item }) => item.id))
  stop()
})
