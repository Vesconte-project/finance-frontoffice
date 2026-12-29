/**
 * Invented indicators, as the backend sends them (`/v1/instruments/macro:<slug>/study`, `/releases` and `/links`): no name
 * and no figure here is a real one.
 *
 * - `qa-prices`  a long history, one release followed since, already out when the history was first read
 * - `qa-year`    thirteen releases, each an early estimate and then the full figures; read on past days too
 * - `qa-gap`     months that were never published, and one reading beside the line
 * - `qa-jobs`    a rate that is a level and no change, with a month never published, thirteen releases and its country
 * - `qa-waits`   the same, five seconds late, and tied to no country
 * - `qa-union`   the same of a union of five countries, each with its own newest month (`/values`), two of them with a page, the last one with figures that ended (`LV`)
 * - `qa-slow`    figures and one release that come after the band is drawn
 * - `qa-late`    thirteen releases, whose list of today comes long after the one of a past day
 * - `qa-brief`   one release, whose list of today comes long after the page
 * - `qa-past`    today does not load, a past day does
 * - `qa-limit`   over the reader's limit
 * - `qa-down`    figures that do not load
 * - `qa-broken`  a study that is not what the contract says
 * - `qa-quiet`   known, with nothing held of it yet
 * - `qa-unread`  in the search list, unknown to these reads
 */
import { moment } from './when.mjs'

const PERCENT = { kind: 'percent', currency: null }
const NAMES = { 'qa-prices': 'Qa Land prices', 'qa-year': 'Qa Isles prices', 'qa-gap': 'Qa Coast prices', 'qa-jobs': 'Qa Land jobs', 'qa-waits': 'Qa Waits jobs', 'qa-union': 'Qa Union jobs', 'qa-slow': 'Qa Slow prices', 'qa-late': 'Qa Late prices', 'qa-brief': 'Qa Brief prices', 'qa-past': 'Qa Past prices', 'qa-limit': 'Qa Limit prices', 'qa-down': 'Qa Down prices', 'qa-broken': 'Qa Broken prices', 'qa-quiet': 'Qa Quiet prices', 'qa-unread': 'Qa Unread prices' }
const SOURCE = { provider: 'qa', attribution: 'Source: Qa Statistics Office, table QA-1 (free to use with its name).', figures: ['change_12m'], ours: ['change_12m'] }
const PACE_SOURCE = { provider: 'qa', attribution: 'Source: Qa Statistics Office, table QA-2 (free to use with its name).', figures: ['pace_3m'], ours: ['pace_3m'] }
const JOBS_SOURCE = { provider: 'qa', attribution: 'Source: Qa Statistics Office, table QA-3 (free to use with its name).', figures: ['rate'] }
/** Where they are a level, what the backend sends otherwise. */
const JOBS = (slug) => ({ rate: { name: `Unemployment rate, aged 15 to 70, seasonally adjusted: ${{ 'qa-jobs': 'Qa Land', 'qa-waits': 'Qa Waits, its 21 countries' }[slug] ?? 'Qa union, its 5 countries'}`, mainFrom: null }, sources: [JOBS_SOURCE] })

const LAST = '2026-11'
const back = (month, count) => { const [year, at] = month.split('-').map(Number); return new Date(Date.UTC(year, at - 1 - count, 1)).toISOString().slice(0, 10) }
const on = (month, count, day) => `${back(month, count).slice(0, 8)}${String(day).padStart(2, '0')}`
const round = (value) => Math.round(value * 10) / 10
/** An invented rate, a figure for each month counted back from the last. */
const rate = (count) => round(2.4 + 1.9 * Math.sin(count / 9) + 0.6 * Math.cos(count / 3.1))

function studyOf(slug, { months, last = 0, gaps = [], pace = false, known = null, early = false }) {
  const missing = new Set(gaps.map((gap) => gap.date))
  const points = Array.from({ length: months - last }, (_, index) => months - 1 - index).map((count) => ({ date: back(LAST, count), value: rate(count) })).filter((point) => !missing.has(point.date))
  const end = points.at(-1), key = `macro:${slug}`, at = (date) => points.find((point) => point.date === date)
  const change = (from) => ({ value: round(end.value - from.value), unit: 'points', from: from.date, to: end.date, basis: null })
  const before = at(back(end.date.slice(0, 7), 1))
  const ranges = [['6M', 6], ['1Y', 12], ['5Y', 60], ['10Y', 120], ['All', null]].flatMap(([name, count]) => {
    const from = count === null ? points[0] : at(back(end.date.slice(0, 7), count))
    return from ? [{ key: name, from: from.date, changes: [{ ...change(from), series: key }] }] : []
  })
  const quick = points.slice(9).map((point, index) => ({ date: point.date, value: round(point.value + Math.sin(index)) }))
  const sorted = quick.map((point) => point.value).sort((a, b) => a - b)
  return {
    instrument: { id: key, kind: 'macro', name: NAMES[slug] },
    value: { ...end, unit: PERCENT, says: 'change_12m', early }, missing: null, change: before ? change(before) : null, unit: PERCENT,
    series: [{ key, name: NAMES[slug], points, gaps }], ranges,
    measures: pace ? [{ key: 'pace_3m', unit: PERCENT, draw: 'line', covers: null, points: quick, gaps: [{ date: '2025-10-01', without: ['2025-10-01'] }, { date: '2026-10-01', without: ['2025-10-01'] }], place: { date: end.date, since: quick[0].date, years: 4.2, low: sorted[0], high: sorted.at(-1), usual: { low: sorted[Math.floor(sorted.length / 4)], high: sorted[Math.floor((sorted.length * 3) / 4)] } } }] : [],
    pending: [], every: 'month', knownFrom: '2025-11-20', knownOn: known, sources: pace ? [SOURCE, PACE_SOURCE] : [SOURCE],
  }
}

const figure = (value, early = false) => ({ value: round(value), early })
const releasesOf = (slug, releases, next, known = null, knownFrom = '2025-11-20') => ({ instrument: { id: `macro:${slug}`, kind: 'macro', name: NAMES[slug] }, says: 'change_12m', unit: PERCENT, knownFrom, knownOn: known, calendarFrom: knownFrom, next: next && { ...next, ...moment('release', next.date, 'to_come', { hour: next.time, place: next.timezone, usual: true }) }, releases, sources: [SOURCE] })
const NEXT = { date: '2027-01-08', period: '2026-12-01', again: false, time: '09:30', timezone: 'Europe/Lisbon' }

/** A month's early estimate on the 1st of the next one, and its full figures on the 17th. */
const yearRow = (count) => {
  const full = on(LAST, count - 1, 17), early = on(LAST, count - 1, 1), off = count % 4 === 0 ? 0.1 : 0
  return { period: back(LAST, count), date: early, seen: early, first: figure(rate(count) + off, true), now: figure(rate(count)), later: { date: full, seen: full } }
}
/** The same list as it was on a past day. */
function yearOn(day) {
  const rows = Array.from({ length: 13 }, (_, count) => yearRow(count)).filter((row) => !day || row.seen <= day)
  return rows.map((row) => (day && row.later.seen > day ? { ...row, now: row.first, later: null } : row))
}

const down = (status, headers) => ({ status, body: { detail: 'fixture' }, headers })
const sent = (body) => ({ status: 200, body })

/** The union and its countries, month by month: `ahead` is how many months of the last its newest is behind. */
const MEMBERS = [[null, 'Qa union, its 5 countries', 1, null, 0], ['QN', 'Qa North', 0, 'qa-north', 3], ['QS', 'Qa South', 2, 'qa-south', 7], ['EE', 'Estonia', 1, null, 12], ['HR', 'Croatia', 1, null, 20], ['LV', 'Latvia', 30, null, 15]]
function membersOf(slug, day, from) {
  const last = day ? 1 : 0, months = Array.from({ length: 170 - last }, (_, index) => back(LAST, 169 - index)).filter((date) => !from || date >= from)
  const rateOf = (seed, date) => round(6 + 0.3 * seed ** 0.7 + 2 * Math.sin((months.indexOf(date) - months.length) / 11 + seed))
  const rows = (slug === 'qa-union' ? MEMBERS : [[null, 'Qa Land', 0, null, 0]]).map(([line, name, behind, page, seed]) => {
    const values = months.map((date, index) => (index > months.length - 1 - behind || (line === 'EE' && date === '2025-10-01') ? null : rateOf(seed, date)))
    const read = (at) => ({ date: months[at], value: values[at], early: line === 'QN' && at === months.length - 1, change: { value: round(values[at] - values[at - 1]), unit: 'points', from: months[at - 1], to: months[at], basis: null } })
    return { instrument: `macro:${slug}`, line, ...(page ? { country: { id: `country:${page}`, kind: 'country', name, hasPage: true } } : {}), every: 'month', figure: 'rate', unit: PERCENT, rate: { name: `Unemployment rate, aged 15 to 70, seasonally adjusted: ${name}`, mainFrom: null }, values, days: null, newest: read(months.length - 1 - behind), ...(slug !== 'qa-union' ? {} : line === 'LV' ? { stopped: true } : { atNewestOfAll: read(months.length - 3) }) }
  })
  return { instruments: [{ id: `macro:${slug}`, kind: 'macro', name: NAMES[slug] }], every: 'month', dates: months, knownOn: day, ...(slug === 'qa-union' ? { newestOfAll: months.at(-3) } : {}), rows, sources: [JOBS_SOURCE] }
}

/** What the backend answers to a read of one of these, or null for every other path. */
export function instrumentIndicatorFixture(path, search = new URLSearchParams()) {
  const asked = path === '/v1/instruments/values' && /^macro:(qa-[a-z]+)$/.exec(search.get('instrument') ?? '')?.[1]
  if (asked) {
    const day = search.get('known_on')
    if (asked === 'qa-limit') return down(429, { 'retry-after': '240' })
    if (asked === 'qa-down') return down(500)
    if (!Object.hasOwn(NAMES, asked) || (day && day < '2025-11-20')) return down(404)
    // An indicator of prices has no countries, and a backend that knows of none sends no row.
    return sent(asked === 'qa-union' || asked === 'qa-jobs' ? membersOf(asked, day, search.get('from')) : { ...membersOf('qa-jobs', day, null), instruments: [{ id: `macro:${asked}`, kind: 'macro', name: NAMES[asked] }], dates: [], rows: [], sources: [] })
  }
  const [, slug, end] = /^\/v1\/instruments\/macro(?::|%3A)([a-z-]+)\/(study|releases|links)$/i.exec(path) ?? []
  if (!slug) return null
  const day = search.get('known_on'), study = end === 'study'
  if (!Object.hasOwn(NAMES, slug) || slug === 'qa-unread') return down(404)
  if (slug === 'qa-limit') return down(429, { 'retry-after': '240' })
  if (slug === 'qa-down' || (slug === 'qa-past' && !day)) return down(500)
  if (end === 'links' && slug === 'qa-union') return sent({ instrument: { id: 'macro:qa-union', kind: 'macro', name: NAMES[slug] }, counts: {}, links: ['north', 'south'].map((one) => ({ instrument: { id: `country:qa-${one}`, kind: 'country', name: `Qa ${one}` }, relation: 'unemployment_rate', basis: 'same_place', date: null, source: { provider: 'qa', attribution: JOBS_SOURCE.attribution } })) })
  if (end === 'links') return sent({ instrument: { id: `macro:${slug}`, kind: 'macro', name: NAMES[slug] }, counts: {}, links: slug === 'qa-jobs' ? [{ instrument: { id: 'country:qa-north', kind: 'country', name: 'Qa North' }, relation: 'unemployment_rate', basis: 'same_place', date: null, source: { provider: 'qa', attribution: JOBS_SOURCE.attribution } }] : [] })
  if (slug === 'qa-quiet') return sent(study ? { ...studyOf('qa-year', { months: 30 }), instrument: { id: 'macro:qa-quiet', kind: 'macro', name: NAMES[slug] }, value: null, missing: 'no_data', change: null, series: [], ranges: [] } : { ...releasesOf(slug, [], null), says: null, unit: null })
  if (slug === 'qa-broken') return sent(study ? { ...studyOf(slug, { months: 60 }), every: 'fortnight' } : releasesOf(slug, [], NEXT))
  if (slug === 'qa-year' || slug === 'qa-late') {
    if (day && day < '2025-11-20') return down(404)
    const rows = yearOn(day)
    if (!study) return { ...sent(releasesOf(slug, rows, !day ? NEXT : rows[0]?.later ? { ...NEXT, date: '2026-12-01', period: '2026-11-01' } : { ...NEXT, date: '2026-12-17', period: '2026-11-01', again: true }, day)), ...(slug === 'qa-late' && !day ? { delayMs: 7_000 } : {}) }
    return sent(studyOf(slug, { months: 150, last: day ? 13 - rows.length : 0, known: day, early: Boolean(day && rows[0] && !rows[0].later) }))
  }
  if (slug === 'qa-gap') {
    const gaps = [{ date: '2025-10-01', without: ['2025-10-01'] }, { date: '2026-10-01', without: ['2025-10-01'] }]
    if (study) return sent(studyOf(slug, { months: 60, last: day ? 2 : 0, gaps, pace: !day, known: day }))
    const row = { period: '2026-11-01', date: '2026-12-10', seen: '2026-12-10', first: figure(rate(0)), now: figure(rate(0)), later: null }
    return sent(releasesOf(slug, day ? [] : [row], NEXT, day, '2026-12-08'))
  }
  if (slug === 'qa-jobs' || slug === 'qa-waits' || slug === 'qa-union') {
    if (day && day < '2025-11-20') return down(404)
    const rows = Array.from({ length: 13 }, (_, count) => ({ period: back(LAST, count), date: on(LAST, count - 1, 4), seen: on(LAST, count - 1, 4), first: figure(rate(count) + (count % 5 === 0 ? 0.1 : 0)), now: figure(rate(count)), later: null })).filter((row) => !day || row.seen <= day)
    const late = slug === 'qa-waits' ? { delayMs: 5_000 } : {}
    if (!study) return { ...sent({ ...releasesOf(slug, rows, NEXT, day), says: 'rate', sources: [JOBS_SOURCE] }), ...late }
    const answer = studyOf(slug, { months: 200, last: day ? 13 - rows.length : 0, known: day, gaps: [{ date: '2025-10-01', without: ['2025-10-01'] }] })
    return { ...sent({ ...answer, ...JOBS(slug), value: { ...answer.value, says: 'rate' } }), ...late }
  }
  if (day && day < '2026-12-08') return down(404)
  if (study) return { ...sent(studyOf(slug, { months: 200, last: day ? 1 : 0, known: day })), ...(slug === 'qa-slow' && !day ? { delayMs: 3_200 } : {}) }
  const row = { period: '2026-11-01', date: '2026-12-01', seen: '2026-12-01', first: null, now: figure(rate(0)), later: { date: '2026-12-17', seen: '2026-12-17' } }
  return { ...sent(releasesOf(slug, day ? [] : [row], day ? { ...NEXT, date: '2026-12-17', period: '2026-11-01' } : NEXT, day, '2026-12-08')), ...(!day && slug === 'qa-slow' ? { delayMs: 3_200 } : !day && slug === 'qa-brief' ? { delayMs: 6_000 } : {}) }
}

/** Their rows in the search list. */
export const instrumentIndicatorRows = () => Object.entries(NAMES).map(([slug, name]) => ({ id: `macro:${slug}`, kind: 'macro', slug, code: null, name, line: 'Indicator · monthly', aliases: [] }))
