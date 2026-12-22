import assert from 'node:assert/strict'
import { marketIn } from '../lib/qa/instruments/markets'
import { test } from 'node:test'
import { spreadBubbles } from '../lib/instruments/bubbles'
import { COMPANY_SETS } from '../lib/instruments/country'
import { countriesView, countryFigures, COUNTRY_CURRENCIES } from '../lib/qa/instruments/countries'
import {
  biggestDays, companyList, COUNTRY_CHOICES, countryCalendar, countryCompanies, countryIdentity, countryOverview, countryQuote, dollarYears, FREE_ROWS, marketFrame, outsideEarners, OWN_MARKETS, releaseMoves, returnDates, returnWindow, WINDOWS, windowStart,
  type CountryChoice, type CountrySlug,
} from '../lib/qa/instruments/country'
import { policyOn } from '../lib/qa/instruments/banks'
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
    assert.ok(outsideEarners(slug, choice).rows.length > 5)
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

for (const slug of SLUGS) for (const known of [null, '2024-12-31']) {
  const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known }

  test(`${slug}, ${known ?? 'today'}: what changed and what comes next are what the calendar says`, () => {
    const view = countryOverview(slug, choice), calendar = countryCalendar(slug, choice), record = calendar.history.find((item) => item.key === 'growth')!.items
    const marks = view.recent.marks.filter((mark) => mark.title.startsWith('Growth'))
    assert.ok(marks.length > 0)
    for (const mark of marks) assert.equal(mark.figure, `${record.find((item) => item.date === mark.date)!.published.toFixed(1)}%`, mark.date)
    assert.equal(Number.parseFloat(marks.at(-1)!.figure!), view.state.find((row) => row.key === 'growth')!.value)
    const first = calendar.events.find((event) => event.date > calendar.today && (event.lane === 'economy' || event.lane === 'bank'))!
    const next = view.facts.find((fact) => fact.key === 'next')!
    assert.deepEqual([next.value, next.note], [{ date: first.date }, first.title])
  })

  test(`${slug}, ${known ?? 'today'}: each period of a link has figures of its own`, () => {
    const said = countryOverview(slug, choice).links.map(({ rows }) => JSON.stringify([...rows].sort((a, b) => a.key.localeCompare(b.key)).map((row) => row.value)))
    assert.equal(new Set(said).size, 3)
  })
}

test('what stands beside a country follows the reader’s currency', () => {
  const changeOf = (slug: 'japan' | 'portugal', key: string, currency: string) => countryOverview(slug, { currency, beside: null, known: null }).connections.find((item) => item.key === key)!.change!.value
  for (const [slug, key, name] of [['japan', 'china', 'china'], ['portugal', 'spain', 'spain']] as const) for (const currency of ['USD', 'EUR']) {
    const row = countriesView(currency, OWN_MARKETS, dollarYears(currency)).rows.find((item) => item.key === name)!
    assert.ok(Math.abs(changeOf(slug, key, currency) - row.values.year!) < 0.06, `${name} ${currency}: ${changeOf(slug, key, currency)}, ${row.values.year}`)
  }
  for (const [slug, key] of [['japan', 'fund'], ['japan', 'oil'], ['portugal', 'italy'], ['portugal', 'japan']] as const) assert.notEqual(changeOf(slug, key, 'EUR'), changeOf(slug, key, 'USD'), `${slug} ${key}`)
})

for (const slug of SLUGS) {
  const own: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }, past: CountryChoice = { ...own, known: '2024-12-31' }

  test(`${slug}: a policy rate is written to the quarter point`, () => {
    for (const choice of [own, past]) {
      const { facts, state, recent } = countryOverview(slug, choice)
      const units = [facts.find((fact) => fact.key === 'policy')!.value, ...state.filter((row) => row.key === 'policy' || row.key === 'tenYear')].map((item) => ('unit' in item ? item.unit : null))
      for (const unit of units) assert.deepEqual(unit, { kind: 'percent', decimals: 2 })
      const moves = recent.marks.filter((mark) => mark.title.startsWith('Policy rate'))
      assert.ok(moves.length > 0)
      for (const mark of moves) assert.equal(Number(/([\d.]+)%$/.exec(mark.figure!)![1]), policyOn(own.currency, mark.date), mark.title)
      const decisions = countryCalendar(slug, choice).history[1]
      assert.deepEqual(decisions.unit, { kind: 'percent', decimals: 2 })
    }
  })

  test(`${slug}: a window under a year gives its whole return, and names its worst fall`, () => {
    const dates = returnDates(null), last = dates[dates.length - 1]
    for (const { key } of WINDOWS) {
      const from = windowStart(key, null), window = returnWindow(slug, own, from, last)
      assert.ok(dates.includes(from), key)
      const whole = (window.worth / window.put - 1) * 100, short = key === '1M' || key === '3M' || key === '1Y'
      assert.equal(window.total.name, short ? 'Return' : 'Return a year')
      if (short) near(window.total.value, whole, 0.06, key)
      // The headline is the change of the money written below it, to the second decimal a small change is read at.
      near(window.range.changes[0].value, whole, 0.006, `${key} headline`)
      const { points } = window.series[0], at = (date: string) => points.find((point) => point.date === date)!.value
      let high = 0
      const deepest = Math.min(...points.map((point) => { high = Math.max(high, point.value); return (point.value / high - 1) * 100 }))
      near(window.fall!.depth, deepest, 0.06, `${key} worst fall`)
      near(window.fall!.depth, (at(window.fall!.low) / at(window.fall!.from) - 1) * 100, 0.06, `${key} fall by its own dates`)
    }
    // Every trading day of the last year can be chosen.
    assert.ok(dates.filter((date) => date >= '2025-12-18').length > 255)
    // Profits do not jump from one day to the next: a day's return is what is paid for them.
    const day = returnWindow(slug, own, dates[dates.length - 2], last)
    assert.ok(Math.abs(day.parts[0].value) < 0.2)
  })

  test(`${slug}: what came out on the page's day is not still to come`, () => {
    for (const choice of [own, past]) {
      const { events, history, today } = countryCalendar(slug, choice)
      for (const event of events) {
        if (event.out) assert.ok(event.date <= today && event.facts!.every((fact) => fact.label === 'Published'), event.key)
        else assert.ok(!event.facts?.some((fact) => fact.label === 'Published'), event.key)
      }
      const decided = history[1].items.at(-1)!
      for (const event of events) if (event.date === decided.date && event.lane === 'bank' && event.title === history[1].label) assert.ok(event.out)
    }
  })

  test(`${slug}: under a past date, shares and owners are that date's`, () => {
    const now = countryCompanies(slug, own), then = countryCompanies(slug, past)
    assert.notEqual(now.earned[0].shares[0], then.earned[0].shares[0])
    assert.notDeepEqual(now.owners.rows[0].shares, then.owners.rows[0].shares)
    const shares = (choice: CountryChoice) => Object.fromEntries(outsideEarners(slug, choice).rows.map((row) => [row.key, row.share]))
    assert.notDeepEqual(shares(own), shares(past))
    const list = Object.fromEntries(companyList(slug, past, 'earns', 'All', 'value').rows.map((row) => [row.key, row.salesHere]))
    assert.deepEqual(list, shares(past))
  })
}

test('one release has one forecast, on every country page', () => {
  const [first, ...others] = SLUGS.map((slug) => countryCalendar(slug, { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }).history.find((item) => item.key === 'us-inflation')!.items.map(({ period, published, expected }) => ({ period, published, expected })))
  assert.equal(first.length, 12)
  for (const other of others) assert.deepEqual(other, first)
})

test('sizes on the Countries page are in the reader’s money, as on the country’s own page', () => {
  for (const slug of SLUGS) for (const currency of COUNTRY_CHOICES[slug].codes.filter((code) => (COUNTRY_CURRENCIES as readonly string[]).includes(code))) {
    const view = countriesView(currency, OWN_MARKETS, dollarYears(currency)), value = view.rows.find((item) => item.key === slug)!.values.value!
    const fact = countryOverview(slug, { currency, beside: null, known: null }).facts.find((item) => item.key === 'value')!.value as { number: number }
    near(value / fact.number, 1, 0.001, `${slug} in ${currency}`)
    for (const measure of view.measures) if (measure.unit.kind === 'money-compact') assert.equal(measure.unit.currency, currency)
    for (const size of view.sizes) near(size.totals.at(-1)! / view.bubbles.reduce((all, bubble) => all + bubble.sizes[size.key].at(-1)!, 0), 1, 1e-9, size.key)
  }
})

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
