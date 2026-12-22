import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spreadBubbles } from '../lib/instruments/bubbles'
import { COMPANY_SETS } from '../lib/instruments/country'
import { countriesView, countryFigures, COUNTRY_CURRENCIES } from '../lib/qa/instruments/countries'
import {
  biggestDays, companyList, COUNTRY_CHOICES, countryCalendar, countryCompanies, countryIdentity, countryOverview, countryQuote, dollarYears, FREE_ROWS, marketFrame, marketIn, outsideEarners, OWN_MARKETS, releaseMoves, returnDates, returnWindow,
  type CountryChoice, type CountrySlug,
} from '../lib/qa/instruments/country'
import { disagreements } from './instrument-agreement'

const near = (one: number, two: number, slack: number, what: string) => assert.ok(Math.abs(one - two) <= slack, `${what}: ${one} and ${two}`)
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const SLUGS: readonly CountrySlug[] = ['portugal', 'japan']

const choicesOf = (slug: CountrySlug): CountryChoice[] =>
  COUNTRY_CHOICES[slug].codes.flatMap((currency) => [null, ...COUNTRY_CHOICES[slug].beside.map((item) => item.value)].flatMap((beside) => [null, ...COUNTRY_CHOICES[slug].known].map((known) => ({ currency, beside, known }))))

for (const slug of SLUGS) {
  test(`${slug}: every total is the sum of its parts, whatever the reader chose`, () => {
    for (const choice of choicesOf(slug)) {
      const { sectors } = countryOverview(slug, choice)
      for (const pairs of [sectors.byValue, sectors.byProfit]) {
        near(sum(pairs.map((pair) => pair.market)), 100, 0.05, 'market sectors')
        near(sum(pairs.map((pair) => pair.output)), 100, 0.05, 'output sectors')
      }
      const dates = returnDates(choice.known), last = dates[dates.length - 1]
      for (const from of [dates[0], dates[10], dates[dates.length - 2]]) {
        const window = returnWindow(slug, choice, from, last)
        near(sum(window.parts.map((part) => part.value)), window.total.value, 0.001, 'return parts')
        assert.ok(window.series.length <= 3)
        assert.equal(window.series[0].points[0].value, 10_000)
      }
      const companies = countryCompanies(slug, choice)
      for (const row of [...companies.earned, ...companies.owners.rows]) near(sum(row.shares), 100, 0.05, row.name)
    }
  })

  test(`${slug}: blocks on different tabs say the same`, () => {
    const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }
    const view = countryOverview(slug, choice), companies = countryCompanies(slug, choice), list = companyList(slug, choice, 'based', 'All', 'value')
    const frame = marketFrame(slug, choice.currency, companies.dates[companies.dates.length - 1], '1Y')
    near(sum(frame.groups.map((group) => group.weight)), 100, 0.1, 'treemap')
    const known = countryQuote(slug, choice.currency, null)
    const moved = frame.groups.flatMap((group) => group.members).map((member) => ({ weight: member.weight, before: member.weight / (1 + member.change! / 100) }))
    near((sum(moved.map((item) => item.weight)) / sum(moved.map((item) => item.before)) - 1) * 100, known.change!.value, 0.3, 'the map returns what the market did')
    for (const group of frame.groups) {
      assert.equal(typeof group.change, 'number', group.name)
      assert.ok(group.members.every((member) => (member.kind ? member.count! > 0 : member.weight >= 0.3)), group.name)
    }
    for (const pair of view.sectors.byValue) near(pair.market, frame.groups.find((group) => group.name === pair.name)?.weight ?? 0, 0.11, pair.name)
    const value = view.facts.find((fact) => fact.key === 'value')!.value as { number: number }
    near(list.rows[0].value / value.number * 100, frame.groups.flatMap((group) => group.members).find((member) => member.key === list.rows[0].key)!.weight, 0.02, 'largest company')
    assert.equal(list.total, countryFigures(slug).companies)
    for (const row of list.rows) {
      const earned = companies.earned.find((item) => item.key === row.key)
      if (earned) assert.equal(earned.shares[0], row.salesHere, row.name)
      const results = countryCalendar(slug, choice).events.find((event) => event.key === `results-${row.key}`)
      if (results) assert.equal(results.date, row.nextResults, row.name)
    }
    const state = Object.fromEntries(view.state.map((row) => [row.key, row.value]))
    const facts = Object.fromEntries(view.facts.map((fact) => [fact.key, fact.value])) as Record<string, { number: number }>
    assert.equal(state.policy, facts.policy.number)
    assert.equal(state.inflation, facts.inflation.number)
    assert.equal(state.inflation, countryFigures(slug).inflation)
    for (const row of view.state) assert.ok(row.value! >= row.low && row.value! <= row.high, row.name)
  })

  test(`${slug}: a past date shows nothing from after it`, () => {
    const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: '2024-12-31' }
    const view = countryOverview(slug, choice)
    for (const row of view.state) assert.ok(row.date <= '2024-12-31', row.name)
    for (const mark of view.recent.marks) assert.ok(mark.date <= '2024-12-31' && mark.date >= view.recent.points[0].date, mark.title)
    for (const mark of [...biggestDays(slug, choice, 26).up, ...biggestDays(slug, choice, 26).down]) assert.ok(mark.date <= '2024-12-31')
    assert.equal(countryQuote(slug, choice.currency, choice.known).value.date, '2024-12-31')
    for (const history of countryCalendar(slug, choice).history) assert.ok(history.items.every((item) => item.date <= '2024-12-31'))
  })

  test(`${slug}: a list never carries the rows a reader may not see, and holds companies only`, () => {
    const choice: CountryChoice = { currency: 'USD', beside: null, known: null }
    for (const set of COMPANY_SETS) {
      const list = companyList(slug, choice, set, 'All', 'value')
      assert.ok(list.rows.length <= FREE_ROWS && list.total >= list.rows.length)
      assert.ok(list.rows.every((row) => row.href.startsWith('/stocks/')))
    }
    assert.ok(outsideEarners(slug, choice, 'All', 'share').rows.length > 5)
  })

  test(`${slug}: the days a release came out move the market more than an ordinary day`, () => {
    const moves = releaseMoves(slug, { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }, 'stocks', 10)
    assert.ok(moves.rows[0].value! > moves.ordinary * 1.5)
    const history = countryCalendar(slug, { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }).history
    for (const item of history) assert.equal(item.items.length, 12, item.label)
  })

  test(`${slug}: series, facts and connections agree`, () => {
    const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }
    const view = countryOverview(slug, choice), companies = countryCompanies(slug, choice)
    assert.deepEqual(disagreements({ identity: countryIdentity(slug), facts: view.facts, connections: view.connections, series: [{ key: 'market', label: 'Market', points: marketIn(slug, choice.currency) }, ...companies.concentration.series], ranges: companies.concentration.ranges }), [])
  })
}

test('the Countries page and a country page give one return, value and state', () => {
  for (const currency of COUNTRY_CURRENCIES) {
    const view = countriesView(currency, OWN_MARKETS, dollarYears(currency))
    for (const slug of SLUGS) {
      const row = view.rows.find((item) => item.key === slug)!
      near(row.values.year!, OWN_MARKETS[slug].yearReturns(currency).at(-1)!, 0.001, slug)
      if ((COUNTRY_CHOICES[slug].codes as readonly string[]).includes(currency)) near(row.values.year!, countryQuote(slug, currency, null).change!.value, 0.06, `${slug} in ${currency}`)
      assert.equal(row.values.inflation, countryFigures(slug).inflation)
    }
    assert.ok(view.rows.every((row) => countryFigures(row.key).companies >= 5))
  }
})

test('bubbles never cover each other and stay in the box', () => {
  const placed = spreadBubbles(Array.from({ length: 30 }, (_, index) => ({ key: String(index), x: 200 + (index % 5) * 6, y: 150 + index, r: 6 + (index % 7) * 3 })), 600, 400)
  for (const [at, one] of placed.entries()) {
    assert.ok(one.x >= one.r && one.x <= 600 - one.r && one.y >= one.r && one.y <= 400 - one.r)
    for (const two of placed.slice(at + 1)) assert.ok(Math.hypot(one.x - two.x, one.y - two.y) > one.r + two.r - 1.5)
  }
})
