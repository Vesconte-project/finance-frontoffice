import assert from 'node:assert/strict'
import test from 'node:test'
import type { PageFacts } from '../components/arrival/jump-trail'
import { companyPage, fundPage } from '../components/assistant/pages/company'
import { FUND, OFFERS, offerFor } from '../lib/assistant-suggestions'
import { findDestinations, namedDestination } from '../lib/destinations'
import { INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { hasFilings } from '../lib/event-research'
import { DESTINATIONS, type CompanyKind, type DestinationTab } from '../lib/page-map'

const tabs: { kind: CompanyKind; tab: string; places: readonly string[]; questions: readonly string[] }[] = [
  ...(Object.keys(OFFERS) as DestinationTab[]).map((tab) => ({ kind: 'equity' as const, tab, ...OFFERS[tab] })), { kind: 'fund', tab: 'overview', ...FUND },
]

test('a fund is offered places of its own page on every tab, and its filings only when it has some', () => {
  for (const { key: tab } of INSTRUMENT_KINDS.fund.tabs) {
    const { places, questions } = offerFor(tab, 'fund', null, { filed: true })
    assert.deepEqual([places.length, questions.length], [5, 2], tab)
    const ids = DESTINATIONS.filter(({ kinds }) => kinds.includes('fund')).map(({ id }) => id)
    for (const { name, destination } of places) assert.ok(ids.includes(destination.id), `${tab}: ${name}`)
    // One that filed nothing, or is not known to have, is offered nothing about filings.
    const without = offerFor(tab, 'fund', null)
    assert.deepEqual([without.places.map(({ name }) => name), without.questions], [['Price', 'Technicals', 'Holdings', 'Exposure', 'Distributions'], []], tab)
  }
  // At one of the others, its filings take the free place.
  assert.ok(offerFor('overview', 'fund', namedDestination('Price', 'fund'), { filed: true }).places.some(({ name }) => name === 'Filings'))
})

test('a company tab offers five short names that the field finds, and never the top of that tab', () => {
  for (const { kind, tab, places } of tabs.filter((offer) => offer.kind === 'equity')) {
    const top = DESTINATIONS.find((destination) => destination.tab === tab && destination.kinds.includes(kind))
    const found = places.map((name) => {
      const destination = namedDestination(name, kind)
      assert.ok(destination, `${kind} ${tab}: ${name}`)
      assert.equal(findDestinations(name, kind)[0], destination, `${kind} ${tab}: ${name}`)
      assert.ok(name.length <= 13, name)
      return destination
    })
    assert.equal(new Set(found).size, 6, `${kind} ${tab}`)
    assert.ok(!top || !found.includes(top), `${kind} ${tab} offers its own top`)
    for (const at of found) {
      const offered = offerFor(tab, kind, at).places
      assert.equal(offered.length, 5)
      assert.ok(offered.every(({ destination }) => destination !== at))
    }
  }
})

/** What the backend's tools hold: the lines of the statements, and the filings; for a fund, the filings alone. */
const SERVED: Record<CompanyKind, RegExp> = {
  equity: /\b(revenue|cash|debt|margin|growth|costs|net income|tax|share count|buybacks|dividends|quarter|figures|file|filed)\b/,
  fund: /\bfile\b/,
}
const NOT_ASKED = /\b(should|buy|sell|hold|cheap|expensive|worth|fair|valuation|price|target|will|next|expect|forecast|best|better|good|bad|risky?|safe|why|think|recommend)\b/i

test('each tab has questions that the tools can answer, and none asks for advice, a forecast or an opinion', () => {
  for (const { kind, tab, questions } of tabs) {
    assert.equal(new Set(questions).size, kind === 'fund' ? 2 : 3, `${kind} ${tab}`)
    for (const question of questions) {
      assert.match(question, SERVED[kind])
      assert.doesNotMatch(question, NOT_ASKED)
      assert.match(question, /^[A-Z].{5,38}\?$/)
      // With an AI connected, the same words typed in the field are asked too, not taken for a place.
      assert.equal(namedDestination(question, kind), null, question)
    }
  }
})

test('until the page has said who it is of, its places and no question', () => {
  const { places, questions } = offerFor('overview', 'equity', null, { known: false })
  assert.equal(places.length, 5)
  assert.deepEqual(questions, [])
  assert.deepEqual(offerFor('signals', 'equity', null), offerFor('overview', 'equity', null))
})

test('a fund has filings to show once one was filed and has an address', () => {
  const filed = { domain: 'filings', documentUrl: 'https://www.sec.gov/Archives/a.htm', occursAt: '2025-10-31' }
  assert.equal(hasFilings([filed]), true)
  for (const rows of [[], [{ ...filed, domain: 'dividends' }], [{ ...filed, documentUrl: null }], [{ ...filed, occursAt: null }], [{ ...filed, occursAt: '2999-01-01' }]]) assert.equal(hasFilings(rows), false)
})

const nothing: PageFacts = { company: null, filedBy: null }

test('a company page is read from its address and from what it has said of itself so far', () => {
  const read = (path: string, facts: Partial<PageFacts>) => companyPage.read(path, { ...nothing, ...facts })!
  const known = { company: { ticker: 'QAS', known: true, name: 'Qa Short Inc.' }, filedBy: null }
  // An address with no tab of its own is the overview.
  for (const [path, tab, where] of [['/stocks/qas', 'overview', 'QAS · Overview'], ['/stocks/QAS/valuation', 'valuation', 'QAS · Valuation'], ['/stocks/QAS/elsewhere', 'overview', 'QAS · Overview']] as const) {
    const page = read(path, known)
    assert.equal(page.where, where)
    assert.deepEqual(page.context.about.at(-1), { label: 'Tab', value: tab })
  }
  // Until the page has said what it is, every place may still turn out not to be there.
  assert.ok(read('/stocks/QAS', { company: null, filedBy: null }).places.every(({ absent }) => absent))
  assert.ok(read('/stocks/QAS', known).places.every(({ absent }) => !absent))
  // Filings known of another fund say nothing of this one.
  const fund = (filedBy: string | null) => fundPage.read('/funds/QAF', { ...nothing, company: { ticker: 'QAF', known: true, name: 'Qa Fund' }, filedBy })!.offer(null).questions.length
  assert.ok(fund('QAF') > 0)
  assert.equal(fund('OTHF'), 0)
})

test('a fund has its own places, all on its own page, its filings among them', () => {
  assert.ok(!companyPage.address.test('/funds/QAFLC') && !fundPage.address.test('/stocks/QAS'))
  const page = fundPage.read('/funds/qaflc/holdings', { ...nothing, company: { ticker: 'QAFLC', known: true, name: 'Qa Large Companies ETF' }, filedBy: 'QAFLC' })!
  assert.equal(page.where, 'QAFLC · Holdings')
  assert.deepEqual([page.context.subject, page.context.noun], ['fund:QAFLC', 'fund'])
  for (const { href, part } of page.places) assert.ok(part && href.startsWith('/funds/QAFLC'), href)
  for (const words of ['filings', 'sec filings', '10-K']) assert.equal(page.find(words)[0]?.href, '/funds/QAFLC#documents', words)
  assert.equal(page.named('holdings')?.href, '/funds/QAFLC/holdings#all')
  assert.ok(page.offer(null).questions.includes('What did it file last?'))
})
