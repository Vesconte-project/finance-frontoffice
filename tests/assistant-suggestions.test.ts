import assert from 'node:assert/strict'
import test from 'node:test'
import type { PageFacts } from '../components/arrival/jump-trail'
import { companyPage } from '../components/assistant/pages/company'
import { OFFERS, offerFor } from '../lib/assistant-suggestions'
import { findDestinations, namedDestination } from '../lib/destinations'
import { hasFilings } from '../lib/event-research'
import { DESTINATIONS, type CompanyKind, type DestinationTab } from '../lib/page-map'

const tabs = (Object.entries(OFFERS) as [CompanyKind, typeof OFFERS.equity][]).flatMap(([kind, offers]) =>
  (Object.keys(offers) as DestinationTab[]).map((tab) => ({ kind, tab, ...offers[tab] })))

/** The chapters of a fund that hold something. The others say "Being built". */
const FUND_HOLDS = new Set(['overview.price', 'overview.technicals', 'rankings.standings', 'events.documents'])

test('a fund is offered only places that hold something, on every tab', () => {
  for (const tab of Object.keys(OFFERS.fund)) {
    const { places, questions } = offerFor(tab, 'fund', null, true)
    assert.deepEqual([places.length, questions.length], [4, 2], tab)
    for (const { name, destination } of places) assert.ok(FUND_HOLDS.has(destination.id), `${tab}: ${name}`)
    // One that filed nothing, or is not known to have, is offered nothing about filings.
    const without = offerFor(tab, 'fund', null)
    assert.deepEqual([without.places.map(({ name }) => name), without.questions], [['Price', 'Technicals', 'Rankings'], []], tab)
  }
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

test('until the kind is known, only what every company has', () => {
  const { places, questions } = offerFor('overview', null, null)
  assert.deepEqual(places.map(({ name }) => name), ['Valuation', 'Filings'])
  assert.deepEqual(questions, [])
  assert.deepEqual(offerFor('signals', 'equity', null), offerFor('overview', 'equity', null))
})

test('a fund has filings to show once one was filed and has an address', () => {
  const filed = { domain: 'filings', documentUrl: 'https://www.sec.gov/Archives/a.htm', occursAt: '2025-10-31' }
  assert.equal(hasFilings([filed]), true)
  for (const rows of [[], [{ ...filed, domain: 'dividends' }], [{ ...filed, documentUrl: null }], [{ ...filed, occursAt: null }], [{ ...filed, occursAt: '2999-01-01' }]]) assert.equal(hasFilings(rows), false)
})

const nothing: PageFacts = { company: null, filedBy: null, ownTabs: false }

test('a company page is read from its address and from what it has said of itself so far', () => {
  const read = (path: string, facts: Partial<PageFacts>) => companyPage.read(path, { ...nothing, ...facts })!
  const known = { company: { ticker: 'QAS', kind: 'equity' as const, name: 'Qa Short Inc.' }, filedBy: null }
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
  const fund = (filedBy: string | null) => read('/stocks/QAF', { company: { ticker: 'QAF', kind: 'fund', name: 'Qa Fund' }, filedBy }).offer(null).questions.length
  assert.ok(fund('QAF') > 0)
  assert.equal(fund('OTHF'), 0)
})

test('a page with tabs of its own at a company’s address has nothing of the assistant', () => {
  assert.ok(companyPage.address.test('/stocks/QAFLC'))
  for (const path of ['/stocks/QAFLC', '/stocks/QAFLC/holdings']) assert.equal(companyPage.read(path, { ...nothing, ownTabs: true }), null)
})
