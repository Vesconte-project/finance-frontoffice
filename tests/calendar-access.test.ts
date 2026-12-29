import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { CALENDAR_CATEGORIES, CALENDAR_SECTORS, calendarFocus, calendarHorizon, calendarHref, eventCategory, eventKind, humanWeek, keepCompanies, keepSector, sectorKey, resolveCalendarWindow, monthBounds, shiftDay, weekStart } from '../lib/calendar-model'

/** The sector names of the market data, as the backend lists them (`app/weekly_ranking.py`). */
const MARKET_SECTORS = ['Technology', 'Healthcare', 'Financial Services', 'Consumer Defensive', 'Industrials', 'Energy', 'Consumer Cyclical', 'Communication Services', 'Utilities', 'Basic Materials', 'Real Estate']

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

test('an address past what the calendar serves opens on its edge', () => {
  const { first, last } = calendarHorizon(TODAY)
  for (const week of ['1990-01-01', '2099-01-01', '9999-12-31']) {
    const shown = resolveCalendarWindow({ week, today: TODAY })
    // Whole inside it: a day that was never read would be drawn as an empty one.
    assert.ok(shown.start >= first && shown.end <= last, `${week} opened ${shown.start}`)
  }
  assert.equal(resolveCalendarWindow({ view: 'month', month: '2099-01', today: TODAY }).month, '2027-09')
  assert.equal(resolveCalendarWindow({ view: 'month', month: '1999-01', today: TODAY }).month, '2025-11')
  // Whatever the day, the edges are whole weeks and months, and one more step would leave the horizon.
  for (let ahead = 0; ahead < 400; ahead += 1) {
    const edge = calendarHorizon(shiftDay(TODAY, ahead))
    assert.ok(edge.firstWeek >= edge.first && shiftDay(edge.firstWeek, -7) < edge.first)
    assert.ok(shiftDay(edge.lastWeek, 6) <= edge.last && shiftDay(edge.lastWeek, 13) > edge.last)
    assert.equal(weekStart(edge.firstWeek), edge.firstWeek)
    assert.ok(weekStart(monthBounds(edge.firstMonth).start) >= edge.firstWeek && weekStart(monthBounds(edge.lastMonth).end) <= edge.lastWeek)
    assert.ok(edge.firstMonth < shiftDay(edge.first, 45).slice(0, 7) + '-' && edge.lastMonth >= shiftDay(edge.last, -45).slice(0, 7))
  }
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
})

test('public calendar windows are fetched and the full index stays on the server', () => {
  const landing = readRepoFile('components/calendar/CalendarLanding.tsx')
  // A week is read whole and once; its types are chosen in the browser.
  assert.match(landing, /getWholeCalendarRange\(range, isMonth \? category : 'all', frame\.today\)/)
  assert.doesNotMatch(landing, /shown\.locked|calendar_locked_sign_up/)
  assert.match(readRepoFile('lib/calendar-names.ts'), /^import 'server-only'/)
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

test('a stored sector is one of six colours, and an unknown one has none', () => {
  assert.equal(sectorKey('Technology'), 'tech')
  assert.equal(sectorKey('Communication Services'), 'tech')
  assert.equal(sectorKey('Consumer Defensive'), 'consumer')
  assert.equal(sectorKey(' basic materials '), 'resources')
  for (const sector of [null, undefined, '', 'Something new']) assert.equal(sectorKey(sector), null)
  // Every market sector has a colour, and no sector has two.
  for (const sector of MARKET_SECTORS) assert.equal(CALENDAR_SECTORS.filter((item) => item.includes.includes(sector.toLowerCase())).length, 1, sector)
  const events = [{ id: 1, sector: 'Technology' }, { id: 2, sector: 'Energy' }, { id: 3, sector: null }]
  assert.deepEqual(keepSector(events, 'tech').map((event) => event.id), [1])
  assert.equal(keepSector(events, undefined).length, 3)
  assert.deepEqual(calendarFocus({ sector: 'health', list: 'watchlist' }), { list: 'watchlist', sector: 'health' })
  assert.deepEqual(calendarFocus({ sector: '<b>' }), {})
  assert.equal(calendarHref({ category: 'all', view: 'week', week: '2026-10-05', focus: { sector: 'tech' } }), '/calendar?sector=tech&week=2026-10-05')
})

test('the calendar reads results, dividends, releases and meetings; splits stay on the company page and other domains are left out', () => {
  const placed = (domain: string, type: string, title: string) => { const kind = eventKind(domain, type, title); return [kind, kind && eventCategory(kind)] }
  assert.deepEqual(placed('earningsEvents', 'earnings', 'Earnings 2026Q3'), ['results', 'earnings'])
  assert.deepEqual(placed('corporateActions', 'cash_dividend', 'cash_dividend ex-date'), ['ex_dividend', 'dividends'])
  assert.deepEqual(placed('corporateActions', 'split', 'split ex-date'), ['split', 'company'])
  assert.deepEqual(placed('economicReleases', 'economic_release', 'US inflation'), ['release', 'macro'])
  assert.deepEqual(placed('centralBankMeetings', 'meeting', 'Federal Reserve'), ['meeting', 'macro'])
  for (const domain of ['investorEvents', 'fundDistributions', 'fundRebalances', 'guidance', 'somethingNew']) {
    assert.equal(eventKind(domain, 'earnings', 'Earnings call'), null)
  }
  assert.deepEqual(CALENDAR_CATEGORIES.map((item) => item.key), ['all', 'earnings', 'dividends', 'macro'])
})
