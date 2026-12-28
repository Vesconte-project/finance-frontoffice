import assert from 'node:assert/strict'
import test from 'node:test'
import { boardDays, boardEvent, countKinds, dayGroups, filterDays, firstOfGroups, namedCompany, openingDay, shortCompanyName, type BoardEvent } from '../lib/calendar-board'
import { getWholeCalendarRange } from '../lib/calendar-events'
import type { CalendarEvent } from '../lib/calendar-model'
import { KIND_NAME, onDay, type WhenKind } from '../lib/when'
import { daySky, miniatures } from '../lib/calendar-sky'

const WEEK = '2026-11-02'

function event(symbol: string | null, over: Partial<CalendarEvent> = {}): CalendarEvent {
  const category = over.category ?? 'earnings', kind: WhenKind = over.kind ?? (category === 'earnings' ? 'results' : category === 'dividends' ? 'ex_dividend' : 'release')
  return { id: `${category}:${symbol ?? over.title}:${over.date ?? WEEK}`, date: WEEK, title: 'Earnings 2026Q3', category, symbol, source: null, kind, kindName: KIND_NAME[kind], when: onDay(over.date ?? WEEK), again: false, ...over }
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
  assert.equal(pence.amount, '£0.125')
  assert.equal(noCurrency.amount, null)
  // A fraction of a cent, a penny or a yen is an amount, not nothing.
  const small = board([[0.0035, 'USD'], [0.4, 'GBp'], [22.5, 'JPY'], [35, 'JPY'], [0.2575, 'USD'], [0, 'USD']].map(([cashAmount, currency]) => event('S', { category: 'dividends', cashAmount: cashAmount as number, currency: currency as string })))
  assert.deepEqual(small.map((item) => item.amount), ['$0.0035', '£0.004', '¥22.5', '¥35', '$0.26', '$0.00'])
  assert.equal(board([event('S', { epsActual: -0.004 })])[0].eps, 'EPS -0.004')
  assert.equal(board([event('S', { category: 'dividends', cashAmount: -0.05, currency: 'USD' })])[0].amount, '$-0.05')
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

test('a week too full for its miniatures draws every day, not only the first', () => {
  for (const size of ['small', 'large'] as const) {
    for (const count of [160, 500]) {
      const events = [2, 3, 4, 5, 6].flatMap((day) => Array.from({ length: count }, (_, index) => event(`S${index}`, { date: `2026-11-0${day}`, marketCapUsd: 3e12 / (index + 1) ** 2 })))
      const drawn = miniatures(boardDays(WEEK, board(events)), size).slice(0, 5).map((paths) => paths.reduce((dots, path) => dots + path.d.split('M').length - 1, 0))
      assert.equal(new Set(drawn).size, 1, `${size} ${count}: ${drawn}`)
      assert.ok(drawn[0] >= Math.min(count, 160), `${size} ${count}: ${drawn}`)
    }
  }
})

test('a dividend is drawn at its company’s size, as an outline', () => {
  const [monday] = boardDays(WEEK, board([event('PAYS', { category: 'dividends', marketCapUsd: 3e11 }), event('REPORTS', { marketCapUsd: 1e11 })]))
  const { nodes } = daySky(monday, 'field')
  assert.deepEqual(nodes.map((node) => node.event.symbol), ['PAYS', 'REPORTS'])
  assert.ok(nodes[0].r > nodes[1].r)
  assert.deepEqual(miniatures([monday], 'large')[0].map((path) => path.hollow).sort(), [false, true])
})

test('a cut read is read in parts, even when the API does not say it was cut, and a failed read is never an empty week', async () => {
  const original = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, clerk: process.env.CLERK_SECRET_KEY, key: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  console.error = () => {}
  const reads: string[] = []
  let failFrom = Infinity, silent = false
  let down: string[] = []
  globalThis.fetch = async (input) => {
    const params = new URL(String(input)).searchParams
    const start = params.get('startDate')!, end = params.get('endDate')!
    reads.push(`${start}..${end}`)
    if (reads.length >= failFrom) return new Response('{}', { status: 400 })
    if (silent) {
      const dates = Array.from({ length: 14 }, (_, index) => `2026-11-${String(index + 2).padStart(2, '0')}`).filter((day) => day >= start && day <= end)
      const rows = dates.flatMap((day) => Array.from({ length: 80 }, (_, index) => ({ domain: 'earningsEvents', eventId: `${day}-${index}`, symbol: `S${index}`, eventType: 'earnings', title: 'Earnings', occursAt: day, occursAtRole: 'report_date', source: null })))
      return new Response(JSON.stringify({ available: true, reason: null, unavailableDomains: [], truncated: false, rows: rows.slice(-500) }), { headers: { 'Content-Type': 'application/json' } })
    }
    // At most three days fit, and a cut read keeps the latest.
    const days = Array.from({ length: 7 }, (_, index) => `2026-11-0${index + 2}`).filter((day) => day >= start && day <= end)
    const rows = days.slice(-3).map((day) => ({ domain: 'earningsEvents', eventId: day, symbol: 'ACME', eventType: 'earnings', title: 'Earnings', occursAt: day, occursAtRole: 'report_date', source: null, marketCapUsd: 5e9 }))
    return new Response(JSON.stringify({ available: true, reason: null, unavailableDomains: down, truncated: days.length > 3, rows }), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const whole = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all', WEEK)
    assert.equal(whole.truncated, false)
    assert.deepEqual(whole.events.map((item) => item.date), ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'])
    assert.equal(whole.events[0].marketCapUsd, 5e9)

    // The API can cut a read at 500 rows and still answer `truncated: false` (ENG-1372).
    reads.length = 0
    silent = true
    const quiet = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-15' }, 'earnings', WEEK)
    assert.deepEqual([quiet.truncated, quiet.events.length], [false, 14 * 80])
    assert.deepEqual(reads.slice(0, 3), ['2026-11-02..2026-11-15', '2026-11-02..2026-11-08', '2026-11-09..2026-11-15'])
    silent = false

    // A source that did not answer is named as missing.
    reads.length = 0
    down = ['earningsEvents', 'somethingElse']
    assert.deepEqual((await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-03' }, 'all', WEEK)).missingKinds, ['earnings'])
    down = []

    // A half that fails leaves the first read, still marked as cut.
    reads.length = 0
    failFrom = 2
    const partial = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all', WEEK)
    assert.deepEqual([partial.available, partial.truncated, partial.events.length], [true, true, 3])

    reads.length = 0
    failFrom = 1
    const failed = await getWholeCalendarRange({ start: '2026-11-02', end: '2026-11-08' }, 'all', WEEK)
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

/** The events of one answer of the backend, as the calendar reads them. */
async function eventsOf(rows: object[]): Promise<CalendarEvent[]> {
  const original = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL }
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  globalThis.fetch = async () => new Response(JSON.stringify({ available: true, reason: null, unavailableDomains: [], truncated: false, rows: rows.map((row) => ({ symbol: null, source: null, ...row })) }), { headers: { 'Content-Type': 'application/json' } })
  try { return (await getWholeCalendarRange({ start: '2026-12-07', end: '2026-12-13' }, 'all', '2026-12-08')).events }
  finally {
    globalThis.fetch = original.fetch
    if (original.base === undefined) delete process.env.BACKEND_BASE_URL
    else process.env.BACKEND_BASE_URL = original.base
  }
}
const WHEN = { day: '2026-12-10', hour: '08:30', until: null, lastDay: null, hourIs: 'usual', timezone: 'America/New_York', at: '2026-12-10T13:30:00Z', state: 'to_come', dayIs: 'scheduled', knownOn: '2026-12-08' }
const RELEASE = { domain: 'economicReleases', eventId: 'macro:us-gdp:2026-10-01:2026-12-10', eventType: 'economic_release', title: 'US GDP', occursAt: '2026-12-10', kindName: 'Economic release', when: WHEN, again: false }

test('a release and a meeting have their name, and say when only once opened', async () => {
  const [first, full, bank, results] = board(await eventsOf([
    RELEASE,
    { ...RELEASE, eventId: 'macro:us-gdp:2026-09-01:2026-12-10', again: true },
    { domain: 'centralBankMeetings', eventId: 'riksbank:2026-12-10', eventType: 'meeting', title: 'Riksbank', occursAt: '2026-12-10', kindName: 'Central bank meeting', when: { ...WHEN, hour: '09:30', hourIs: 'exact', timezone: 'Europe/Stockholm', at: '2026-12-10T08:30:00Z', dayIs: 'tentative' } },
    { domain: 'earningsEvents', eventId: 'r', symbol: 'ACME', eventType: 'earnings', title: 'Earnings 2026Q4 estimated', occursAt: '2026-12-10', kindName: 'Results', when: { ...WHEN, hour: null, hourIs: 'not_known', timezone: null, at: null, dayIs: 'expected' } },
  ]))
  assert.deepEqual([first, full, bank].map((item) => [item.name, item.what, item.kind, item.line]), [
    ['US GDP', 'Economic release', 'macro', 'Dec 10, 2026 · 08:30, New York time'],
    ['US GDP, full figures', 'Economic release', 'macro', 'Dec 10, 2026 · 08:30, New York time'],
    ['Riksbank', 'Central bank meeting', 'macro', 'Dec 10, 2026 · 09:30, Stockholm time · the day may still move'],
  ])
  assert.deepEqual([first.technical, first.left], ['13:30 UTC · usual hour of the source · read on Dec 8, 2026', { state: 'to_come', at: '2026-12-10T13:30:00Z', hourIs: 'usual' }])
  assert.deepEqual([results.what, results.line, results.left], ['Results', 'Dec 10, 2026 · hour not known · expected day', null])
  // The first estimate and the full figures of one day are two lines, and one release told twice is one.
  assert.deepEqual(boardDays('2026-12-07', [first, first, full, bank])[3].releases.map((item) => item.name), ['Riksbank', 'US GDP', 'US GDP, full figures'])
})

test('an answer without the block has the day, and says nothing of the hour', async () => {
  const [release, results, paid] = board(await eventsOf([
    { domain: 'economicReleases', eventId: 'GDP:2026-10', eventType: 'economic_release', title: 'US GDP', occursAt: '2026-12-10T13:30:00Z' },
    { domain: 'earningsEvents', eventId: 'r', symbol: 'ACME', eventType: 'earnings', title: 'Earnings 2026Q4 estimated', occursAt: '2026-12-10' },
    { domain: 'corporateActions', eventId: 'd', symbol: 'ACME', eventType: 'cash_dividend', title: 'cash_dividend ex-date', occursAt: '2026-12-07' },
  ]))
  assert.deepEqual([release, results].map((item) => [item.date, item.what, item.line, item.technical, item.left]), [
    ['2026-12-10', 'Economic release', 'Dec 10, 2026', null, null], ['2026-12-10', 'Results', 'Dec 10, 2026', null, null],
  ])
  assert.deepEqual([paid.what, paid.line], ['Ex-dividend date', 'Dec 7, 2026 · ex-dividend date: whoever buys from this day on does not get it'])
})

test('an event is on the day of its place, and a block that cannot be read takes no event away', async () => {
  const [tokyo, broken, ...rest] = await eventsOf([
    { ...RELEASE, title: 'Japan GDP', occursAt: '2026-12-08T23:50:00Z', when: { ...WHEN, day: '2026-12-09', hour: '08:50', timezone: 'Asia/Tokyo', at: '2026-12-08T23:50:00Z' } },
    { ...RELEASE, when: { ...WHEN, day: 'soon' } },
    { ...RELEASE, domain: 'somethingNew' }, { ...RELEASE, occursAt: null },
  ])
  assert.deepEqual([tokyo.date, boardEvent(tokyo, {}, new Set()).line], ['2026-12-09', 'Dec 9, 2026 · 08:50, Tokyo time'])
  assert.deepEqual([broken.date, boardEvent(broken, {}, new Set()).line, rest.length], ['2026-12-10', 'Dec 10, 2026', 0])
})
