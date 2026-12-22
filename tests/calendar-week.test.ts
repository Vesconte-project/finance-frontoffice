import assert from 'node:assert/strict'
import test from 'node:test'
import { boardDays, boardEvent, countKinds, dayGroups, filterDays, firstOfGroups, namedCompany, openingDay, shortCompanyName, type BoardEvent } from '../lib/calendar-board'
import { getWholeCalendarRange } from '../lib/calendar-events'
import type { CalendarEvent } from '../lib/calendar-model'
import { daySky, miniatures } from '../lib/calendar-sky'

const WEEK = '2026-11-02'

function event(symbol: string | null, over: Partial<CalendarEvent> = {}): CalendarEvent {
  return { id: `${over.category ?? 'earnings'}:${symbol ?? over.title}:${over.date ?? WEEK}`, date: WEEK, title: 'Earnings 2026Q3', category: 'earnings', symbol, source: null, detail: null, ...over }
}

function board(events: CalendarEvent[], own: string[] = [], names: Record<string, string> = {}): BoardEvent[] {
  return events.map((item) => boardEvent(item, names, new Set(own)))
}

test('a company is drawn by its name without the legal form, and never re-cased', () => {
  assert.equal(shortCompanyName('Apple Inc.'), 'Apple')
  assert.equal(shortCompanyName('Booking Holdings Inc.'), 'Booking Holdings')
  assert.equal(shortCompanyName('eBay Inc'), 'eBay')
  assert.equal(shortCompanyName('AMD'), 'AMD')
})

test('a day opens with the reader’s companies, then results by size, then dividends', () => {
  const [monday] = boardDays(WEEK, board([
    event('SMALL', { marketCapUsd: 2e9 }),
    event('PAYS', { category: 'dividends', marketCapUsd: 9e11 }),
    event('UNKNOWN'),
    event('BIG', { marketCapUsd: 3e12 }),
    event('MINE', { marketCapUsd: 1e9 }),
  ], ['MINE']))
  assert.deepEqual(monday.companies.map((item) => item.symbol), ['MINE', 'BIG', 'SMALL', 'UNKNOWN', 'PAYS'])
})

test('one company, day and type is one event, and other days stay out', () => {
  const days = boardDays(WEEK, board([
    event('AAPL', { id: 'a' }), event('AAPL', { id: 'b' }), event('AAPL', { id: 'c', category: 'dividends' }),
    event('LATE', { date: '2026-11-09' }),
    event(null, { category: 'macro', title: 'Jobless claims' }),
  ]))
  assert.equal(days.length, 7)
  assert.deepEqual(countKinds(days), { all: 3, earnings: 1, dividends: 1, macro: 1 })
})

test('sizes are named as ranges, and an unknown size is never drawn as the smallest', () => {
  const [monday] = boardDays(WEEK, board([
    event('BIG', { marketCapUsd: 1e11 }), event('MID', { marketCapUsd: 1e10 }), event('LOW', { marketCapUsd: 5e9 }), event('NONE'), event('ZERO', { marketCapUsd: 0 }),
  ]))
  assert.deepEqual(dayGroups(monday.companies).map((group) => [group.label, group.events.map((item) => item.symbol)]), [
    ['Over $100B', ['BIG']], ['$10B to $100B', ['MID']], ['Under $10B', ['LOW']], ['Size not known', ['NONE', 'ZERO']],
  ])
  // With no size at all there is no range to name.
  const [bare] = boardDays(WEEK, board([event('A'), event('B')]))
  assert.deepEqual(dayGroups(bare.companies).map((group) => group.label), [null])
})

test('a long list is cut across its groups and keeps the company chosen', () => {
  const many = Array.from({ length: 12 }, (_, index) => event(`S${String(index).padStart(2, '0')}`, { marketCapUsd: 5e9 - index }))
  const [monday] = boardDays(WEEK, board([event('BIG', { marketCapUsd: 2e11 }), ...many]))
  const kept = monday.companies[10]
  const shown = firstOfGroups(dayGroups(monday.companies), 4, kept.id).flatMap((group) => group.events.map((item) => item.symbol))
  assert.deepEqual(shown, ['BIG', 'S00', 'S01', 'S02', kept.symbol])
})

test('the type, the watchlist and a search narrow the week already read', () => {
  const days = boardDays(WEEK, board([
    event('PFE', { marketCapUsd: 1e11, sector: 'Healthcare' }), event('AAPL', { sector: 'Technology' }), event('KO', { category: 'dividends' }), event(null, { category: 'macro', title: 'Jobless claims' }),
  ], ['PFE'], { PFE: 'Pfizer Inc.' }))
  const seen = (kind: 'all' | 'dividends' | 'macro', own: boolean, find: string) => {
    const [day] = filterDays(days, { kind, own, find })
    return [...day.companies, ...day.releases].map((item) => item.symbol ?? item.name)
  }
  assert.deepEqual(seen('dividends', false, ''), ['KO'])
  assert.deepEqual(seen('macro', false, ''), ['Jobless claims'])
  assert.deepEqual(seen('all', true, ''), ['PFE'])
  assert.deepEqual(seen('all', false, ' pfiz'), ['PFE'])
  assert.deepEqual(seen('all', false, 'nobody'), [])
  const [tech] = filterDays(days, { kind: 'all', own: false, find: '', sector: 'tech' })
  assert.deepEqual([tech.companies.map((item) => item.symbol), tech.releases.length], [['AAPL'], 0])
  assert.equal(namedCompany(days, 'pfiz'), 'PFE')
  assert.equal(namedCompany(days, 'TSLA'), 'TSLA')
  assert.equal(namedCompany(days, 'nobody'), null)
  assert.equal(namedCompany(days, ''), null)
})

test('a phone opens on today, else on the day of the largest company', () => {
  const days = boardDays(WEEK, board([event('A', { marketCapUsd: 1e9 }), event('B', { date: '2026-11-04', marketCapUsd: 1e12 })]))
  assert.equal(openingDay(days, '2026-11-03'), '2026-11-03')
  assert.equal(openingDay(days, '2026-12-22'), '2026-11-04')
})

test('the figures shown are the ones published: missing is left out, pence become pounds', () => {
  const [reported, expected, silent, pence, noCurrency] = board([
    event('A', { epsActual: -0.5, epsEstimate: 1.25 }),
    event('B', { epsEstimate: 0 }),
    event('C'),
    event('D.L', { category: 'dividends', cashAmount: 12.5, currency: 'GBp' }),
    event('E', { category: 'dividends', cashAmount: 0.3, currency: null }),
  ])
  assert.equal(reported.eps, 'EPS -0.50, est. 1.25')
  assert.equal(expected.eps, 'EPS est. 0.00')
  assert.equal(silent.eps, null)
  assert.equal(pence.amount, '£0.13')
  assert.equal(noCurrency.amount, null)
})

test('a constellation holds every company inside its field, and the largest is the largest circle', () => {
  const events = Array.from({ length: 130 }, (_, index) => event(`S${index}`, { marketCapUsd: 3e12 / (index + 1) ** 2 }))
  const [monday] = boardDays(WEEK, board(events))
  for (const shape of ['band', 'column', 'field'] as const) {
    const sky = daySky(monday, shape)
    assert.equal(sky.nodes[0].event.symbol, 'S0')
    for (const node of sky.nodes) {
      assert.ok(node.r <= sky.nodes[0].r)
      assert.ok(node.x - node.r >= -1 && node.x + node.r <= sky.width + 1 && node.y - node.r >= -1 && node.y + node.r <= sky.height + 1, `${shape} ${node.event.symbol}`)
    }
    const dots = sky.paths.reduce((count, path) => count + path.d.split('M').length - 1, 0)
    assert.equal(sky.nodes.length + dots, 130)
    // The server and the browser must draw the same circles.
    assert.deepEqual(daySky(monday, shape), sky)
  }
  const drawn = miniatures(boardDays(WEEK, board(events)), 'small')
  assert.equal(drawn.length, 7)
  assert.deepEqual(drawn[1], [])
})

test('a week cut by the read limit is read in halves, and a failed read is never an empty week', async () => {
  const original = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, clerk: process.env.CLERK_SECRET_KEY, key: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  console.error = () => {}
  const reads: string[] = []
  let failFrom = Infinity
  globalThis.fetch = async (input) => {
    const params = new URL(String(input)).searchParams
    const start = params.get('startDate')!, end = params.get('endDate')!
    reads.push(`${start}..${end}`)
    if (reads.length >= failFrom) return new Response('{}', { status: 400 })
    // As the API does: at most three days fit, and a cut read keeps the latest.
    const days = Array.from({ length: 7 }, (_, index) => `2026-11-0${index + 2}`).filter((day) => day >= start && day <= end)
    const rows = days.slice(-3).map((day) => ({ domain: 'earningsEvents', eventId: day, symbol: 'ACME', eventType: 'earnings', title: 'Earnings', occursAt: day, occursAtRole: 'report_date', source: null, marketCapUsd: 5e9 }))
    return new Response(JSON.stringify({ available: true, reason: null, unavailableDomains: [], truncated: days.length > 3, rows }), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const whole = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all')
    assert.equal(whole.truncated, false)
    assert.deepEqual(whole.events.map((item) => item.date), ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'])
    assert.equal(whole.events[0].marketCapUsd, 5e9)

    // A half that fails leaves the first read, still marked as cut.
    reads.length = 0
    failFrom = 2
    const partial = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all')
    assert.deepEqual([partial.available, partial.truncated, partial.events.length], [true, true, 3])

    reads.length = 0
    failFrom = 1
    const failed = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all')
    assert.deepEqual([failed.available, failed.events.length], [false, 0])
  } finally {
    globalThis.fetch = original.fetch
    console.error = original.error
    for (const [key, value] of Object.entries({ BACKEND_BASE_URL: original.base, CLERK_SECRET_KEY: original.clerk, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: original.key })) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
