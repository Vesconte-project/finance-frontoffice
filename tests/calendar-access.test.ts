import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { CALENDAR_CATEGORIES, calendarFocus, calendarHref, eventCategory, humanWeek, keepCompanies, keepSector, readableTitle, sectorCounts, resolveCalendarWindow, weekStart } from '../lib/calendar-model'

const TODAY = '2026-10-08' // a Thursday

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

test('weeks run Monday to Sunday', () => {
  assert.equal(weekStart('2026-10-08'), '2026-10-05')
  assert.equal(weekStart('2026-10-05'), '2026-10-05')
  assert.equal(weekStart('2026-10-11'), '2026-10-05')
  assert.equal(weekStart('2026-11-01'), '2026-10-26')
  assert.equal(humanWeek('2026-10-05'), 'Oct 5 – 11, 2026')
  // Inside the current year the year goes without saying.
  assert.equal(humanWeek('2026-10-05', '2026-10-08'), 'Oct 5 – 11')
  assert.equal(humanWeek('2026-10-05', '2027-01-04'), 'Oct 5 – 11, 2026')
  assert.equal(humanWeek('2026-10-26'), 'Oct 26 – Nov 1, 2026')
  assert.equal(humanWeek('2026-12-28'), 'Dec 28, 2026 – Jan 3, 2027')
})

test('public readers can open week and month without a session input', () => {
  const current=resolveCalendarWindow({today:TODAY})
  assert.equal(current.start,'2026-10-05')
  const next=resolveCalendarWindow({week:'2026-10-14',today:TODAY})
  assert.deepEqual({start:next.start,end:next.end},{start:'2026-10-12',end:'2026-10-18'})
  const month=resolveCalendarWindow({view:'month',month:'2026-11',today:TODAY})
  assert.deepEqual({start:month.start,end:month.end},{start:'2026-11-01',end:'2026-11-30'})
  assert.equal('locked' in month,false)
})

test('malformed input falls back to the current week', () => {
  for (const week of ['2026-13-01', '2026-02-30', 'next', '']) {
    const shown = resolveCalendarWindow({ week, today: TODAY })
    assert.equal(shown.start, '2026-10-05')
  }
  assert.equal(resolveCalendarWindow({ view: 'year', today: TODAY }).view, 'week')
})

test('calendar links keep the view and the week', () => {
  assert.equal(calendarHref({ category: 'all', view: 'week', week: '2026-10-05' }), '/calendar?week=2026-10-05')
  assert.equal(calendarHref({ category: 'earnings', view: 'month', month: '2026-10', day: '2026-10-08' }), '/calendar/earnings?view=month&month=2026-10&day=2026-10-08')
  assert.equal(calendarHref({ category: 'earnings', view: 'week', week: '2026-10-05', day: '2026-10-08' }), '/calendar/earnings?week=2026-10-05&day=2026-10-08')
  assert.equal(readableTitle('cash_dividend ex-date'), 'Cash dividend ex-date')
})

test('public calendar windows are fetched and the full index stays on the server', () => {
  const landing = readRepoFile('components/calendar/CalendarLanding.tsx')
  // A week is read whole and once; its types are chosen in the browser.
  assert.match(landing, /getWholeCalendarRange\(range, 'all'\)/)
  assert.doesNotMatch(landing, /shown\.locked|calendar_locked_sign_up/)
  assert.match(readRepoFile('lib/calendar-names.ts'), /^import 'server-only'/)
  // The month grid no longer shows a bare count without saying what it counts.
  assert.doesNotMatch(readRepoFile('components/calendar/EventCalendar.tsx'), /styles\.count/)
})

test('the companies filter reads only a watchlist or a well-formed ticker', () => {
  assert.deepEqual(calendarFocus({ list: 'watchlist' }), { list: 'watchlist' })
  assert.deepEqual(calendarFocus({ around: ' lly ' }), { around: 'LLY' })
  assert.deepEqual(calendarFocus({ around: 'TCS.NS' }), { around: 'TCS.NS' })
  for (const around of ['', '<script>', 'A B', 'X'.repeat(20)]) assert.deepEqual(calendarFocus({ around }), {})
  assert.equal(calendarHref({ category: 'earnings', view: 'week', week: '2026-10-05', focus: { around: 'LLY' } }), '/calendar/earnings?around=LLY&week=2026-10-05')
})

test('narrowing keeps the named companies and every economic release', () => {
  const events = [
    { id: '1', symbol: 'LLY' },
    { id: '2', symbol: 'NVO' },
    { id: '3', symbol: 'AAPL' },
    { id: '4', symbol: null },
  ]
  assert.deepEqual(keepCompanies(events, null).map((event) => event.id), ['1', '2', '3', '4'])
  assert.deepEqual(keepCompanies(events, new Set(['LLY', 'NVO'])).map((event) => event.id), ['1', '2', '4'])
  // The watchlist comes from the viewer's own session, read on the server, and
  // related companies are not read at all for a signed-out viewer.
  const focus = readRepoFile('lib/calendar-focus.ts')
  assert.match(focus, /^import 'server-only'/)
  assert.ok(focus.indexOf("if (!signedIn) return { kind: 'around'") < focus.indexOf('getAtlasCompany(center'))
  assert.match(readRepoFile('components/calendar/CalendarLanding.tsx'), /keepCompanies\(fetched\.events, kept\)/)
})

test('a sector keeps its companies and the economic releases', () => {
  const sectors = new Map([['AAPL', 'Technology'], ['MSFT', 'Technology'], ['KO', 'Consumer Defensive']])
  const events = [{ symbol: 'AAPL' }, { symbol: 'KO' }, { symbol: 'MSFT' }, { symbol: 'TCS.NS' }, { symbol: null }]
  assert.deepEqual(sectorCounts(events, sectors), [{ sector: 'Technology', count: 2 }, { sector: 'Consumer Defensive', count: 1 }])
  assert.deepEqual(keepSector(events, 'Technology', sectors).map((event) => event.symbol), ['AAPL', 'MSFT', null])
  assert.equal(keepSector(events, 'Technology', null).length, 5)
  assert.deepEqual(calendarFocus({ sector: 'Consumer Defensive', list: 'watchlist' }), { list: 'watchlist', sector: 'Consumer Defensive' })
  assert.deepEqual(calendarFocus({ sector: '<b>' }), {})
  assert.equal(calendarHref({ category: 'all', view: 'week', week: '2026-10-05', focus: { sector: 'Technology' } }), '/calendar?sector=Technology&week=2026-10-05')
})

test('the calendar reads earnings, dividends and releases; splits stay on the company page and other domains are left out', () => {
  assert.equal(eventCategory('earningsEvents', 'earnings', 'Earnings 2026Q3'), 'earnings')
  assert.equal(eventCategory('corporateActions', 'cash_dividend', 'cash_dividend ex-date'), 'dividends')
  assert.equal(eventCategory('corporateActions', 'split', 'split ex-date'), 'company')
  assert.equal(eventCategory('economicReleases', 'release', 'CPI'), 'macro')
  for (const domain of ['investorEvents', 'fundDistributions', 'fundRebalances', 'guidance', 'somethingNew']) {
    assert.equal(eventCategory(domain, 'earnings', 'Earnings call'), null)
  }
  assert.deepEqual(CALENDAR_CATEGORIES.map((item) => item.key), ['all', 'earnings', 'dividends', 'macro'])
})
