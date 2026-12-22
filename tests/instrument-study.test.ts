import assert from 'node:assert/strict'
import { test } from 'node:test'
import { relatedField, type RelatedShape } from '../lib/instruments/related'
import type { StudyView } from '../lib/instruments/study'
import type { Connection } from '../lib/instruments/view'
import { GRADES, oilOverview, oilStudy } from '../lib/qa/instruments/commodity'
import { COUNTRY_CHOICES, countryOverview, countryStudy, marketFrame, type CountryChoice } from '../lib/qa/instruments/country'
import { LAST_DAY } from '../lib/qa/instruments/seed'

const CHOICES: CountryChoice[] = COUNTRY_CHOICES.portugal.codes.flatMap((currency) => [null, ...COUNTRY_CHOICES.portugal.known].map((known) => ({ currency, beside: null, known })))
const own: CountryChoice = { currency: 'EUR', beside: null, known: null }

function check(name: string, view: StudyView, day: string) {
  assert.ok(view.next.length > 0 && view.next.every((event) => event.date > day), `${name}: next events are still to come`)
  for (const range of view.ranges) {
    const points = (range.series?.[0] ?? view.series[0]).points.filter((point) => point.date >= range.from), values = points.map((point) => point.value)
    assert.equal(range.high.value, Math.max(...values), `${name} ${range.key} high`)
    assert.equal(range.low.value, Math.min(...values), `${name} ${range.key} low`)
    assert.ok(points.at(-1)!.date <= day, `${name} ${range.key} ends by the page's day`)
  }
  for (const { key, points, usual } of view.measures) {
    assert.ok(points.length > 1 && points.at(-1)!.date <= day, `${name} ${key} ends by the page's day`)
    if (usual) for (const band of 'low' in usual ? [usual] : usual.points) assert.ok(band.low <= band.high, `${name} ${key} usual range`)
  }
}

test('Portugal: the main chart marks its own points, in every currency and on every known day', () => {
  for (const choice of CHOICES) check(`Portugal ${choice.currency} ${choice.known}`, countryStudy('portugal', choice), choice.known ?? LAST_DAY)
  const { measures } = countryStudy('portugal', own), { facts, state } = countryOverview('portugal', own)
  const now = (key: string) => measures.find((measure) => measure.key === key)!.points.at(-1)!.value
  const fact = (key: string) => (facts.find((item) => item.key === key)!.value as { number: number }).number
  assert.equal(now('priced'), fact('priced'))
  assert.equal(now('policy'), fact('policy'))
  assert.equal(now('inflation'), state.find((row) => row.key === 'inflation')!.value)
})

test('oil: the main chart marks its own points, as traded and after inflation', () => {
  for (const grade of GRADES) for (const [key, view] of Object.entries(oilStudy(grade))) check(`${grade} ${key}`, view, LAST_DAY)
})

const PAGES: [string, readonly Connection[]][] = [['Portugal', countryOverview('portugal', own).connections], ['oil', oilOverview('WTI').connections]]
for (const [name, connections] of PAGES) {
  test(`${name}: every related instrument is drawn, inside the field and clear of the others`, () => {
    const tied = connections.filter((item) => item.tie !== undefined)
    for (const shape of ['field', 'band', 'phone'] satisfies RelatedShape[]) {
      const { width, height, nodes } = relatedField(connections, shape)
      assert.equal(nodes.length, tied.length, shape)
      nodes.forEach((node, index) => {
        assert.ok(node.x - node.r >= 0 && node.x + node.r <= width && node.y - node.r >= 0 && node.y + node.r <= height, `${shape} ${node.item.name}`)
        assert.equal(node.lines.join(' '), node.item.name)
        for (const other of nodes.slice(index + 1)) assert.ok(Math.hypot(node.x - other.x, node.y - other.y) >= node.r + other.r, `${shape}: ${node.item.name} and ${other.item.name}`)
      })
    }
  })
}

test('a tie and a change read the same wherever they are written', () => {
  const [portugal, oil] = PAGES.map(([, connections]) => connections), tie = (list: readonly Connection[], name: string) => list.find((item) => item.name === name)!.tie
  assert.equal(tie(portugal, 'Crude oil'), tie(oil, 'Portugal'))
  const members = marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members)
  for (const item of portugal.filter((one) => one.kind === 'company')) assert.equal(item.change!.value, members.find((member) => member.key === item.key)!.change)
})
