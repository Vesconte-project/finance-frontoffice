/**
 * Invented currencies, as the backend sends them (`/v1/instruments/<id>/study`, `/related`, `/exposure` and `/v1/instruments/values`):
 * no name and no figure here is a real one. Their codes are real, because the reader's money is one.
 *
 * - `currency:qa-dollar`  the money the others are counted in: it has no rate and opens on its trade basket
 * - `currency:qa-mark`    every reading, and years ago a rate from another publisher
 * - `currency:qa-sen`     one is worth less than a cent
 * - `currency:qa-peg`     tied to the dollar
 * - `currency:qa-late`    its source is four working days behind the others
 * - `currency:qa-plain`   no trade basket and no reading beside its rate but its own daily move
 * - `currency:qa-new`     listed, and the backend has no figure of it
 * - `qa-partial`          its first chapter comes, and nothing else
 * - `qa-limit`, `qa-down`, `qa-refused`, `qa-broken`, `qa-slow`, `qa-stuck`: each way a page can fail or wait
 */
const PERCENT = { kind: 'percent', currency: null }, POINTS = { kind: 'points', currency: null }, INDEX = { kind: 'index', currency: null, base: '2020' }
const FIRST = '1999-01-04', LAST = '2026-12-24', DAY = 86_400_000
const iso = (time) => new Date(time).toISOString().slice(0, 10), at = (date) => Date.parse(date), plus = (date, days) => iso(at(date) + days * DAY)
const monthsBack = (date, count) => { const [y, m, d] = date.split('-').map(Number), to = new Date(Date.UTC(y, m - 1 - count, 1)), last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate(); return `${iso(to).slice(0, 8)}${String(Math.min(d, last)).padStart(2, '0')}` }
const six = (value) => Number(value.toPrecision(6)), round = (value, digits = 2) => Number(value.toFixed(digits))
const weekday = (date) => ![0, 6].includes(new Date(date).getUTCDay())

const ECB = 'qa_union', FED = 'qa_board', BIS = 'qa_records'
const CREDIT = { [ECB]: 'Source: Qa Union Bank, reference rates.', [FED]: 'Source: Qa Board, table H-1.', [BIS]: 'Source: Qa Bank of Records, trade baskets.' }
/** Up to this day the mark's rate came from another publisher. */
const HANDED = '2012-01-02'
const CURRENCIES = {
  'currency:qa-dollar': { name: 'Qa dollar', code: 'USD', level: 1, seed: 0, basket: true, gap: true },
  'currency:qa-mark': { name: 'Qa mark', code: 'EUR', level: 1.12, seed: 1, basket: true, gap: true },
  'currency:qa-sen': { name: 'Qa sen', code: 'JPY', level: 0.0071, seed: 5, basket: true, gap: true },
  'currency:qa-peg': { name: 'Qa peg', code: 'HKD', level: 0.128, seed: 0, held: true, basket: true },
  'currency:qa-late': { name: 'Qa late', code: 'TWD', level: 0.031, seed: 3, basket: true, last: '2026-12-18', provider: FED },
  'currency:qa-plain': { name: 'Qa plain', code: 'ISK', level: 0.0072, seed: 7 },
  'currency:qa-partial': { name: 'Qa partial', code: 'CHF', level: 1.1, seed: 9, basket: true },
}
const FAILING = { 'currency:qa-limit': ['Qa limit', 'SEK'], 'currency:qa-down': ['Qa down', 'NOK'], 'currency:qa-refused': ['Qa refused', 'DKK'], 'currency:qa-broken': ['Qa broken', 'PLN'], 'currency:qa-slow': ['Qa slow', 'CZK'], 'currency:qa-stuck': ['Qa stuck', 'HUF'], 'currency:qa-new': ['Qa new', 'RON'] }
const OF_CODE = new Map(Object.entries(CURRENCIES).map(([id, { code }]) => [code, id])), idOf = (code) => OF_CODE.get(code)

const lastOf = (...ids) => ids.map((id) => CURRENCIES[id].last ?? LAST).sort()[0]
/** One unit in dollars, on any working day. */
function inDollars(id, date) {
  const { level, seed, held } = CURRENCIES[id], days = (at(date) - at(FIRST)) / DAY
  if (!seed) return level * (held ? 1 + 0.00002 * Math.sin(days) : 1)
  return level * Math.exp(0.16 * Math.sin(days / (620 + 40 * seed) + seed) + 0.05 * Math.sin(days / 97) + 0.004 * Math.sin(days * 1.3 + seed) + 0.003 * Math.cos(days * 2.9 * seed))
}
/** One unit of a currency in another, or null on a day without a rate of both. */
export function rateOn(id, money, date) {
  const other = idOf(money)
  return date < FIRST || date > lastOf(id, other) || !weekday(date) ? null : six(inDollars(id, date) / inDollars(other, date))
}
const basketOn = (id, date) => { const days = (at(date) - at(FIRST)) / DAY; return date > '2026-12-21' || !weekday(date) ? null : round(100 * Math.exp(0.09 * Math.sin(days / 700 + CURRENCIES[id].seed) + 0.002 * Math.sin(days * 1.7))) }

const DAYS = []
for (let date = FIRST; date <= LAST; date = plus(date, 1)) if (weekday(date)) DAYS.push(date)
const thinned = (points) => points.filter(({ date }, index) => date >= '2025-12-15' || index === 0 || index === points.length - 1 || new Date(date).getUTCDay() === 3)
const pointsOf = (value) => DAYS.flatMap((date) => { const found = value(date); return found === null ? [] : [{ date, value: found }] })
/** Every working day of a currency in a money, each worked out once. */
const held = new Map()
const ratesOf = (id, money) => { const key = `${id} ${money}`; if (!held.has(key)) held.set(key, pointsOf((date) => rateOn(id, money, date))); return held.get(key) }
const on = (points, date) => points.filter((point) => point.date <= date).at(-1)
function placeOf(points) {
  const kept = points.filter((point) => point.date >= monthsBack(points.at(-1).date, 240)), sorted = kept.map((point) => point.value).sort((a, b) => a - b)
  return { date: kept.at(-1).date, since: kept[0].date, years: round((at(kept.at(-1).date) - at(kept[0].date)) / DAY / 365.25, 1), low: sorted[0], high: sorted.at(-1), usual: { low: sorted[Math.floor(sorted.length / 4)], high: sorted[Math.floor(sorted.length * 0.75)] } }
}
const measure = (key, unit, points, extra = {}) => ({ key, unit, draw: 'line', covers: null, points, place: placeOf(points), ...extra })
/** The publishers of the two ends, where they are not the same. */
const across = (id, from, to, basket) => (!basket && id === 'currency:qa-mark' && from < HANDED && to >= HANDED ? { sources: [FED, ECB] } : {})
const change = (id, from, to, basket = false) => ({ value: round((to.value / from.value - 1) * 100), unit: 'percent', from: from.date, to: to.date, basis: null, ...across(id, from.date, to.date, basket) })
const RANGES = [['1W', 0], ['1M', 1], ['6M', 6], ['1Y', 12], ['5Y', 60], ['10Y', 120]]

const STEPS = [1, 2, 5]
function levelsOf(points) {
  return [['1Y', 12], ['5Y', 60], ['10Y', 120], ['All', 0]].map(([key, months]) => {
    const kept = (months ? points.filter(({ date }) => date >= monthsBack(points.at(-1).date, months)) : points).map(({ value }) => value), low = Math.min(...kept), high = Math.max(...kept)
    const wide = 10 ** Math.floor(Math.log10((high - low) / 24)), step = [...STEPS, 10].map((size) => size * wide).find((size) => (high - low) / size < 23), from = Math.floor(low / step)
    const days = Array.from({ length: Math.floor(high / step) - from + 1 }, () => 0)
    for (const value of kept) days[Math.floor(value / step) - from] += 1
    return { key, step: six(step), from: six(from * step), days }
  })
}

const credit = (used) => Object.entries(used).map(([provider, { figures, ours = [] }]) => ({ provider, attribution: CREDIT[provider], figures, ...(ours.length ? { ours } : {}) }))

function study(id, money) {
  const { name, code, basket, gap, provider = ECB } = CURRENCIES[id], own = code === money, head = { instrument: { id, kind: 'currency', name } }
  const lines = [...(own ? [] : [{ key: 'rate' }]), ...(basket ? [{ key: 'basket' }, { key: 'real_basket' }] : [])]
  if (!lines.length) return { ...head, value: null, missing: 'no_basket', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], sources: [] }
  const points = own ? pointsOf((date) => basketOn(id, date)) : ratesOf(id, money), unit = own ? INDEX : { kind: 'money', currency: money }, end = points.at(-1)
  const ranges = [...RANGES.map(([key, months]) => [key, on(points, months ? monthsBack(end.date, months) : plus(end.date, -7))]), ['All', points[0]]]
  const months = Array.from({ length: 330 }, (_, index) => monthsBack('2026-11-01', 329 - index)), moves = thinned(points).slice(12).map(({ date }, index) => ({ date, value: round(0.3 + 0.12 * Math.sin(index / 23), 3) }))
  const both = gap && CURRENCIES[idOf(money)].gap && !own
  return {
    ...head, value: { ...end, unit, says: own ? 'basket' : 'rate' }, missing: null, change: change(id, points.at(-2), end, own), unit,
    series: [{ key: id, name, points: thinned(points), holes: [] }], ranges: ranges.map(([key, from]) => ({ key, from: from.date, changes: [{ ...change(id, from, end, own), series: id }] })),
    measures: [
      measure('usual_day', PERCENT, moves),
      ...(basket ? [measure('real_basket', INDEX, months.map((date, index) => ({ date, value: round(100 + 8 * Math.sin(index / 31 + CURRENCIES[id].seed)) })), { every: 'month', holes: [] })] : []),
      ...(both ? [measure('rate_gap', POINTS, [['1999-01-04', 1], ['2008-12-16', 0.75], ['2016-12-15', -0.625], ['2023-07-27', -1.375], ['2026-12-10', -1.875], [end.date, -1.875]].map(([date, value]) => ({ date, value })), { draw: 'steps', holes: [] })] : []),
    ],
    pending: [], line: own ? 'basket' : 'rate', lines, levels: levelsOf(points),
    sources: credit(own ? { [BIS]: { figures: ['basket', 'real_basket'] } } : {
      [provider]: { figures: ['rate'], ours: provider === FED ? ['rate'] : [] }, ...(id === 'currency:qa-mark' ? { [FED]: { figures: ['rate'] } } : {}),
      ...(basket || both ? { [BIS]: { figures: [...(basket ? ['real_basket'] : []), ...(both ? ['rate_gap'] : [])], ours: both ? ['rate_gap'] : [] } } : {}),
    }),
  }
}

const CHANGES = { change_1d: null, change_1w: 0, change_1m: 1, change_1y: 12, change_5y: 60 }
function values(query) {
  const money = query.get('currency') ?? 'USD', figures = (query.get('figures') ?? 'rate').split(','), dates = query.get('dates').split(','), others = Object.keys(CURRENCIES).filter((id) => CURRENCIES[id].code !== money)
  const base = { every: null, dates, knownOn: null }
  if (!idOf(money)) return { ...base, instruments: [], missing: 'no_rate', rows: [], sources: [] }
  const rows = figures.flatMap((figure) => others.map((id) => {
    const points = ratesOf(id, money), end = points.at(-1), months = CHANGES[figure]
    const from = months === null ? points.at(-2) : on(points, months ? monthsBack(end.date, months) : plus(end.date, -7)), found = figure === 'rate' ? { value: end.value } : change(id, from, end)
    return { instrument: id, line: null, figure, unit: figure === 'rate' ? { kind: 'money', currency: money } : PERCENT, values: dates.map(() => found.value), days: dates.map(() => end.date), newest: { date: end.date, value: found.value, sources: found.sources ?? null, ...(figure === 'rate' ? {} : { from: from.date }) }, sources: null }
  }))
  return { ...base, instruments: others.map((id) => ({ id, kind: 'currency', name: CURRENCIES[id].name })), rows, sources: credit({ [ECB]: { figures, ours: figures }, [FED]: { figures, ours: figures } }) }
}

const TIES = { 'currency:qa-dollar': 0.31, 'currency:qa-mark': 0.94, 'currency:qa-sen': -0.42, 'currency:qa-late': 0.55, 'currency:qa-plain': 0.71, 'currency:qa-partial': 0.12 }
function related(id, money) {
  const own = CURRENCIES[id].code === money, { basket } = CURRENCIES[id], counted = own && basket ? { currency: null, against: 'basket' } : { currency: money }, head = { instrument: { id, kind: 'currency', name: CURRENCIES[id].name } }
  if (own && !basket) return { ...head, own: { ...counted, missing: 'no_basket', change: null, line: null }, peers: [], pending: [] }
  const until = own ? '2026-12-21' : lastOf(id, idOf(money)), year = (one) => {
    const points = (own && one === id ? pointsOf((date) => basketOn(id, date)) : ratesOf(one, money)).filter(({ date }) => date <= until).map(({ date, value }) => ({ date, value: own && one !== id ? value * basketOn(id, date) : value })), end = points.at(-1), from = on(points, monthsBack(until, 12))
    const kept = points.filter(({ date }) => date >= from.date)
    return { missing: null, change: change(one, from, end), line: { from: from.date, to: end.date, values: Array.from({ length: 40 }, (_, index) => round(kept[Math.round(index * (kept.length - 1) / 39)].value / from.value * 100)) } }
  }
  const ownHeld = Boolean(CURRENCIES[id].held) && money === 'USD', peers = Object.keys(CURRENCIES).filter((one) => one !== id && CURRENCIES[one].code !== money).map((one) => {
    const why = ownHeld ? 'own_held' : CURRENCIES[one].held && money === 'USD' ? 'held' : null
    return { ...counted, ...year(one), instrument: { id: one, kind: 'currency', name: CURRENCIES[one].name }, tie: why ? null : TIES[one] ?? 0.4, weeks: 53, basis: null, ...(why ? { noTie: why } : {}) }
  })
  return { ...head, own: { ...counted, ...year(id) }, peers: peers.sort((a, b) => Number(a.tie === null) - Number(b.tie === null) || Math.abs(b.tie) - Math.abs(a.tie)), pending: [], sources: credit({ [ECB]: { figures: ['change_1y'], ours: ['change_1y'] }, ...(own ? { [BIS]: { figures: ['change_1y'], ours: ['change_1y'] } } : {}) }) }
}

const MARKET = { harbour: ['index:qa-harbour-50', 'Qa Harbour 50', 'EUR', 'without_dividends'], five: ['index:qa-500', 'Qa 500', 'USD', 'without_dividends'], sen: ['index:qa-sen-225', 'Qa Sen 225', 'JPY', 'with_dividends'] }
const NO_FIGURES = { since: null, until: null, leftOut: null, rose: null, fell: null, tie: null, low: null, high: null, stands: null }
const few = (key) => [key, { missing: 'few_months', ...NO_FIGURES }]
const beside = (key, since, [roseMonths, rose], [fellMonths, fell], [tie, low, high], stands, leftOut = 0) => [key, { missing: null, since, until: '2026-11-01', leftOut, rose: { months: roseMonths, middle: rose }, fell: { months: fellMonths, middle: fell }, tie, low, high, stands }]
/** What markets did in the months a currency rose and fell. The sen has a market of few months, `qa-slow` has one market, and each other one has a reason for none. */
const SHARES = {
  'currency:qa-mark': [beside('harbour', '1999-02-01', [161, 0.4127], [173, 1.4902], [-0.311, -0.42, -0.19], true), beside('five', '1996-05-01', [178, 1.0541], [189, 1.2713], [-0.061, -0.17, 0.05], false, 3)],
  'currency:qa-dollar': [beside('five', '1996-05-01', [184, 0.6218], [183, 1.8034], [-0.284, -0.38, -0.18], true), beside('harbour', '1999-02-01', [169, 0.9106], [165, 0.8821], [0.022, -0.09, 0.13], false), beside('sen', '1996-05-01', [184, 1.3307], [183, -0.4119], [0.262, 0.16, 0.36], true)],
  'currency:qa-sen': [few('sen'), beside('five', '1996-05-01', [170, 0.7703], [194, 1.6118], [-0.202, -0.3, -0.1], true, 1)],
  'currency:qa-partial': [beside('harbour', '1999-02-01', [161, 0.4127], [173, 1.4902], [-0.311, -0.42, -0.19], true), beside('five', '1996-05-01', [178, 1.0541], [189, 1.2713], [-0.061, -0.17, 0.05], false, 3)],
}
const NO_SHARES = { 'currency:qa-peg': { noShares: 'held', heldTo: 'USD', heldSince: '1996-04-01' }, 'currency:qa-plain': { noShares: 'no_basket' }, 'currency:qa-late': { noShares: 'no_market' } }
const exposure = (id) => ({
  instrument: { id, kind: 'currency', name: CURRENCIES[id].name }, currency: null, missing: null, others: [], effects: [],
  ...(NO_SHARES[id] ?? {
    shares: { markets: SHARES[id].map(([key, figures]) => { const [market, name, currency, basis] = MARKET[key]; return { instrument: { id: market, kind: 'index', name }, currency, basis, ...figures } }) },
    sources: [{ provider: BIS, attribution: CREDIT[BIS], figures: ['shares'], ours: ['shares'] }, { provider: 'qa_shares', attribution: 'Source: Qa Exchange, index levels.', figures: ['shares'], ours: ['shares'] }],
  }),
})

/** What shares the currency of each: the countries that use the mark, and the central bank and the bonds of the place. The sen has none. */
const TIED = {
  'currency:qa-mark': [['central-bank:qa-union', 'Qa Union Bank'], ['country:qa-coast', 'Qa Coast'], ['country:qa-harbour', 'Qa Harbour'], ['country:qa-hills', 'Qa Hills'], ['yields:qa-coast', 'Qa Coast government bond yields']],
  'currency:qa-dollar': [['central-bank:qa-reserve', 'Qa Reserve'], ['yields:qa-land', 'Qa Land government bond yields']],
  'currency:qa-plain': [['central-bank:qa-still', 'Qa Still Bank']], 'currency:qa-partial': [['central-bank:qa-slow', 'Qa Slow Bank']], 'currency:qa-peg': [['central-bank:qa-late', 'Qa Late Bank']],
  'currency:qa-late': [['central-bank:qa-calm', 'Qa Calm Bank']],
}
const links = (id, kind) => {
  const tied = (TIED[id] ?? []).map(([one, name]) => ({ id: one, kind: one.split(':')[0], name })).filter((one) => !kind || one.kind === kind), kinds = tied.map((one) => one.kind)
  return {
    instrument: { id, kind: 'currency', name: CURRENCIES[id].name }, counts: Object.fromEntries(kinds.map((one) => [one, kinds.filter((other) => other === one).length])),
    links: tied.map((instrument) => ({ instrument, relation: 'currency', basis: 'same_currency', date: null, source: null, currency: CURRENCIES[id].code })),
  }
}

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
const as = (id, body) => ({ ...body, instrument: { id, kind: 'currency', name: FAILING[id][0] } })
const FAILS = {
  'currency:qa-limit': LIMIT,
  'currency:qa-down': () => ({ status: 500, body: { detail: 'fixture failure' } }),
  'currency:qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }),
  'currency:qa-broken': (end) => ok(end === 'exposure' ? as('currency:qa-broken', { ...exposure('currency:qa-mark'), shares: 'none' }) : as('currency:qa-broken', { ...study('currency:qa-mark', 'USD'), ranges: 'none' })),
  'currency:qa-slow': (end, money) => ok(as('currency:qa-slow', end === 'exposure' ? { ...exposure('currency:qa-mark'), shares: { markets: exposure('currency:qa-mark').shares.markets.slice(0, 1) } } : (end === 'study' ? study : related)('currency:qa-mark', money)), end === 'study' ? 4000 : 800),
  // Longer than the site waits for any answer.
  'currency:qa-stuck': (end) => ok(as('currency:qa-stuck', end === 'exposure' ? exposure('currency:qa-mark') : study('currency:qa-mark', 'USD')), 12_000),
  'currency:qa-new': () => ({ status: 404, body: { detail: 'No figures' } }),
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCurrenciesFixture(path, query = new URLSearchParams()) {
  const money = query.get('currency') ?? 'USD'
  if (path === '/v1/instruments/values') return query.get('kind') !== 'currency' ? null : money === 'CHF' ? { status: 500, body: { detail: 'fixture failure' } } : ok(values(query))
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related|links|exposure)$/) ?? [], id = decodeURIComponent(name)
  if (end === 'links') return CURRENCIES[id] ? ok(links(id, query.get('kind'))) : FAILS[id] ? { status: 404, body: { detail: 'Not Found' } } : null
  if (FAILS[id]) return FAILS[id](end, money)
  if (!CURRENCIES[id]) return null
  if (id === 'currency:qa-partial' && end === 'related') return { status: 500, body: { detail: 'fixture failure' } }
  // The figures of its shares come after the page.
  if (end === 'exposure') return ok(exposure(id), id === 'currency:qa-partial' ? 3000 : 0)
  // A money whose rate may only convert amounts.
  if (!idOf(money)) return ok(end === 'study' ? { ...study(id, 'USD'), value: null, change: null, unit: null, series: [], ranges: [], measures: [], levels: undefined, missing: 'no_rate', sources: [] } : { ...related(id, 'USD'), own: { currency: money, missing: 'no_rate', change: null, line: null }, peers: [], sources: undefined })
  return ok((end === 'study' ? study : related)(id, money))
}

/** Their rows in the search list. The list has no field for a currency's code: it is one of its other names. */
export const instrumentCurrenciesRows = () => [...Object.entries(CURRENCIES).map(([id, { name, code }]) => [id, name, code]), ...Object.entries(FAILING).map(([id, [name, code]]) => [id, name, code])]
  .map(([id, name, code]) => ({ id, kind: 'currency', slug: id.split(':')[1], name, aliases: [`${name}s`, code, `USD/${code}`] }))

/** What the other invented markets are made with (`instrument-markets.mjs`). */
export { levelsOf, measure, monthsBack, on, PERCENT, plus, POINTS, RANGES, round, six, weekday }

/** The points of a long line as the backend draws them: so many at most, evenly, and every day that the answer names. */
export function drawnAs(points, named, most = 600) {
  const step = Math.ceil(points.length / most), days = new Set(named)
  return points.filter(({ date }, index) => index % step === 0 || index === points.length - 1 || days.has(date))
}
