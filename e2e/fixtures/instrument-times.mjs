/**
 * Invented answers of `/v1/instruments/{id}/times`: the falls of shares and what an instrument did over each period.
 * No figure, day or name in it is of the world. Only the pages listed at the end have an answer; the rest wait.
 * Those of `LATE` are another page's, long after their own; `qa-halved` fails and `qa-limit` is over the reader's limit.
 */

const TO = '2026-11-30', LAST_DAY = '2026-12-24', UNKNOWN = { status: 404, body: { detail: 'times_not_found' } }
/** From the high to the low, how far, and when the high was reached again. The newest first; the last five are older than the world list. */
const FALLS = [
  ['2022-01-05', '2022-10-11', -24.6, '2023-12-14'], ['2020-02-20', '2020-03-20', -31.2, '2020-09-02'], ['2007-11-01', '2009-03-06', -52.3, '2013-05-09'], ['2000-04-03', '2002-10-07', -44.7, '2006-02-16'],
  ['1990-07-18', '1990-10-01', -21.4, '1991-08-12'], ['1987-10-06', '1987-11-12', -22.9, '1989-01-23'], ['1973-03-14', '1974-10-02', -41.8, '1980-05-19'],
  ['1968-12-03', '1970-06-01', -33.1, '1972-02-07'], ['1961-11-20', '1962-06-11', -26.7, '1963-08-19'], ['1946-06-03', '1949-05-23', -28.4, '1950-06-05'], ['1937-02-15', '1942-04-20', -57.9, '1945-10-08'], ['1929-09-09', '1932-06-06', -83.2, '1936-12-07'],
]
const WORLD = 7
/** Long enough to look at the page at every width before it comes, on a slow machine too. */
const LATE_MS = 6000
const LATE = { QAL: 'QAS', QAFILED: 'QAFNL', 'commodity:qa-many': 'commodity:qa-oil', 'central-bank:qa-calm': 'central-bank:qa-reserve', 'commodity:qa-late-corn': 'commodity:qa-corn', 'index:qa-small': 'index:qa-prices', 'index:qa-late-paid': 'index:qa-paid', 'country:qa-south': 'country:qa-north', 'yields:qa-coast': 'yields:qa-land' }
/** An index in points under a name whose level is late: its times at once, after the page is laid out but well before the level, and later than that. The level of `qa-lost-swings` never comes. */
const SWINGS = { 'index:qa-slow-swings': 0, 'index:qa-soon-swings': 1500, 'index:qa-lost-swings': 1500, 'index:qa-late-swings': 7500 }
const HIGH = [[2022, 2022, 7.6], [1990, 1990, 5.9], [1973, 1982, 8.4], [1969, 1970, 5.6], [1946, 1948, 9.1], [1941, 1943, 6.7]]

const US = { key: 'US', name: 'United States' }, NORTH = { key: 'QN', name: 'Qa North' }, LAND = { key: 'QL', name: 'Qa Land' }
/** What the lines that a reader can choose are called. */
const TITLES = { front_brent: 'Qa sea oil (QBX), front futures contract, daily close', monthly_brent: 'Qa sea oil, average of the month', monthly: 'Qa light oil, average of the month', '2y': 'Qa Land 2-year government bond yield' }
const ABROAD = { key: 'country:qa-north', index: { id: 'index:qa-paid', kind: 'index', name: 'Qa Paid' }, currency: 'EUR' }
const HOME = { key: 'country:qa-land', index: { id: 'index:qa-prices', kind: 'index', name: 'Qa Prices' } }

/** By page: its kind of answer, its money and its `place`, whose inflation it has (the dollar's unless named; null for none), its first day, what it did in each fall of the world's and over each period, newest first. In points each period has its level at the end and its highest one: those of today, then the years of high inflation. */
const PAGES = {
  'index:qa-prices': { own: true, currency: 'USD', since: '1928-02-01', periods: [9.4, 12.6, 9.8, 6.3], falls: [-9, -19, -32, -84], runs: [-23.8, -9.1, -3.2, -7.4, -4.6, 2.9], basis: 'with_dividends' },
  'index:qa-paid': { place: NORTH, own: true, open: true, currency: 'EUR', since: '1986-01-02', periods: [-4.2, 5.1, 6.7, 5.8], falls: [-23, -23, -36, -61], runs: [-20.4, -18.7], basis: 'with_dividends' },
  'index:qa-swings': { points: true, since: '1990-01-02', beside: [12.4, 51.3, 24.8, 11.2, 9.6], periods: [-2.31, 3.02, 1.94, 0.88], levels: [[18.1, 31.2], [18.1, 38.6], [18.1, 65.4], [18.1, 71.6], [22.6, 36.5], [26.4, 35.9]], runs: [4.4, 9.24] },
  // Worked out from the line of its page (instrument-markets.mjs).
  'crypto:qa-bit': { currency: 'USD', since: '2014-09-17', beside: [-57.3, -43.8], periods: [55.7, 118.9, 46.6, 47.1], falls: [-2, -2, -57.8, -57.8], runs: [-50.2], runFalls: [-57.8] },
  'crypto:qa-young': { currency: 'USD', since: '2021-03-01', beside: [-68.9], open: true, periods: [14.2, -7.3, null, -11.8], falls: [-39, -58, null, -88], runs: [-70.5] },
  'currency:qa-mark': { currency: 'USD', since: '1971-01-04', measure: 'change', beside: [-14.1, -2.7, -11.6, 9.8, 7.4, 6.2, 18.3], periods: [2.6, 3.1, 0.4, 0.7], falls: [-5, -11, -21, -46], runs: [-6.3, 11.9, 1.8] },
  'commodity:qa-oil': { currency: 'USD', since: '1983-03-30', beside: [22.4, -53.6, -51.8, -12.7, 88.1, -7.2], periods: [-12.9, -8.4, 1.6, -0.9], falls: [-31, -44, -78, -91], runs: [-0.7, 23.4], basis: 'front_contract' },
  'commodity:qa-corn': { currency: 'USD', since: '1959-07-01', beside: [11.7, -7.9, 1.3, 21.8, -16.5, 3.9, 142.6], periods: [-3.8, -9.7, -1.2, -1.9], falls: [-14, -38, -57, -66], runs: [6.2, -9.8, -1.1, 4.7], basis: 'front_contract' },
  'yields:qa-land': { place: LAND, shares: HOME, points: true, since: '1962-01-02', beside: [2.21, -0.67, -1.58, -2.44, 0.36, -0.52, 1.03, 1.71, -0.09], periods: [-0.38, -0.21, 1.74, 0.11], levels: [[4.12, 4.61], [4.12, 4.98], [4.12, 5.02], [4.12, 15.76], [3.88, 4.25], [8.08, 9.04], [10.36, 15.32], [6.5, 8.05]], runs: [2.33, 0.19, 3.98, 0.44] },
  'credit:qa-bonds': { points: true, since: '1996-12-31', beside: [0.72, 2.63, 4.21, 0.94], periods: [-0.11, -0.34, -0.42, 0.23], levels: [[0.83, 1.21], [0.83, 1.78], [0.83, 3.87], [0.83, 6.12], [1.3, 1.65]], runs: [0.41] },
  'country:qa-north': { place: NORTH, own: true, currency: 'EUR', since: '1970-01-05', periods: [6.8, 8.9, 5.2, 4.9], falls: [-11, -21, -38, -64], runs: [-18.9, -14.2, -4.4], basis: 'without_dividends' },
  'central-bank:qa-reserve': { place: LAND, shares: HOME, points: true, since: '1984-01-03', beside: [3.25, -1.5, -4.25, -4.75, -0.75, 0.25], periods: [-0.75, 1.5, 3.25, -5.5], levels: [[4.125, 4.875], [4.125, 5.25], [4.125, 5.5], [4.125, 11.5], [4.5, 4.75], [7.25, 8.25]], runs: [4.25, -0.5] },
  // Of no place: beside the world's shares, and with no inflation at all.
  'central-bank:qa-still': { place: null, points: true, since: '2019-08-01', beside: [2, 0], periods: [0, 0.5, null, 1.25], levels: [[2.5, 2.5], [2.5, 2.75], [null, null], [2.5, 3]], runs: [] },
  'macro:qa-jobs': { place: LAND, shares: HOME, points: true, every: 'month', until: '2026-10-31', since: '1984-01-31', beside: [-0.3, 1.1, 4.6, 1.7, 0.9, 0.6], periods: [0.2, -0.4, -1.1, -2.6], levels: [[3, 3.3], [3, 3.9], [3, 9.1], [3, 10.3], [3.5, 4.1], [6.3, 6.4]], runs: [-0.5, 0.9] },
  // Its own line is the series that the inflation of its place is read from.
  'macro:qa-prices': { place: LAND, shares: HOME, title: 'Qa prices', points: true, every: 'month', since: '1984-01-31', beside: [1.9, -1.4, -3.2, -1.6, 1.3, 0.2], periods: [-0.4, -1.8, 1.1, -1.5], levels: [[2.6, 3.1], [2.6, 4.6], [2.6, 8.7], [2.6, 8.9], [6.5, 8.8], [6.1, 6.3]], runs: [0.6, 1.5] },
  // Companies: one of the place whose money it trades in, and a young one from elsewhere.
  QAS: { kind: 'company', shares: HOME, currency: 'USD', since: '1988-06-15', beside: [-31.4, -22.7, -58.2, 14.6, -27.3], open: true, periods: [11.3, 15.8, 13.1, 9.4], falls: [-13, -27, -38, -71], runs: [-29.8, -12.4], basis: 'with_dividends' },
  QAK: { kind: 'company', place: NORTH, shares: ABROAD, currency: 'KRW', since: '2021-03-01', beside: [-46.1], periods: [-6.9, 8.3, null, 3.7], falls: [-21, -34, null, -49], runs: [-37.2], basis: 'with_dividends' },
  // A fund without a page of its own, which has the tabs of a company.
  QAFNL: { shares: HOME, currency: 'USD', since: '1988-06-15', beside: [-24.1, -30.6, -51.8, -44.2, -20.9], periods: [9.8, 12.4, 10.7, 7.9], falls: [-11, -24, -34, -55], runs: [-24.3, -8.8], basis: 'with_dividends' },
  QAFLC: { currency: 'USD', since: '2001-05-17', beside: [-25.1, -31.9, -51.7], periods: [9.1, 12.2, 9.5, 7.2], falls: [-9, -19, -32, -54], runs: [-23.9], basis: 'with_dividends' },
}

const monthsIn = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))
const yearsBack = (count) => `${2026 - count}${TO.slice(4)}`
const onDay = (time) => new Date(time).toISOString().slice(0, 10)
/** The line below the last high, a point every few weeks, straight between the days of each fall. */
function belowOf(falls, since) {
  const turns = [[since, 0], ...[...falls].reverse().flatMap(([from, low, change, back]) => [[from, 0], [low, change], ...(back ? [[back, 0]] : [])]), ['2026-12-24', falls[0][3] ? 0 : falls[0][2] / 2]]
  return turns.flatMap(([date, value], at) => {
    const next = turns[at + 1]
    if (!next) return [{ date, value }]
    const start = Date.parse(date), end = Date.parse(next[0]), parts = Math.max(1, Math.floor((end - start) / (90 * 86_400_000)))
    return Array.from({ length: parts }, (_, part) => ({ date: onDay(start + ((end - start) * part) / parts), value: Number((value + ((next[1] - value) * part) / parts).toFixed(2)) }))
  })
}

export function instrumentTimesFixture(path, asked = new URLSearchParams()) {
  const id = path.match(/^\/v1\/instruments\/([^/]+)\/times$/)?.[1]
  if (id === undefined) return null
  if (decodeURIComponent(id) === 'commodity:qa-halved') return { status: 500, body: { detail: 'fixture failure' } }
  if (decodeURIComponent(id) === 'commodity:qa-limit') return { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
  const named = decodeURIComponent(id), late = LATE[named] ?? (named in SWINGS ? 'index:qa-swings' : undefined)
  if (late) { const own = instrumentTimesFixture(`/v1/instruments/${late}/times`); return { ...own, body: { ...own.body, instrument: { ...own.body.instrument, id: named } }, delayMs: SWINGS[named] ?? LATE_MS } }
  const page = PAGES[decodeURIComponent(id)]
  if (!page) return UNKNOWN
  const key = decodeURIComponent(id), kind = key.includes(':') ? key.split(':')[0] : PAGES[key].kind ?? 'fund', { own = false, open = false, points = false, since, currency = null, basis = null, place = US, shares = null, every = 'day', until = TO } = page, called = asked.get('line')
  const line = { line: called, basis: called?.startsWith('monthly') ? 'month_average' : basis, every: called?.startsWith('monthly') ? 'month' : every, title: TITLES[called] ?? page.title ?? null }, all = own ? FALLS.filter(([from]) => from >= since) : FALLS.slice(0, page.beside.length > WORLD ? page.beside.length : WORLD), measure = points ? 'points' : page.measure ?? 'after_inflation'
  const listed = open && own ? [[...all[0].slice(0, 3), null], ...all.slice(1)] : all, lived = listed.filter(([from]) => from >= since), missed = listed.filter(([from]) => from < since)
  const back = (change, low, recovered, at) => (change >= 0 ? { back: null, monthsBack: null, why: 'not_below' } : open && at === 0 ? { back: null, monthsBack: null, why: 'not_back' } : { back: recovered, monthsBack: monthsIn(low, recovered), why: null })
  const period = (name, from, to, inflation, change, fall, [level, highest] = [null, null]) => ({
    key: name, from, to, years: 1, ...line, inflation: place && inflation, inflationBetween: place && inflation, change, fall: points || change === null ? null : fall, level, highest, why: change === null ? 'short' : null,
  })
  const spans = [['1Y', yearsBack(1)], ['3Y', yearsBack(3)], ['10Y', yearsBack(10)], ['All', since]], runs = place ? HIGH.filter(([from]) => `${from - 1}-12-31` >= since) : [], before = place ? HIGH.slice(runs.length) : []
  return {
    status: 200,
    body: {
      instrument: { id: key, kind, name: 'Qa' }, currency,
      falls: {
        of: own ? 'own' : 'beside', missing: null,
        list: { key: own ? 'own' : shares?.key ?? 'world', country: null, index: shares ? shares.index : own ? { id: kind === 'country' ? 'index:qa-paid' : key, kind: 'index', name: kind === 'country' ? 'Qa Paid' : 'Qa Prices' } : { id: 'index:qa-world', kind: 'index', name: 'Qa World' }, title: 'Qa, daily close', basis: 'without_dividends', currency: own ? currency : shares?.currency ?? 'USD', every: 'day', since: own ? since : listed.length > WORLD ? '1960-01-04' : '1970-01-05', to: '2026-12-24', least: 20, count: listed.length, version: 'qa' },
        rows: lived.map(([from, low, change, recovered], at) => ({
          from, low, fromFirstDay: false, change, monthsDown: monthsIn(from, low), recovered, monthsBack: recovered && monthsIn(low, recovered),
          own: own ? null : { ...line, from, to: low, change: page.beside[at], unit: points ? 'points' : 'percent', ...back(page.beside[at], low, recovered, at) },
        })),
        before: own || !missed.length ? null : { since, falls: missed.map(([from, low]) => ({ from, low, fromFirstDay: false })) },
        below: own ? { points: belowOf(listed, since), holes: [] } : null,
      },
      periods: {
        measure, missing: null, noInflation: place ? null : 'no_inflation',
        moneyInflation: place && { ...place, country: { id: 'country:qa-land', kind: 'country', name: place.name }, title: 'Qa prices', month: '2026-11-01' },
        inflation: place && { ...place, country: { id: 'country:qa-land', kind: 'country', name: place.name }, title: 'Qa prices', method: 'average_of_year', above: 5, since: 1920, to: 2025, month: '2026-11-01', version: 'qa' },
        today: spans.map(([name, from], at) => period(name, from, points || measure === 'change' ? page.until ?? LAST_DAY : until, [2.6, 2.9, 3.2, 3.4][at], page.periods[at], page.falls?.[at] ?? null, page.levels?.[at])),
        runs: runs.map(([from, to, inflation], at) => period(from === to ? `${from}` : `${from}-${to}`, `${from - 1}-12-31`, `${to}-12-31`, inflation, page.runs[at], page.runFalls?.[at] ?? Math.min(-8, Math.round(page.runs[at] * 1.4) - 6), page.levels?.[spans.length + at])),
        before: before.length ? { since, runs: before.map(([from, to]) => ({ from, to })) } : null,
      },
      sources: [{ provider: 'qa', attribution: 'Source: Qa Exchange.', figures: ['falls', 'own'], ours: ['falls', 'own'] }, { provider: 'qa-prices', attribution: 'Source: Qa Office.', figures: ['inflation_a_year'], ours: ['inflation_a_year'] }],
    },
  }
}
