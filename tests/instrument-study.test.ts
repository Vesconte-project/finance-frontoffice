import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AGAINST, relatedSectors } from '../lib/instruments/related'
import type { StudyView } from '../lib/instruments/study'
import type { Connection } from '../lib/instruments/view'
import { GRADES, oilOverview, oilStudy } from '../lib/qa/instruments/commodity'
import { COUNTRY_CHOICES, countryOverview, countryRanking, countryStudy, marketFrame, type CountryChoice } from '../lib/qa/instruments/country'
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
  test(`${name}: everything with a measured tie is on the orbit once, and what moves against it in its own sector, last`, () => {
    const sectors = relatedSectors(connections), drawn = sectors.flatMap(({ items }) => items)
    assert.equal(drawn.length, connections.filter((item) => item.tie).length)
    assert.equal(new Set(drawn.map((item) => item.short ?? item.name)).size, drawn.length, 'no two share a name on the orbit')
    assert.equal(sectors.at(-1)!.key, AGAINST)
    for (const { key, items } of sectors) for (const item of items) assert.ok(key === AGAINST ? item.tie! < 0 : item.kind === key && item.tie! > 0, item.name)
    for (const item of drawn) assert.ok(item.basis && item.mini && item.change, `${item.name} says why it is here and what it did`)
  })
}

test('a connection whose tie is not measured is left out of the orbit', () => {
  assert.deepEqual(relatedSectors([{ key: 'a', kind: 'company', name: 'A', basis: 'sells to it' }, { key: 'b', kind: 'company', name: 'B', basis: 'sells to it', tie: 0 }]), [])
})

test('a tie and a change read the same wherever they are written', () => {
  const [portugal, oil] = PAGES.map(([, connections]) => connections), tie = (list: readonly Connection[], name: string) => list.find((item) => item.name === name)!.tie
  assert.equal(tie(portugal, 'Crude oil'), tie(oil, 'Portugal'))
  const members = marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members)
  for (const item of portugal.filter((one) => one.kind === 'company')) assert.equal(item.change!.value, members.find((member) => member.key === item.key)!.change)
})

test('the country ranks only companies of its own market, each with a card', () => {
  const { rows, companies, first } = countryRanking('portugal', 'EUR'), members = new Set(marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members.map((member) => member.key)))
  for (const [reading, list] of Object.entries(rows)) {
    assert.ok(list.length > 5, reading)
    for (const row of list) assert.ok(members.has(row.symbol) && companies[row.symbol], `${reading} ${row.symbol}`)
  }
  assert.ok(companies[first])
})
