import assert from 'node:assert/strict'
import test from 'node:test'
import type { TreemapGroup } from '../lib/instruments/charts'
import { signedStep } from '../lib/instruments/parts'
import { returnText, treemapLayout } from '../lib/instruments/treemap'
import { countryCompanies, marketFrame, RETURN_PERIODS } from '../lib/instruments/examples/country'
import { SP500 } from '../lib/instruments/examples/index-fund'

const MAPS: [string, readonly TreemapGroup[]][] = [
  ...Object.entries(SP500.map).flatMap(([money, { groups }]) => Object.entries(groups).map(([key, value]): [string, readonly TreemapGroup[]] => [`S&P 500 ${money} ${key}`, value])),
]
const FRAMES = (['portugal', 'japan'] as const).flatMap((slug) => countryCompanies(slug, { currency: 'EUR', beside: null, known: null }).dates.flatMap((date) => RETURN_PERIODS.map(({ key }) => ({ words: `${slug} ${date} ${key}`, ...marketFrame(slug, 'EUR', date, key) }))))

test('every group of a map carries its name', () => {
  // The drawing's size in windows of these widths.
  for (const wide of [1024, 1180, 1280, 1440, 1600]) for (const { words, groups, smaller } of [...MAPS.map(([words, groups]) => ({ words, groups, smaller: [] as readonly TreemapGroup[] })), ...FRAMES]) {
    const { heads, tiles } = treemapLayout(groups, 'in 1 year', Math.min(1440, wide) - 148, Math.min(512, Math.max(352, 224 + wide * 0.18)), smaller)
    for (const { group, head } of heads) assert.ok(head || group.members[0].kind === 'unknown', `${words} at ${wide}: ${group.name}, ${group.weight}%`)
    assert.deepEqual(tiles.map(({ member }) => member.key).sort(), groups.flatMap((group) => group.members.map((member) => member.key)).sort(), words)
  }
})

test('sectors drawn as one have their weight and return together', () => {
  for (const { words, groups, smaller } of FRAMES) for (const [index, one] of smaller.entries()) {
    const parts = groups.slice(-(index + 2)), changes = parts.flatMap((group) => (typeof group.change === 'number' ? [group.change] : []))
    assert.ok(Math.abs(parts.reduce((sum, group) => sum + group.weight, 0) - one.weight) < 0.02, words)
    if (changes.length) assert.ok(one.change! >= Math.min(...changes) - 0.1 && one.change! <= Math.max(...changes) + 0.1, words)
  }
})

test('the shades of a map tell a small return from a large one', () => {
  assert.notEqual(signedStep(4, 10), signedStep(10, 10))
})

test('a return that starts early says since when, in the list, the table and the reading of a tile', () => {
  assert.deepEqual([returnText(3.2), returnText(3.2, 'since Nov 3, 2025'), returnText(3.2, 'since Nov 3, 2025', 'in 1 year'), returnText(-1, undefined, 'in 1 year')], ['+3.2%', '+3.2%, since Nov 3, 2025', '+3.2% in 1 year, since Nov 3, 2025', '−1.0% in 1 year'])
})
