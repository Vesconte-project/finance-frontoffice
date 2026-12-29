import assert from 'node:assert/strict'
import test from 'node:test'
import { MIN_FRAMES, judgeOpening } from '../components/header-menu/backdrop-cost'
import { headerPlace, setHeaderPlace } from '../components/header-menu/header-place'
import { ACCOUNT_MENU_TILES, HEADER_MENUS, accountMenu, siteMenus } from '../components/header-menu/header-menus'
import { clearMenu, emptyStage, settleMenu, showMenu } from '../components/header-menu/menu-stage'
import { FEATURE_LINKS } from '../lib/navigation'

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
  // Each menu at its longest: every destination behind a feature open to the account, or released to a visitor.
  const links = Object.values(FEATURE_LINKS)
  for (const tiles of [...[false, true].flatMap((signedIn) => siteMenus(links, signedIn)).map((menu) => menu.tiles), accountMenu(undefined, undefined, links).tiles]) {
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

test('the account menu lists a destination behind a feature only when the server sent it', () => {
  const labels = (links?: Parameters<typeof accountMenu>[2]) => accountMenu('a@example.com', undefined, links).tiles.map((tile) => tile.label)
  assert.deepEqual(labels(), ['Watchlist', 'Research'])
  assert.deepEqual(labels(Object.values(FEATURE_LINKS)), ['Watchlist', 'Research', 'Alerts', 'Model Lab'])
  assert.equal(ACCOUNT_MENU_TILES.length, 2)
})

test('a visitor finds a destination behind a feature at the end of Today, only when the server sent it', () => {
  const today = HEADER_MENUS.find((menu) => menu.key === 'today')!
  const added = (signedIn: boolean) => {
    const menus = siteMenus(Object.values(FEATURE_LINKS), signedIn)
    assert.deepEqual(menus.map((menu) => menu.key), HEADER_MENUS.map((menu) => menu.key))
    const labels = menus.find((menu) => menu.key === 'today')!.tiles.map((tile) => tile.label)
    assert.deepEqual(labels.slice(0, today.tiles.length), today.tiles.map((tile) => tile.label))
    return labels.slice(today.tiles.length)
  }
  for (const signedIn of [false, true]) assert.equal(siteMenus([], signedIn), HEADER_MENUS)
  assert.deepEqual(added(false), ['Companies', 'Alerts', 'Model Lab'])
  // An account has its own menu for the others, so no destination is in both.
  assert.deepEqual(added(true), ['Companies'])
  // The menu every other reader gets is left as it was.
  assert.equal(today.tiles.length, 5)
})

test('a page behind a feature names itself in the header, and takes its name back when it goes', () => {
  const leaveLab = setHeaderPlace(FEATURE_LINKS.lab)
  assert.equal(headerPlace()?.label, 'Model Lab')
  // The next page can arrive before the last one goes: the later name stays.
  const leaveAlerts = setHeaderPlace(FEATURE_LINKS.alerts)
  leaveLab()
  assert.equal(headerPlace()?.label, 'Alerts')
  leaveAlerts()
  assert.equal(headerPlace(), null)
})

const today = { key: 'today' }
const account = { key: 'account' }
const extra = { key: 'extra' }

test('opening a menu leaves nothing behind; switching sends the open one out', () => {
  const opened = showMenu(emptyStage(), today, false)
  assert.equal(opened.current?.menu, today)
  assert.equal(opened.current?.via, 'open')
  assert.equal(opened.leaving, null)

  const switched = showMenu(opened, account, true)
  assert.equal(switched.current?.menu, account)
  assert.equal(switched.current?.via, 'switch')
  assert.equal(switched.leaving, opened.current, 'the open menu leaves as it was')

  // Opening from closed while the last menu still collapses replaces it outright.
  assert.equal(showMenu(opened, account, false).leaving, null)
})

test('rapid presses never stack copies of a menu, and a menu that comes back is a fresh arrival', () => {
  const opened = showMenu(emptyStage(), today, false)
  const away = showMenu(opened, account, true)
  const back = showMenu(away, today, true)
  assert.equal(back.current?.menu, today)
  assert.equal(back.leaving, away.current)
  assert.notEqual(back.current?.id, opened.current?.id, 'a new element, not the leaving one pulled back')
  assert.notEqual(back.current?.menu.key, back.leaving?.menu.key)

  // The same menu again changes nothing, so its entrance does not replay.
  assert.equal(showMenu(back, today, true), back)
  // A fresh copy of the same menu (the account email arriving) keeps its arrival.
  const refreshed = showMenu(back, { key: 'today' }, true)
  assert.equal(refreshed.current?.id, back.current?.id)
  assert.equal(refreshed.current?.via, back.current?.via)
})

test('a settle only clears the switch it was scheduled for', () => {
  const first = showMenu(showMenu(emptyStage(), today, false), account, true)
  const second = showMenu(first, extra, true)
  assert.equal(settleMenu(second, first.step), second, 'a stale settle is ignored')
  const settled = settleMenu(second, second.step)
  assert.equal(settled.leaving, null)
  assert.equal(settled.current, second.current, 'settling never changes how the menu arrived')

  const closed = clearMenu(second)
  assert.deepEqual([closed.current, closed.leaving], [null, null])
  assert.equal(clearMenu(closed), closed)
})
