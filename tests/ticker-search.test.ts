import assert from 'node:assert/strict'
import test from 'node:test'
import { RECENT_TICKERS_SAVED_KEY, RECENT_TICKERS_STORAGE_KEY, readRecentTickers, writeRecentTickers } from '../lib/recent-tickers'
import {
  filterTickerIndexItems,
  isAllCapitals,
  readOwnLogoPath,
  listingsOnly,
  normalizeTickerIndexPayload,
  tickerEntityDisplayName,
  tickerEntitySiblingListings,
  tickerIndexItemToSearchResult,
} from '../lib/ticker-search'
import { tickerMark } from '../lib/ticker-mark'

const payload = {
  items: [
    { id: 'GME', kind: 'company', name: 'GameStop Corp.', exchange: null, hasSignals: false },
    { id: 'ABNB', kind: 'company', name: 'Airbnb, Inc.', exchange: 'NASDAQ', hasSignals: false },
    { id: 'AF.PA', kind: 'company', name: 'Air France-KLM SA', exchange: 'PAR', hasSignals: false },
    { id: 'BCP.LS', kind: 'company', name: 'Banco Comercial Portugues, S.A.', exchange: 'Euronext Lisbon', hasSignals: false },
  ],
}

function symbolsFor(query: string): string[] {
  const index = normalizeTickerIndexPayload(payload, null)
  assert.ok(index)
  return filterTickerIndexItems(listingsOnly(index.items), query, 8).map((item) => item.symbol)
}

test('the id of a listing is its symbol', () => {
  const index = normalizeTickerIndexPayload(payload, null)

  assert.ok(index)
  assert.deepEqual(
    listingsOnly(index.items).map((item) => item.symbol),
    ['GME', 'ABNB', 'AF.PA', 'BCP.LS']
  )
})

test('autocomplete matches ticker prefixes and exact tickers', () => {
  assert.deepEqual(symbolsFor('gm'), ['GME'])
  assert.deepEqual(symbolsFor('gme'), ['GME'])
  assert.equal(symbolsFor('af')[0], 'AF.PA')
})

test('autocomplete matches company names with punctuation and spacing tolerance', () => {
  assert.deepEqual(symbolsFor('gamestop'), ['GME'])
  assert.deepEqual(symbolsFor('game stop'), ['GME'])
  assert.ok(symbolsFor('air').includes('ABNB'))
  assert.ok(symbolsFor('air').includes('AF.PA'))
  assert.deepEqual(symbolsFor('airbnb'), ['ABNB'])
  assert.deepEqual(symbolsFor('air france'), ['AF.PA'])
})

test('autocomplete matches exchanges from the local index', () => {
  assert.ok(symbolsFor('lisbon').includes('BCP.LS'))
  assert.ok(symbolsFor('euronext').includes('BCP.LS'))
})

const entityPayload = {
  items: [
    {
      id: 'SAP', kind: 'company',
      name: 'SAP SE',
      exchange: 'NYSE',
      hasSignals: true,
      entity_id: 'ent-sap',
      lei: '529900D6BF99LW9R2E68',
      legal_name: 'SAP SE',
      sibling_symbols: ['SAP', 'SAP.DE'],
    },
    {
      id: 'NOVO-B.CO', kind: 'company',
      name: 'Novo Nordisk A/S',
      exchange: 'CPH',
      hasSignals: false,
      entity_id: 'ent-novo',
      legal_name: 'Novo Nordisk A/S',
      sibling_symbols: ['NVO', 'NOVO-B.CO'],
    },
    {
      id: 'GOOG', kind: 'company',
      name: 'Alphabet Inc.',
      exchange: 'NASDAQ',
      hasSignals: true,
      entity_id: 'ent-alphabet',
      legal_name: 'Alphabet Inc.',
      sibling_symbols: ['GOOG', 'GOOGL'],
    },
    { id: '005930.KS', kind: 'company', name: 'Samsung Electronics Co., Ltd.', exchange: 'KRX', hasSignals: false },
    { id: 'NOK', kind: 'company', name: 'Nokia Oyj', exchange: 'NYSE', hasSignals: false },
  ],
}

function entityItems() {
  const index = normalizeTickerIndexPayload(entityPayload, null)
  assert.ok(index)
  return listingsOnly(index.items)
}

test('collapsed entity rows expose optional entity fields', () => {
  const [sap] = entityItems()

  assert.equal(sap.symbol, 'SAP')
  assert.equal(sap.entityId, 'ent-sap')
  assert.equal(sap.lei, '529900D6BF99LW9R2E68')
  assert.equal(sap.legalName, 'SAP SE')
  assert.deepEqual(sap.siblingSymbols, ['SAP', 'SAP.DE'])
})

test('rows without entity fields keep the legacy shape', () => {
  const items = entityItems()
  const nokia = items.find((item) => item.symbol === 'NOK')
  const samsung = items.find((item) => item.symbol === '005930.KS')

  for (const item of [nokia, samsung]) {
    assert.ok(item)
    assert.equal('entityId' in item, false)
    assert.equal('lei' in item, false)
    assert.equal('legalName' in item, false)
    assert.equal('siblingSymbols' in item, false)
    assert.equal(tickerEntitySiblingListings(item), null)
    assert.equal(tickerEntityDisplayName(item), item.name)
  }

  const legacyResult = tickerIndexItemToSearchResult(nokia!)
  assert.deepEqual(legacyResult, {
    symbol: 'NOK',
    name: 'Nokia Oyj',
    exchange: 'NYSE',
    hasSignals: false,
    readiness: null,
    convictionPct: null,
    tone: null,
    signalDate: null,
    scorecard: null,
  })
})

test('search results carry entity fields through to display helpers', () => {
  const items = entityItems()
  const results = filterTickerIndexItems(items, 'sap', 8)

  assert.equal(results.length, 1)
  const [sap] = results
  assert.equal(sap.symbol, 'SAP')
  assert.equal(tickerEntityDisplayName(sap), 'SAP SE')
  assert.deepEqual(tickerEntitySiblingListings(sap), ['SAP', 'SAP.DE'])
})

test('the listing name is shown before a capitalised legal name', () => {
  const listed = { symbol: 'NOVO-B.CO', name: 'Novo Nordisk A/S', legalName: 'NOVO NORDISK A/S' }
  assert.equal(tickerEntityDisplayName(listed), 'Novo Nordisk A/S')
  // The index names a listing by its symbol when it has no name: the legal name is better than that.
  const unnamed = { symbol: 'NOVO-B.CO', name: 'NOVO-B.CO', legalName: 'Novo Nordisk A/S' }
  assert.equal(tickerEntityDisplayName(unnamed), 'Novo Nordisk A/S')
  assert.equal(tickerEntityDisplayName({ symbol: 'QAS', name: 'QAS' }), 'QAS')
})

test('sibling symbols match the collapsed row in search', () => {
  const items = entityItems()

  assert.deepEqual(filterTickerIndexItems(items, 'sap.de', 8).map((item) => item.symbol), ['SAP'])
  assert.deepEqual(filterTickerIndexItems(items, 'googl', 8).map((item) => item.symbol), ['GOOG'])
  assert.deepEqual(filterTickerIndexItems(items, 'nvo', 8).map((item) => item.symbol), ['NOVO-B.CO'])
})

test('single or missing sibling lists never render as entity listings', () => {
  assert.equal(tickerEntitySiblingListings({}), null)
  assert.equal(tickerEntitySiblingListings({ siblingSymbols: ['SAP'] }), null)
  assert.deepEqual(tickerEntitySiblingListings({ siblingSymbols: ['SAP', 'SAP.DE'] }), ['SAP', 'SAP.DE'])
})

test('duplicate rows sharing an entity collapse into one selectable row', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        {
          id: 'SAP', kind: 'company',
          name: 'SAP SE-Sponsored ADR',
          exchange: 'NYSE',
          hasSignals: false,
          entity_id: 'ent-sap',
          legal_name: 'SAP SE',
          sibling_symbols: ['SAP', 'SAP.DE'],
        },
        {
          id: 'SAP.DE', kind: 'company',
          name: 'SAP SE',
          exchange: 'XETRA',
          hasSignals: true,
          entity_id: 'ent-sap',
          lei: '529900D6BF99LW9R2E68',
          sibling_symbols: ['SAP', 'SAP.DE'],
        },
      ],
    },
    null
  )

  assert.ok(index)
  assert.equal(listingsOnly(index.items).length, 1)
  const [sap] = listingsOnly(index.items)
  assert.equal(sap.symbol, 'SAP')
  assert.equal(sap.legalName, 'SAP SE')
  assert.equal(sap.lei, '529900D6BF99LW9R2E68')
  assert.equal(sap.hasSignals, true)
  assert.deepEqual(sap.siblingSymbols, ['SAP', 'SAP.DE'])

  assert.deepEqual(filterTickerIndexItems(listingsOnly(index.items), 'sap', 8).map((item) => item.symbol), ['SAP'])
  assert.deepEqual(filterTickerIndexItems(listingsOnly(index.items), 'sap.de', 8).map((item) => item.symbol), ['SAP'])
})

test('duplicate entity rows without sibling lists still collapse and merge listings', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        { id: 'GOOG', kind: 'company', name: 'Alphabet Inc.', exchange: 'NASDAQ', hasSignals: true, entity_id: 'ent-alphabet' },
        { id: 'GOOGL', kind: 'company', name: 'Alphabet Inc. Class A', exchange: 'NASDAQ', hasSignals: false, entity_id: 'ent-alphabet' },
      ],
    },
    null
  )

  assert.ok(index)
  assert.equal(listingsOnly(index.items).length, 1)
  assert.equal(listingsOnly(index.items)[0].symbol, 'GOOG')
  assert.deepEqual(listingsOnly(index.items)[0].siblingSymbols, ['GOOG', 'GOOGL'])
})

test('plain rows already listed as a sibling of a resolved row are dropped', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        {
          id: 'NOVO-B.CO', kind: 'company',
          name: 'Novo Nordisk A/S',
          exchange: 'CPH',
          hasSignals: false,
          entity_id: 'ent-novo',
          sibling_symbols: ['NVO', 'NOVO-B.CO'],
        },
        { id: 'NVO', kind: 'company', name: 'Novo Nordisk A/S ADR', exchange: 'NYSE', hasSignals: false },
      ],
    },
    null
  )

  assert.ok(index)
  assert.deepEqual(listingsOnly(index.items).map((item) => item.symbol), ['NOVO-B.CO'])
})

test('rows without entity fields never collapse (flag off keeps old behavior)', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        { id: 'SAP', kind: 'company', name: 'SAP SE-Sponsored ADR', exchange: 'NYSE', hasSignals: false },
        { id: 'SAP.DE', kind: 'company', name: 'SAP SE', exchange: 'XETRA', hasSignals: false },
      ],
    },
    null
  )

  assert.ok(index)
  assert.deepEqual(listingsOnly(index.items).map((item) => item.symbol), ['SAP', 'SAP.DE'])
})

test('distinct entities never merge', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        { id: 'ASML', kind: 'company', name: 'ASML Holding N.V.', exchange: 'NASDAQ', hasSignals: true, entity_id: 'ent-asml', sibling_symbols: ['ASML', 'ASML.AS'] },
        { id: '0005.HK', kind: 'company', name: 'HSBC Holdings plc', exchange: 'HKEX', hasSignals: false, entity_id: 'ent-hsbc', sibling_symbols: ['0005.HK', 'HSBA.L'] },
      ],
    },
    null
  )

  assert.ok(index)
  assert.deepEqual(listingsOnly(index.items).map((item) => item.symbol), ['ASML', '0005.HK'])
})

test('malformed sibling entries are dropped during normalization', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        {
          id: 'HUT', kind: 'company',
          name: 'Hut 8 Corp.',
          exchange: 'NASDAQ',
          hasSignals: false,
          sibling_symbols: ['HUT', 'hut.to', '', '!!bad!!', 'HUT'],
        },
      ],
    },
    null
  )

  assert.ok(index)
  assert.deepEqual(listingsOnly(index.items)[0].siblingSymbols, ['HUT', 'HUT.TO'])
})

test('a ticker plate splits only a known venue suffix and never guesses a venue', () => {
  assert.deepEqual(tickerMark('NOVO-B.CO', 'CPH'), { code: 'NOVO-B', suffix: '.CO', venue: 'Copenhagen' })
  // A numeric code keeps its digits; there is no initial-letter avatar to show a "0".
  assert.deepEqual(tickerMark('000858.SZ', 'SHZ'), { code: '000858', suffix: '.SZ', venue: 'Shenzhen' })
  assert.deepEqual(tickerMark('AAPL', 'NMS'), { code: 'AAPL', suffix: null, venue: 'Nasdaq' })
  // A US class share's dot is part of the symbol, not a venue.
  assert.deepEqual(tickerMark('BRK.B', 'NYQ'), { code: 'BRK.B', suffix: null, venue: 'NYSE' })
  assert.deepEqual(tickerMark('QAZ.XX', 'ZZZ'), { code: 'QAZ.XX', suffix: null, venue: null })
  assert.deepEqual(tickerMark('qasap.de'), { code: 'QASAP', suffix: '.DE', venue: 'Xetra' })
})

test('a name in capitals gives way only to the same name in better case (C1)', () => {
  // The listing's own name is in capitals and the register's is not.
  const shouted = { symbol: 'QAUP.KS', name: 'QA UPPERCASE HEAVY INDUSTRIES CO LTD', legalName: 'Qa Uppercase Heavy Industries Co., Ltd.' }
  assert.equal(tickerEntityDisplayName(shouted), 'Qa Uppercase Heavy Industries Co., Ltd.')
  // The entity's display name, when the backend sends it, comes first.
  const named = { ...shouted, displayName: 'Qa Uppercase Heavy' }
  assert.equal(tickerEntityDisplayName(named), 'Qa Uppercase Heavy')
  // Every candidate in capitals: the first stands as written, never re-cased.
  assert.equal(tickerEntityDisplayName({ symbol: 'QAUP.KS', name: 'QA UPPERCASE HEAVY INDUSTRIES CO LTD' }), 'QA UPPERCASE HEAVY INDUSTRIES CO LTD')
  assert.equal(tickerEntityDisplayName({ symbol: 'SAP', name: 'SAP SE', legalName: 'SAP SE' }), 'SAP SE')
  // A different name never replaces one in capitals: the two would disagree with the page heading.
  assert.equal(tickerEntityDisplayName({ symbol: 'QARWE.DE', name: 'QARWE AG', legalName: 'Qarwe Aktiengesellschaft' }), 'QARWE AG')
  assert.equal(isAllCapitals('A/S'), true)
  assert.equal(isAllCapitals('Novo Nordisk A/S'), false)
  assert.equal(isAllCapitals('3M'), false)
})

test('the index keeps only logos served from our own origin', () => {
  const index = normalizeTickerIndexPayload(
    {
      items: [
        { id: 'QAA', kind: 'company', name: 'Qa A', logo: '/logos/qa-a.svg' },
        { id: 'QAB', kind: 'company', name: 'Qa B', logo: 'https://img.logo.dev/ticker/QAB' },
        { id: 'QAC', kind: 'company', name: 'Qa C', logo: '//cdn.example.com/logos/qa-c.png' },
        { id: 'QAD', kind: 'company', name: 'Qa D', logo: '/logos/../secret.png' },
        { id: 'QAE', kind: 'company', name: 'Qa E', logo: '/logos/qa-e.png?u=1' },
        { id: 'QAF', kind: 'company', name: 'Qa F', display_name: 'Qa F Holdings' },
      ],
    },
    null,
  )
  assert.ok(index)
  const bySymbol = Object.fromEntries(listingsOnly(index.items).map((item) => [item.symbol, item]))
  assert.equal(bySymbol.QAA.logo, '/logos/qa-a.svg')
  for (const symbol of ['QAB', 'QAC', 'QAD', 'QAE']) assert.equal('logo' in bySymbol[symbol], false, symbol)
  assert.equal(readOwnLogoPath(42), null)
  assert.equal(bySymbol.QAF.displayName, 'Qa F Holdings')
  assert.equal(tickerIndexItemToSearchResult(bySymbol.QAA).logo, '/logos/qa-a.svg')
})

test('the recent searches are forgotten after 90 days, and at once when they have no date', () => {
  const kept = new Map<string, string>()
  const localStorage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value) }, removeItem: (key: string) => { kept.delete(key) } }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } })
  try {
    writeRecentTickers(['AMD', 'country:japan'])
    assert.deepEqual(readRecentTickers(), ['AMD', 'country:japan'])
    kept.set(RECENT_TICKERS_SAVED_KEY, String(Date.now() - 91 * 86_400_000))
    assert.deepEqual(readRecentTickers(), [])
    assert.equal(kept.size, 0)
    // A list from a version of the site that wrote no date.
    kept.set(RECENT_TICKERS_STORAGE_KEY, '["AMD"]')
    assert.deepEqual(readRecentTickers(), [])
    assert.equal(kept.size, 0)
  } finally {
    if (before) Object.defineProperty(globalThis, 'window', before)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})
