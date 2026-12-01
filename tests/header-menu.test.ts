import assert from 'node:assert/strict'
import test from 'node:test'
import { MIN_FRAMES, judgeOpening } from '../components/header-menu/backdrop-cost'
import { ACCOUNT_MENU_TILES, HEADER_MENUS } from '../components/header-menu/header-menus'

const frames = (count: number, ms: number) => Array.from({ length: count }, () => ms)

test('an opening is judged on enough frames, and only most of them slow makes it slow', () => {
  assert.equal(judgeOpening(frames(MIN_FRAMES, 40), false), 'slow')
  assert.equal(judgeOpening(frames(MIN_FRAMES, 16.7), false), 'fine')
  // One janky frame among smooth ones (the panel's first layout) is not a verdict of slowness.
  assert.equal(judgeOpening([120, ...frames(MIN_FRAMES, 16.7)], false), 'fine')
  // Too few frames is no verdict yet, unless the watch ran out of time collecting them.
  assert.equal(judgeOpening(frames(MIN_FRAMES - 1, 40), false), null)
  assert.equal(judgeOpening(frames(3, 300), true), 'slow')
  // A hidden tab stalls the frames: never a verdict.
  assert.equal(judgeOpening([...frames(MIN_FRAMES, 40), 1500], true), null)
})

test('every header destination has a mark and a line of at most four words', () => {
  for (const tiles of [...HEADER_MENUS.map((menu) => menu.tiles), ACCOUNT_MENU_TILES]) {
    const firstWords = new Set<string>()
    for (const tile of tiles) {
      assert.ok(tile.glyph, tile.label)
      const words = tile.description.trim().split(/\s+/)
      assert.ok(words.length >= 2 && words.length <= 4, `${tile.label}: ${tile.description}`)
      assert.doesNotMatch(tile.description, /[.!]$/, tile.label)
      firstWords.add(words[0].toLowerCase())
    }
    // Siblings never start with the same word, so the first word tells them apart.
    assert.equal(firstWords.size, tiles.length)
  }
})
