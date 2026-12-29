import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import test from 'node:test'
import { guessedDay } from '../lib/reader-day'

/** The marks that the script and the code put on a page in one place of the world, at one instant. */
function marks(place: string, now: string): [string, string] {
  const code = `
    const { MARK_TODAY, markToday, readerDay } = require(${JSON.stringify(path.join(__dirname, '../lib/reader-day.js'))})
    const RealDate = Date, now = ${Date.parse(now)}
    globalThis.Date = class extends RealDate { constructor(...value) { super(...(value.length ? value : [now])) } static now() { return now } }
    const styles = []
    globalThis.document = { getElementById: (id) => styles.find((style) => style.id === id) ?? null, createElement: () => ({}), head: { appendChild: (style) => (styles.push(style), style) } }
    ;(0, eval)(MARK_TODAY)
    const [script] = styles.map((style) => style.textContent)
    markToday(readerDay())
    if (styles.length !== 1) throw new Error('two marks')
    process.stdout.write(JSON.stringify([script, styles[0].textContent]))
  `
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8', env: { ...process.env, TZ: place } }))
}

test('Today is the day of the reader, and the script before the first paint marks the same one as the page after it', () => {
  // One instant, three days on the calendars of its readers.
  for (const [place, day] of [['Pacific/Kiritimati', '2026-12-10'], ['Asia/Tokyo', '2026-12-09'], ['UTC', '2026-12-09'], ['America/New_York', '2026-12-09'], ['Pacific/Pago_Pago', '2026-12-08']]) {
    const instant = place === 'America/New_York' ? '2026-12-10T04:30:00Z' : '2026-12-09T10:30:00Z'
    const [script, page] = marks(place, instant)
    assert.equal(script, `[data-date="${day}"]{--today:;}`, place)
    assert.equal(page, script, place)
  }
})

test('the server opens the week of the place that the request came from', () => {
  const at = new Date('2026-12-13T23:30:00Z'), from = (place: string | null) => guessedDay({ get: () => place }, at)
  // It is already Monday in Tokyo.
  assert.deepEqual([from('Asia/Tokyo'), from('America/New_York'), from(null), from('Nowhere/At_all')], ['2026-12-14', '2026-12-13', '2026-12-13', '2026-12-13'])
})
