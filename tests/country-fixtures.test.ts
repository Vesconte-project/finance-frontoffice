import assert from 'node:assert/strict'
import { marketIn } from '../lib/instruments/examples/markets'
import { test } from 'node:test'
import { reachOf, spreadBubbles } from '../lib/instruments/bubbles'
import { COMPANY_SETS } from '../lib/instruments/country'
import { countriesView, countryFigures, COUNTRY_CURRENCIES } from '../lib/instruments/examples/countries'
import {
  biggestDays, companyList, COUNTRY_CHOICES, countryCalendar, countryCompanies, countryIdentity, countryMap, countryOverview, countryQuote, countryStudy, dollarYears, FREE_ROWS, marketFrame, outsideEarners, OWN_MARKETS, releaseMoves, returnDates, returnWindow, WINDOWS, windowStart,
  type CountryChoice, type CountrySlug,
} from '../lib/instruments/examples/country'
import { policyOn } from '../lib/instruments/examples/banks'
import { disagreements } from './instrument-agreement'

const near = (one: number, two: number, slack: number, what: string) => assert.ok(Math.abs(one - two) <= slack, `${what}: ${one} and ${two}`)
const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const readingOf = (slug: CountrySlug, choice: CountryChoice, key: string) => countryStudy(slug, choice).measures.find((measure) => measure.key === key)!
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
    near(list.rows[0].value / countryMap(slug, choice).value * 100, frame.groups.flatMap((group) => group.members).find((member) => member.key === list.rows[0].key)!.weight, 0.02, 'largest company')
    assert.equal(list.total, countryFigures(slug).companies)
    for (const row of list.rows) {
      const earned = companies.earned.find((item) => item.key === row.key)
      if (earned) assert.equal(earned.shares[0], row.salesHere, row.name)
      const results = countryCalendar(slug, choice).events.find((event) => event.key === `results-${row.key}`)
      if (results) assert.equal(results.date, row.nextResults, row.name)
    }
    const { measures } = countryStudy(slug, choice)
    for (const key of ['policy', 'inflation'] as const) assert.equal(readingOf(slug, choice, key).points.at(-1)!.value, countryFigures(slug)[key], key)
    for (const { key, points, place } of measures) assert.ok(points.at(-1)!.value >= place.low && points.at(-1)!.value <= place.high, key)
  })

  test(`${slug}: a past date shows nothing from after it`, () => {
    const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: '2024-12-31' }
    const view = countryOverview(slug, choice)
    for (const { key, points } of countryStudy(slug, choice).measures) assert.ok(points.at(-1)!.date <= '2024-12-31', key)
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
      assert.ok(list.rows.every((row) => /^QA[A-Z0-9]+$/.test(row.key)))
    }
    assert.ok(outsideEarners(slug, choice).rows.length > 5)
  })

  test(`${slug}: the days a release came out move the market more than an ordinary day`, () => {
    const moves = releaseMoves(slug, { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }, 'stocks', 10)
    assert.ok(moves.rows[0].value! > moves.ordinary * 1.5)
    const history = countryCalendar(slug, { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }).history
    for (const item of history) assert.equal(item.items.length, 12, item.label)
  })

  test(`${slug}: series and connections agree`, () => {
    const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }
    const view = countryOverview(slug, choice), companies = countryCompanies(slug, choice)
    assert.deepEqual(disagreements({ identity: countryIdentity(slug), connections: view.connections, series: [{ key: 'market', label: 'Market', points: marketIn(slug, choice.currency) }, ...companies.concentration.series], ranges: companies.concentration.ranges }), [])
  })
}

for (const slug of SLUGS) for (const known of [null, '2024-12-31']) {
  const choice: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known }

  test(`${slug}, ${known ?? 'today'}: what changed and what comes next are what the calendar says`, () => {
    const view = countryOverview(slug, choice), calendar = countryCalendar(slug, choice), record = calendar.history.find((item) => item.key === 'growth')!.items
    const marks = view.recent.marks.filter((mark) => mark.title.startsWith('Growth'))
    assert.ok(marks.length > 0)
    for (const mark of marks) assert.equal(mark.figure, `${record.find((item) => item.date === mark.date)!.published.toFixed(1)}%`, mark.date)
    assert.equal(Number.parseFloat(marks.at(-1)!.figure!), readingOf(slug, choice, 'growth').points.at(-1)!.value)
    const { next } = countryStudy(slug, choice), first = calendar.events.find((event) => event.date > calendar.today && event.major && event.lane !== 'closed' && event.lane !== 'results')!
    assert.deepEqual([next!.date, next!.label], [first.date, first.title])
  })
}

test('what stands beside a country follows the reader’s currency', () => {
  for (const slug of SLUGS) for (const currency of COUNTRY_CHOICES[slug].codes) {
    const { rows } = countriesView(currency, OWN_MARKETS, dollarYears(currency)), { connections } = countryOverview(slug, { currency, beside: null, known: null })
    for (const { key, change } of connections) near(change!.value, rows.find((row) => row.key === key)!.values.year!, 0.06, `${key} beside ${slug} in ${currency}`)
  }
  const changeOf = (slug: CountrySlug, key: string, currency: string) => countryOverview(slug, { currency, beside: null, known: null }).connections.find((item) => item.key === key)!.change!.value
  for (const [slug, key] of [['japan', 'germany'], ['japan', 'china'], ['portugal', 'italy'], ['portugal', 'japan']] as const) assert.notEqual(changeOf(slug, key, 'EUR'), changeOf(slug, key, 'USD'), `${slug} ${key}`)
})

for (const slug of SLUGS) {
  const own: CountryChoice = { currency: COUNTRY_CHOICES[slug].own, beside: null, known: null }, past: CountryChoice = { ...own, known: '2024-12-31' }

  test(`${slug}: a policy rate is written to the quarter point`, () => {
    for (const choice of [own, past]) {
      const { recent } = countryOverview(slug, choice)
      for (const key of ['policy', 'tenYear']) assert.deepEqual(readingOf(slug, choice, key).unit, { kind: 'percent', decimals: 2 })
      const moves = recent.marks.filter((mark) => mark.title.startsWith('Policy rate'))
      assert.ok(moves.length > 0)
      for (const mark of moves) assert.equal(Number(/([\d.]+)%$/.exec(mark.figure!)![1]), policyOn(own.currency, mark.date), mark.title)
      const decisions = countryCalendar(slug, choice).history[1]
      assert.deepEqual(decisions.unit, { kind: 'percent', decimals: 2 })
    }
  })

  test(`${slug}: a window under a year gives its whole return`, () => {
    const dates = returnDates(null), last = dates[dates.length - 1]
    for (const { key } of WINDOWS) {
      const from = windowStart(key, null), window = returnWindow(slug, own, from, last)
      assert.ok(dates.includes(from), key)
      const whole = (window.worth / window.put - 1) * 100, short = key === '1M' || key === '3M' || key === '1Y'
      assert.equal(window.total.name, short ? 'Return' : 'Return a year')
      if (short) near(window.total.value, whole, 0.06, key)
      // The headline is the change of the money written below it, to the second decimal a small change is read at.
      near(window.range.changes[0].value, whole, 0.006, `${key} headline`)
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
    near(value / countryMap(slug, { currency, beside: null, known: null }).value, 1, 0.001, `${slug} in ${currency}`)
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

test('a small ball is reached from around it, as far as the next one leaves room', () => {
  const at = (x: number, r: number) => ({ key: String(x), x, y: 0, r })
  const alone = at(0, 6)
  assert.equal(reachOf(alone, [alone, at(400, 30)]), 22)
  // Two near each other share what is between them, and a large one keeps its own edge.
  const one = at(0, 6), two = at(20, 6), large = at(56, 26)
  assert.deepEqual([one, two, large].map((ball) => reachOf(ball, [one, two, large])), [10, 8, 26])
})
