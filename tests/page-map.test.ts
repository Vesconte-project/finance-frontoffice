import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { destinationById, destinationHref, findDestinations, namedDestination } from '../lib/destinations'
import { companyHref } from '../lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { FALLS_TITLE, RETURNS_TITLE } from '../lib/instruments/times'
import { DESTINATIONS, placeOn } from '../lib/page-map'

// Compiled into .test-build/tests, so the sources are two levels up.
const root = join(__dirname, '..', '..')
const source = (path: string) => readFileSync(join(root, path), 'utf8')

/** Where each company tab draws its chapters. */
const TAB_SOURCES: Record<string, string[]> = {
  overview: ['StockOverviewClient.tsx', 'TechnicalsChapter.tsx', 'SuspendedStockHistory.tsx', 'CurrencyStory.tsx', 'lifecycle'],
  fundamentals: ['StockFundamentalsResearch.tsx', 'fundamentals'],
  financials: ['StockFinancialsResearch.tsx', 'financials'],
  valuation: ['StockValuationResearch.tsx', 'valuation'],
  signals: ['signals'],
  rankings: ['StockRankingsResearch.tsx'],
  events: ['StockEventsResearch.tsx', 'events'],
  relationships: ['../atlas/CompanyAtlasPlace.tsx', '../../components/instruments/pages/company-relationships.tsx'],
  business: ['StockBusinessResearch.tsx', 'WhatItDependsOn.tsx'],
  ownership: ['StockOwnershipResearch.tsx', 'ownership'],
  'ai-research': ['StockAiResearch.tsx', 'ai'],
  methodology: ['StockMethodologyResearch.tsx'],
}

const ofCompany = DESTINATIONS.filter(({ kinds }) => kinds.includes('equity')), ofFund = DESTINATIONS.filter(({ kinds }) => kinds.includes('fund'))

/** Chapters no destination leads to, and why. A chapter that gets its data moves to the map. */
const LEFT_OUT: Record<string, string> = {
  'overview.since-last-visit': 'Being built',
  'overview.questions': 'Being built',
  'overview.fundamentals': 'a summary of the Fundamentals tab',
  'overview.relationships': 'a summary of the Relationships tab',
  'overview.currency': 'only with a display currency',
  'overview.price-history': 'a paused listing: overview.price leads to it',
  'valuation.peers': 'Being built',
  'signals.signal-timeline': 'Signals are not published',
  'relationships.atlas-region': 'only signed in; related-companies is there for everyone',
  'business.depends-on': 'only for a company whose annual report was read',
  'ai-research.ask': 'Being built',
  'ai-research.brief': 'Being built',
}

function sources(tab: string): string {
  return TAB_SOURCES[tab]!.map((entry) => {
    const path = join('components/stocks', entry)
    if (path.endsWith('.tsx')) return source(path)
    return readdirSync(join(root, path)).filter((file) => file.endsWith('.tsx')).map((file) => source(join(path, file))).join('\n')
  }).join('\n')
}

/** The places in a tab's code: its chapters, and the two blocks that carry a plain id. */
function chaptersOf(tab: string): Map<string, string | null> {
  const code = sources(tab)
  const found = new Map<string, string | null>()
  for (const [, id, rest] of code.matchAll(/<ResearchChapter\s+id="([^"]+)"\s*([^>]*)/g)) {
    found.set(id!, rest!.match(/^label="([^"]+)"/)?.[1] ?? found.get(id!) ?? null)
  }
  // Two blocks that every kind of page has, each with its own title.
  for (const [, block, id] of code.matchAll(/<(Falls|Returns)Block [^>]*chapter="([^"]+)"/g)) found.set(id!, block === 'Falls' ? FALLS_TITLE : RETURNS_TITLE)
  for (const id of ['price', 'next-event']) if (new RegExp(`<(div|section) id="${id}"`).test(code)) found.set(id, null)
  return found
}

test('the map holds exactly the chapters the company tabs draw, besides the named ones left out', () => {
  const drawn = Object.keys(TAB_SOURCES).flatMap((tab) => [...chaptersOf(tab).keys()].map((id) => `${tab}.${id}`)).sort()
  const known = [...ofCompany.map(({ tab, chapter }) => `${tab}.${chapter}`), ...Object.keys(LEFT_OUT)].sort()
  assert.deepEqual(known, drawn)
  // Every chapter in the company code belongs to a tab above.
  const all = readdirSync(join(root, 'components/stocks'), { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx') && /<ResearchChapter\b/.test(source(join('components/stocks', file))))
  for (const file of all) {
    if (file === 'research/ResearchChapter.tsx') continue
    assert.ok(Object.values(TAB_SOURCES).flat().some((entry) => file === entry || file.startsWith(`${entry}/`)), `${file} belongs to no tab`)
  }
})

test('a destination is called what its chapter is called', () => {
  // Labels the page writes differently for each company, and two names that say more out of context.
  const own = new Set(['overview.price', 'events.next-event', 'rankings.standings', 'methodology.evidence', 'methodology.relationships', 'relationships.related-companies'])
  for (const { id, tab, chapter, label } of ofCompany) if (!own.has(id)) assert.equal(chaptersOf(tab).get(chapter), label, id)
})

test('every destination is on a company tab, under the tab\'s own address', () => {
  for (const { tab } of ofCompany) {
    assert.ok(companyTabs(false).some(({ key }) => key === tab), tab)
    assert.equal(companyHref('QAS', tab), `/stocks/QAS${tab === 'overview' ? '' : `/${tab}`}`)
  }
})

test('every place of a fund is on a tab of its page, which has it', () => {
  const code = ['overview', 'holdings', 'exposure', 'returns', 'income'].map((tab) => source(`components/instruments/blocks/fund-${tab}.tsx`)).join('\n') + ['FundParts', 'FundPrices', 'FundGrowth'].map((file) => { try { return source(`components/instruments/fund/${file}.tsx`) } catch { return '' } }).join('\n')
  for (const destination of ofFund) {
    const { tab, chapter } = placeOn(destination, 'fund')
    assert.ok(INSTRUMENT_KINDS.fund.tabs.some(({ key }) => key === tab), destination.id)
    assert.equal(destinationHref('spy', destination, 'fund'), `/funds/SPY${tab === 'overview' ? '' : `/${tab}`}#${chapter}`)
    assert.match(code, new RegExp(`(?:id[:=] ?|chapter=|ids=\\{\\[.*)['"]${chapter}['"]`), `${destination.id}: ${chapter}`)
  }
  assert.ok(ofFund.length > 10)
})

test('a published id stays: links in other systems carry it', () => {
  const ids = DESTINATIONS.map(({ id }) => id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of [
    'overview.price', 'overview.technicals', 'fundamentals.revenue', 'fundamentals.operating-margin', 'fundamentals.cash-and-debt',
    'fundamentals.free-cash-flow', 'fundamentals.dividends', 'fundamentals.portfolio', 'fundamentals.exposure', 'fundamentals.distributions',
    'fundamentals.risk', 'financials.sales-flow', 'financials.fund-financials', 'valuation.multiples', 'valuation.price-assumes',
    'rankings.standings', 'events.timeline', 'events.next-event', 'events.reported-against-estimate', 'events.falls', 'events.returns', 'events.documents',
    'relationships.related-companies', 'business.how-it-works', 'business.what-it-holds', 'business.exposure', 'business.distributions-risk',
    'ownership.who-owns', 'ownership.insiders', 'ownership.buybacks', 'ownership.shares-outstanding', 'ownership.price-pays-for', 'ownership.price-got-here',
    'methodology.evidence', 'methodology.relationships', 'methodology.data', 'methodology.coverage', 'methodology.limits', 'methodology.assets',
    'methodology.disclosures',
  ]) assert.ok(destinationById(id), id)
  assert.equal(destinationById('overview.nowhere'), null)
})

test('the address of a place is its tab and its chapter', () => {
  const at = (id: string) => destinationById(id)!
  assert.equal(destinationHref('aapl', at('valuation.multiples')), '/stocks/AAPL/valuation#multiples')
  assert.equal(destinationHref('BRK.B', at('overview.price')), '/stocks/BRK.B#price')
  assert.equal(destinationHref('A/B', at('fundamentals.revenue')), '/stocks/A%2FB/fundamentals#revenue')
})

const first = (query: string, kind: 'equity' | 'fund' | null = 'equity') => findDestinations(query, kind)[0]?.id ?? null

test('every label and topic leads first to its own destination', () => {
  for (const { id, kinds, label, topics } of DESTINATIONS) for (const kind of kinds) for (const words of [label, ...topics]) assert.equal(first(words, kind), id, `${kind}: ${words}`)
})

test('the search forgives case, accents, plurals, small typos and a question around the subject', () => {
  for (const [query, id] of [
    ['margin', 'fundamentals.operating-margin'], ['MARGINS', 'fundamentals.operating-margin'], ['operatng margin', 'fundamentals.operating-margin'],
    ['debt', 'fundamentals.cash-and-debt'], ['dbet', 'fundamentals.cash-and-debt'], ['Why did its debt rise?', 'fundamentals.cash-and-debt'],
    ['who owns it', 'ownership.who-owns'], ['is it expensive', 'valuation.multiples'], ['pe', 'valuation.multiples'], ['P / E', 'valuation.multiples'],
    ['Révenue', 'fundamentals.revenue'], ['Évents', 'events.timeline'], ['margns', 'fundamentals.operating-margin'], ['revnue', 'fundamentals.revenue'], ['reven', 'fundamentals.revenue'], ['revenue 2024', 'fundamentals.revenue'],
    ['salles', 'fundamentals.revenue'], ['debtt', 'fundamentals.cash-and-debt'], ['shareholdrs', 'ownership.who-owns'],
    ['dividens', 'fundamentals.dividends'], ['10k', 'events.documents'], ['what does it do?', 'business.how-it-works'],
  ] as const) assert.equal(first(query), id, query)
  // The slip is between whole words: the beginning of a longer one does not count.
  for (const [query, places] of [['reaport', ['events.next-event', 'events.documents']], ['prfoit', ['financials.sales-flow', 'fundamentals.operating-margin']], ['owneris', []]] as const) {
    assert.deepEqual(findDestinations(query, 'equity').map(({ id }) => id), places, query)
  }
})

test('ordinary words lead to their place, or to none when no chapter shows them', () => {
  const company: Record<string, string> = {
    '': 'safe, is it safe, store, stake, scale, coast, interest coverage, return on equity, price to book, market share, user growth, roe, ceo, news, should i sell, fair price, undervalued, oversold, overbought, uptrend',
    'overview.price': 'stock price today, current price, market capitalization, how big is the company, 1 year return',
    'fundamentals.revenue': 'growth rate, sales last year, revenue by year',
    'fundamentals.operating-margin': 'is it making money, is it losing money',
    'fundamentals.cash-and-debt': 'equity, debt to equity, long term debt, how much cash does it have, does it have debt',
    'fundamentals.free-cash-flow': 'free cashflow, cash flow statement',
    'fundamentals.dividends': 'dividend growth, dividend history, yeild',
    'financials.sales-flow': 'spending, r&d spending, how much does it spend on research, tax rate, net profit',
    'valuation.multiples': 'is it overpriced, pe ratio, valuaton',
    'valuation.price-assumes': 'intrinsic value, what is it worth',
    'overview.technicals': 'rsi, macd, adx, averages, key readings, differences, usual range, 50 day moving average, technical analysis',
    'rankings.standings': 'how is it ranked',
    'events.timeline': 'when is the dividend, stock splits',
    'events.next-event': 'when are earnings, when does it report earnings, upcoming earnings',
    'events.reported-against-estimate': 'eps growth, what do analysts say, did it beat earnings, earnigns',
    'events.documents': 'sec, latest filings',
    'relationships.related-companies': 'similar stock, similar stocks, related stocks, peers, competitors, competition',
    'business.how-it-works': 'how does it make money, what does it do, how many employees',
    'ownership.who-owns': 'insiders, largest shareholders',
    'ownership.insiders': 'insider trading, insider buying, are insiders selling',
    'ownership.buybacks': 'is it buying back shares',
    'ownership.shares-outstanding': 'how many shares',
    'ownership.price-got-here': 'why is it falling, why did it drop, why did the price go up',
  }
  const fund: Record<string, string> = {
    '': 'safe, r&d spending, tracking error',
    'fundamentals.portfolio': 'aum, nav, net asset value, assets under management',
    'fundamentals.risk': 'how much does it cost, management fee, how risky is it, max drawdown',
    'fundamentals.exposure': 'is it diversified, countries',
    'fundamentals.distributions': 'does it pay dividends, distribution yield',
    'business.what-it-holds': 'what is in it, biggest positions, how many holdings',
    'business.exposure': 'allocation, sector breakdown',
    'events.timeline': 'when does it pay',
    'relationships.related-companies': 'similar funds',
  }
  for (const [kind, table] of [['equity', company], ['fund', fund]] as const) {
    for (const [id, queries] of Object.entries(table)) for (const query of queries.split(', ')) assert.equal(first(query, kind), id || null, `${kind}: ${query}`)
  }
})

test('words that name no place find nothing', () => {
  for (const query of ['', ' ', '?', 'a', 'pizza', 'hello', 'asdf', 'what is it', 'what', 'who', '2024', 'should i buy', 'buy crypto', 'price of pizza in rome', 'tell me a joke', 'best stock', '<script>', '収益']) {
    assert.deepEqual(findDestinations(query, 'equity'), [], query)
  }
})

test('only places the company on the page has are offered', () => {
  assert.equal(first('margin', 'fund'), null)
  assert.equal(first('holdings', 'equity'), null)
  assert.equal(first('dividends', 'fund'), 'fundamentals.distributions')
  // Until the kind is known, what either kind has.
  assert.equal(first('margin', null), 'fundamentals.operating-margin')
  assert.equal(first('holdings', null), 'business.what-it-holds')
  assert.equal(first('valuation', null), 'valuation.multiples')
  assert.equal(namedDestination('margin', null)?.id, 'fundamentals.operating-margin')
})

test('the same words give the same list, best first, no longer than asked', () => {
  const list = findDestinations('price', 'equity', 3).map(({ id }) => id)
  assert.equal(list.length, 3)
  assert.equal(list[0], 'overview.price')
  assert.deepEqual(findDestinations('price', 'equity', 3).map(({ id }) => id), list)
})

test('Enter goes to a place only when the text names it and nothing else', () => {
  const company = { ticker: 'QAS', name: 'Qa Short Inc.' }
  const named = (text: string) => namedDestination(text, 'equity', company)?.id ?? null
  const places: [string, string][] = [
    ['margin', 'fundamentals.operating-margin'], ['Margins', 'fundamentals.operating-margin'], ['operating margin', 'fundamentals.operating-margin'],
    ['margns', 'fundamentals.operating-margin'], ['operating mar', 'fundamentals.operating-margin'], ['debt', 'fundamentals.cash-and-debt'],
    ['net debt', 'fundamentals.cash-and-debt'], ['revenue', 'fundamentals.revenue'], ['reven', 'fundamentals.revenue'], ['revenue 2024', 'fundamentals.revenue'],
    ['latest revenue', 'fundamentals.revenue'], ['QAS margin', 'fundamentals.operating-margin'], ['qa short dividends', 'fundamentals.dividends'],
    ['dividend yield', 'fundamentals.dividends'], ['free cash flow', 'fundamentals.free-cash-flow'], ['fcf', 'fundamentals.free-cash-flow'],
    ['P/E', 'valuation.multiples'], ['pe', 'valuation.multiples'], ['valuation', 'valuation.multiples'], ['open valuation', 'valuation.multiples'],
    ['the multiples', 'valuation.multiples'], ['price', 'overview.price'], ['price chart', 'overview.price'], ['show me the price', 'overview.price'],
    ['10-K', 'events.documents'], ['filings', 'events.documents'], ['earnings date', 'events.next-event'], ['analysts', 'events.reported-against-estimate'],
    ['shareholders', 'ownership.who-owns'], ['buybacks', 'ownership.buybacks'], ['rankings tab', 'rankings.standings'], ['rsi', 'overview.technicals'],
    // A name that opens like a question, typed from its start.
    ['What the price ass', 'valuation.price-assumes'], ['Who owns the shares', 'ownership.who-owns'], ['how the business', 'business.how-it-works'],
  ]
  for (const [text, id] of places) assert.equal(named(text), id, text)
  const questions = [
    'why did margins fall last year?', 'why did margins fall', 'Why did the price fall', 'margin?', 'is it growing', 'is it expensive', 'Is the debt a problem?',
    'how much debt does it have', 'what was revenue in 2024', 'what does it do', 'who owns it', 'does it pay a dividend', 'can it cover its debt', 'compare margins with Apple',
    'explain the operating margin', 'tell me about the dividend', 'margins fell last year', 'margin versus competitors', 'revenue growth drivers in Europe',
    'debt covenants', 'should I worry about dilution', 'summarize the last quarter', 'the dividend looks risky', 'revenue and profit since the merger', 'explain the filings to me',
    'when are the next results', 'which segment sells most', 'price of oil', '¿por qué bajó el margen?', 'and why margins', 'debt maturity after refinancing in 2027',
  ]
  for (const text of questions) assert.equal(named(text), null, text)
  for (const text of ['', '  ', 'QAS', 'pizza', 'latest', '2024', 'hello', 'x'.repeat(5000)]) assert.equal(named(text), null, text.slice(0, 20))
  assert.ok(places.length + questions.length >= 40)
  // Only places this kind of company has.
  assert.equal(namedDestination('margin', 'fund'), null)
  assert.equal(namedDestination('holdings', 'fund')?.id, 'business.what-it-holds')
})

test('of equal matches the section whose name begins with the letters comes first, and two letters read only the names on view', () => {
  const labels = (query: string) => findDestinations(query, 'equity').map(({ label }) => label)
  assert.equal(labels('ca')[0], 'Cash and debt')
  assert.equal(labels('de')[0], 'Cash and debt')
  assert.equal(labels('di')[0], 'Dividends')
  assert.equal(labels('pr')[0], 'Price')
  for (const query of ['ca', 'de', 'di', 'pr', 'ma']) {
    for (const label of labels(query)) assert.ok(label.toLowerCase().split(/[^a-z]+/).some((word) => word.startsWith(query)), `${query}: ${label}`)
  }
  // A whole word of two letters is still that word.
  assert.equal(labels('pe')[0], 'Multiples over time')
})
