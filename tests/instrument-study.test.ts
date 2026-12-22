import assert from 'node:assert/strict'
import { test } from 'node:test'
import { marketMap } from '../lib/instruments/market-map'
import { relatedGroups } from '../lib/instruments/related'
import type { StudyView } from '../lib/instruments/study'
import type { Connection } from '../lib/instruments/view'
import { GRADES, oilOverview, oilStudy } from '../lib/qa/instruments/commodity'
import { COUNTRY_CHOICES, countryMap, countryOverview, countryRanking, countryStudy, marketFrame, type CountryChoice } from '../lib/qa/instruments/country'
import { LAST_DAY } from '../lib/qa/instruments/seed'

const CHOICES: CountryChoice[] = COUNTRY_CHOICES.portugal.codes.flatMap((currency) => [null, ...COUNTRY_CHOICES.portugal.known].map((known) => ({ currency, beside: null, known })))
const own: CountryChoice = { currency: 'EUR', beside: null, known: null }

function check(name: string, view: StudyView, day: string) {
  assert.ok(view.next && view.next.date > day, `${name}: the next event is still to come`)
  assert.ok(view.measures.length <= 6, `${name}: at most six readings`)
  for (const mark of view.marks ?? []) assert.ok(mark.date <= day, `${name}: ${mark.label} has happened`)
  for (const { key, points, usual, place } of view.measures) {
    const now = points.at(-1)!
    assert.ok(points.length > 1 && now.date <= day, `${name} ${key} ends by the page's day`)
    assert.ok(place.low <= now.value && now.value <= place.high, `${name} ${key}: today is inside its reach`)
    assert.ok(place.low <= place.usual[0] && place.usual[0] <= place.usual[1] && place.usual[1] <= place.high, `${name} ${key}: the usual range is inside its reach`)
    // The band under the chart and the one on the row are the same.
    const last = !usual ? null : 'low' in usual ? usual : usual.points.at(-1)!
    if (last) assert.deepEqual([last.low, last.high], [...place.usual], `${name} ${key}: one usual range`)
  }
}

test('Portugal: the readings of the first chapter hold in every currency and on every known day', () => {
  for (const choice of CHOICES) check(`Portugal ${choice.currency} ${choice.known}`, countryStudy('portugal', choice), choice.known ?? LAST_DAY)
  const { measures } = countryStudy('portugal', own), { facts, state } = countryOverview('portugal', own)
  const now = (key: string) => measures.find((measure) => measure.key === key)!.points.at(-1)!.value
  const fact = (key: string) => (facts.find((item) => item.key === key)!.value as { number: number }).number
  assert.equal(now('priced'), fact('priced'))
  assert.equal(now('policy'), fact('policy'))
  for (const key of ['inflation', 'growth', 'tenYear']) assert.equal(now(key), state.find((row) => row.key === key)!.value, key)
})

test('oil: the readings of the first chapter hold for both grades', () => {
  for (const grade of GRADES) check(grade, oilStudy(grade), LAST_DAY)
})

const PAGES: [string, readonly Connection[]][] = [['Portugal', countryOverview('portugal', own).connections], ['oil', oilOverview('WTI').connections]]
for (const [name, connections] of PAGES) {
  test(`${name}: the wheel holds one kind of thing, each once and in one sector`, () => {
    const groups = relatedGroups(connections), drawn = groups.flatMap(({ items }) => items)
    assert.equal(new Set(connections.map((item) => item.kind)).size, 1, 'a wheel never mixes kinds')
    assert.equal(drawn.length, connections.length, 'nothing is left out')
    assert.equal(new Set(drawn.map((item) => item.short ?? item.name)).size, drawn.length, 'no two share a name on the wheel')
    for (const item of drawn) assert.ok(item.basis && item.mini && item.change, `${item.name} says why it is here and what it did`)
  })
}

test('what moves against the centre has its own side, after what moves with it', () => {
  const signs = relatedGroups(PAGES[1][1]).map(({ items }) => items.map((item) => Math.sign(item.tie!)))
  for (const sector of signs) assert.equal(new Set(sector).size, 1)
  const order = signs.map(([sign]) => sign)
  assert.deepEqual(order, [...order].sort((a, b) => b - a))
  assert.ok(order.includes(-1) && order.includes(1))
})

test('a connection with no measured tie or no group is left out of the wheel', () => {
  assert.deepEqual(relatedGroups([{ key: 'a', kind: 'company', name: 'A', basis: 'sells to it', group: 'Airlines' }, { key: 'b', kind: 'company', name: 'B', basis: 'sells to it', tie: 0, group: 'Airlines' }, { key: 'c', kind: 'company', name: 'C', basis: 'sells to it', tie: 0.4 }]), [])
})

test('the market map draws every company once, in its industry and sized by its weight', () => {
  for (const slug of ['portugal', 'japan'] as const) for (const box of [{ width: 900, height: 590 }, { width: 350, height: 350 }]) {
    const { industries } = countryMap(slug, { ...own, currency: slug === 'japan' ? 'JPY' : 'EUR' }), map = marketMap(industries, box)
    assert.equal(map.territories.length, industries.length)
    const balls = map.territories.flatMap((territory) => territory.balls)
    for (const territory of map.territories) assert.deepEqual(territory.balls.map((ball) => ball.key).sort(), industries.find((item) => item.key === territory.key)!.companies.map((item) => item.key).sort(), `${slug} ${box.width} ${territory.key}`)
    const weights = new Map(industries.flatMap((item) => item.companies.map((company) => [company.key, company.weight] as const))), largest = balls.reduce((most, ball) => (ball.radius > most.radius ? ball : most))
    for (const ball of balls) {
      const expected = largest.radius * Math.sqrt(weights.get(ball.key)! / weights.get(largest.key)!)
      assert.ok(Math.abs(ball.radius - expected) < 0.2, `${slug} ${ball.key}: area follows value`)
      assert.ok(Math.hypot(ball.x - map.centre.x, ball.y - map.centre.y) + ball.radius <= map.radius + 1, `${slug} ${ball.key} is on the land`)
      for (const other of balls) if (other !== ball) assert.ok(Math.hypot(ball.x - other.x, ball.y - other.y) > ball.radius + other.radius, `${slug} ${box.width} ${ball.key} and ${other.key} do not touch`)
    }
  }
})

test('the market map says what the page says elsewhere', () => {
  const members = new Map(marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members).map((member) => [member.key, member]))
  for (const industry of countryMap('portugal', own).industries) for (const company of industry.companies) {
    assert.equal(company.weight, members.get(company.key)!.weight)
    assert.equal(company.change?.value, members.get(company.key)!.change ?? undefined)
  }
  const oil = oilOverview('WTI').connections.find((item) => item.key === 'qag')!
  assert.equal(oil.change!.value, members.get('QAG')!.change)
})

test('the country ranks only companies of its own market, each with a card', () => {
  const { rows, companies, first } = countryRanking('portugal', 'EUR'), members = new Set(marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members.map((member) => member.key)))
  for (const [reading, list] of Object.entries(rows)) {
    assert.ok(list.length > 5, reading)
    for (const row of list) assert.ok(members.has(row.symbol) && companies[row.symbol], `${reading} ${row.symbol}`)
  }
  assert.ok(companies[first])
})
