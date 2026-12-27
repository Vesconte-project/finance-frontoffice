/**
 * Invented government bonds and central banks, as the backend sends them (`/v1/instruments/<id>/study` and
 * `/v1/instruments/values`): no name and no figure here is a real one.
 *
 * - `yields:qa-land`      every kind of figure: bonds that follow inflation, prices, a gap to another area, a maturity
 *                         that was not published for some years
 * - `yields:qa-coast`     yields alone, some of them below zero, beside a rate that was not always the main one
 * - `yields:qa-older`     the same land on a backend that knows neither the interest on 1,000 nor the implied rates: it refuses a question that names one
 * - `yields:qa-gaps`      the same land without one maturity five years ago, and with a curve of ten years ago that implies no rates
 * - `yields:qa-partial`   its first chapter comes, and nothing of its curve
 * - `yields:qa-slow`      a curve that comes after the band
 * - `yields:qa-tardy`     the same land, whose related bonds come long after its first chapter (instrument-yield-gaps.mjs)
 * - `yields:euro-area`, `yields:qa-under`, `yields:qa-few`, `-old`, `-unplaced`, `-long`, `-long-few`, `-long-none`, `-long-down`, `-long-over`   for the companies beside them (instrument-market-companies.mjs)
 * - `yields:qa-held` and those that begin like it   for the funds that hold them (instrument-bond-funds.mjs)
 * - `yields:qa-sold` and those that begin like it   for the auctions of their bonds (instrument-auctions.mjs)
 * - `yields:qa-limit`     every read is over the reader's limit
 * - `central-bank:qa-reserve`  many moves, rounds of cuts and rises, readings beside the rate, and what world shares did in the rounds since their index starts
 * - `central-bank:qa-union`    the rate that became the main one on a day, on a backend that has no shares beside its rounds
 * - `central-bank:qa-still`    two moves, no round, and a source that stopped sixty days ago
 * - `central-bank:qa-once`     one level since the first day: no move at all
 * - `qa-limit`, `qa-down`, `qa-refused`, `qa-broken`, `qa-late`, `qa-stuck`, `qa-empty` (central banks): each way a page can fail or wait
 * - `central-bank:qa-calm`     one move in fourteen years, and a last day some days before the others', and inflation by the quarter; beside a currency, and in no list of banks
 * - `central-bank:qa-asked`    as `qa-once`, for the forecasts (instrument-forecasts.mjs)
 */
const PERCENT = { kind: 'percent', currency: null }, POINTS = { kind: 'points', currency: null }
const LAST = '2026-12-22', DAY = 86_400_000
const iso = (time) => new Date(time).toISOString().slice(0, 10)
const at = (date) => Date.parse(date)
const plus = (date, days) => iso(at(date) + days * DAY)
const monthsBack = (date, count) => { const [y, m, d] = date.split('-').map(Number), to = new Date(Date.UTC(y, m - 1 - count, 1)), last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate(); return `${iso(to).slice(0, 8)}${String(Math.min(d, last)).padStart(2, '0')}` }
const round = (value, digits = 2) => Number(value.toFixed(digits))
const weekday = (date) => ![0, 6].includes(new Date(date).getUTCDay())
/** The last working day up to a date. */
const open = (date) => (weekday(date) ? date : open(plus(date, -1)))

/* ---------- Curves ---------- */

const LAND = ['1m', '3m', '6m', '1y', '2y', '3y', '5y', '7y', '10y', '20y', '30y'], COAST = ['3m', '6m', '1y', '2y', '5y', '7y', '10y', '15y', '30y'], LINKED = ['5y', '7y', '10y', '20y', '30y']
const monthsOf = (line) => Number(line.slice(0, -1)) * (line.endsWith('y') ? 12 : 1)
const CURVES = {
  'yields:qa-land': { name: 'Qa Land government bond yields', lines: LAND, first: '1985-01-02', base: 4.4, linked: '2003-01-02', provider: 'qa_land', attribution: 'Source: Qa Land Debt Office, table L-1.', title: 'Qa Land Treasury par yield', counts: 'compounded twice a year', money: 'USD' },
  'yields:qa-coast': { name: 'Qa Coast government bond yields', lines: COAST, first: '2004-09-06', base: 1.4, linked: null, provider: 'qa_coast', attribution: 'Source: Qa Coast Statistics, curves (QC).', title: 'Par yield of coast governments rated QQ', counts: 'compounded continuously', money: 'EUR' },
}
CURVES['yields:qa-older'] = { ...CURVES['yields:qa-land'], name: 'Qa Older government bond yields' }
CURVES['yields:qa-gaps'] = { ...CURVES['yields:qa-land'], name: 'Qa Gaps government bond yields', without: ['7y', '2021-12-22'], none: '2016-12-21' }
CURVES['yields:qa-partial'] = { ...CURVES['yields:qa-land'], name: 'Qa Partial government bond yields' }
/** The one address whose bonds stand beside shares (lib/instruments/shares-and-bonds.ts), with an invented name and figures. */
CURVES['yields:united-states'] = { ...CURVES['yields:qa-land'], name: 'Qa States government bond yields' }
/** Beside the companies of its countries (instrument-market-companies.mjs): the euro area by its real address, a yield under zero, and each way there can be none. */
CURVES['yields:euro-area'] = { ...CURVES['yields:qa-coast'], name: 'Qa Euro government bond yields' }
CURVES['yields:qa-under'] = { ...CURVES['yields:qa-coast'], name: 'Qa Under government bond yields', base: -0.9 }
for (const [key, name] of [['qa-few', 'Qa Few'], ['qa-old', 'Qa Old'], ['qa-turned', 'Qa Turned'], ['qa-unplaced', 'Qa Unplaced'], ['qa-long', 'Qa Long'], ['qa-long-few', 'Qa Long Few'], ['qa-long-none', 'Qa Long None'], ['qa-long-down', 'Qa Long Down'], ['qa-long-over', 'Qa Long Over']]) CURVES[`yields:${key}`] = { ...CURVES[key.endsWith('few') ? 'yields:qa-coast' : 'yields:qa-land'], name: `${name} government bond yields` }
CURVES['yields:qa-slow'] = { ...CURVES['yields:qa-coast'], name: 'Qa Slow government bond yields' }
CURVES['yields:qa-tardy'] = { ...CURVES['yields:qa-land'], name: 'Qa Tardy government bond yields' }
/** Beside the funds that hold them (instrument-bond-funds.mjs). */
for (const way of ['', ' Few', ' Away', ' Soon', ' Stuck', ' Down', ' Long', ' Long Few', ' Long Away', ' Long Old', ' Long Down']) CURVES[`yields:qa-held${way.toLowerCase().replaceAll(' ', '-')}`] = { ...CURVES['yields:qa-land'], name: `Qa Held${way} government bond yields` }
/** Beside the auctions of their bonds (instrument-auctions.mjs). */
for (const way of ['', ' Late', ' Slow', ' Down', ' Limit', ' Soon', ' Apart']) CURVES[`yields:qa-sold${way.toLowerCase().replaceAll(' ', '-')}`] = { ...CURVES['yields:qa-land'], name: `Qa Sold${way} government bond yields` }
/** The title of one line: what it is or whose bonds, the maturity, how it counts a year. */
const titleOf = (id, line) => `${CURVES[id].title}, ${line}, ${CURVES[id].counts}`
/** An invented yield, a figure for every working day. */
export function yieldOn(id, line, date) {
  const { base, first, lines } = CURVES[id], years = monthsOf(line) / 12, days = (at(date) - at(first)) / DAY
  if (date < first || date > LAST || !lines.includes(line) || !weekday(date)) return null
  if (CURVES[id].without?.join() === [line, date].join()) return null
  // One maturity stopped being sold for some years.
  if (line === '20y' && date >= '1987-01-01' && date < '1993-10-01') return null
  const level = base + 2.1 * Math.sin(days / 1450) + 0.45 * Math.cos(days / 210) + 0.06 * Math.sin(days * 1.7)
  return round(level + 0.55 * Math.log(1 + years) + 0.3 * Math.sin(days / 900) * Math.log(1 + years))
}
const realOn = (id, line, date) => { const { linked } = CURVES[id], paid = linked && date >= linked && LINKED.includes(line) ? yieldOn(id, line, date) : null; return paid === null ? null : round(paid - 2.2 - 0.1 * Math.sin(at(date) / DAY / 300)) }
/** Every working day of the last year, and one a week before it. */
function daysOf(first) {
  const days = []
  for (let date = first; date <= LAST; date = plus(date, 1)) if (weekday(date) && (date >= '2025-12-15' || date === first || new Date(date).getUTCDay() === 3)) days.push(date)
  return days
}
const pointsOf = (days, value) => days.flatMap((date) => { const found = value(date); return found === null ? [] : [{ date, value: found }] })
function placeOf(points) {
  const kept = points.filter((point) => point.date >= monthsBack(points.at(-1).date, 240)), sorted = kept.map((point) => point.value).sort((a, b) => a - b)
  const years = round((at(kept.at(-1).date) - at(kept[0].date)) / DAY / 365.25, 1)
  return { date: kept.at(-1).date, since: kept[0].date, years, low: sorted[0], high: sorted.at(-1), usual: { low: sorted[Math.floor(sorted.length / 4)], high: sorted[Math.floor(sorted.length * 0.75)] } }
}
const measure = (key, unit, points, extra = {}) => !points.length ? { points } : ({ key, unit, draw: 'line', covers: null, points, ...(extra.every ? { gaps: [] } : { holes: [] }), place: placeOf(points), ...extra })
const RANGES = [['1W', 0], ['1M', 1], ['6M', 6], ['1Y', 12], ['5Y', 60], ['10Y', 120]]
function rangesOf(key, points, inForce = false) {
  const end = points.at(-1), on = (date) => points.filter((point) => point.date <= date).at(-1)
  const all = [...RANGES.map(([name, count]) => [name, count ? monthsBack(end.date, count) : plus(end.date, -7)]).filter(([, from]) => from > points[0].date), ['All', points[0].date]]
  return all.map(([name, asked]) => { const from = on(asked), date = inForce ? asked : from.date; return { key: name, from: date, changes: [{ series: key, value: round(end.value - from.value), unit: 'points', from: date, to: end.date, basis: null }] } })
}
const RATE_OF = (name, mainFrom = null) => ({ name, mainFrom })

function curveStudy(id, line) {
  const { name, lines, first, linked, provider, attribution } = CURVES[id], days = daysOf(first), points = pointsOf(days, (date) => yieldOn(id, line, date)), end = points.at(-1), before = points.at(-2)
  const less = line === '2y' ? '3m' : '2y', land = linked !== null, bank = land ? 'central-bank:qa-reserve' : 'central-bank:qa-union'
  const real = pointsOf(days, (date) => realOn(id, line, date)), policy = levels(BANKS[bank]).filter((point) => point.date >= first)
  const holes = line === '20y' ? [{ from: '1986-12-31', to: '1993-10-06' }] : []
  const months = Array.from({ length: 200 }, (_, index) => monthsBack('2026-11-01', 199 - index))
  return {
    instrument: { id, kind: 'yields', name }, value: { ...end, unit: PERCENT, says: 'yield' }, missing: null, unit: PERCENT,
    change: { value: round(end.value - before.value), unit: 'points', from: before.date, to: end.date, basis: null },
    series: [{ key: id, name, points, holes }], ranges: rangesOf(id, points),
    measures: [
      ...(real.length ? [measure('real_yield', PERCENT, real, { title: `Qa Land inflation-indexed par yield, ${line}, compounded twice a year` }), measure('priced_in', PERCENT, real.map((point) => ({ date: point.date, value: round(yieldOn(id, line, point.date) - point.value) })))] : []),
      measure('slope', POINTS, points.map((point) => ({ date: point.date, value: round(point.value - yieldOn(id, less, point.date), 3) })), { against: less }),
      measure('policy_rate', PERCENT, policy, { draw: 'steps', rate: RATE_OF(BANKS[bank].rate, BANKS[bank].mainFrom) }),
      ...(land ? [measure('over_euro_area', POINTS, pointsOf(days.filter((date) => date >= '2004-09-06'), (date) => { const other = yieldOn('yields:qa-coast', line, date); return other === null ? null : round(yieldOn(id, line, date) - other - 0.02, 3) }), { title: titleOf('yields:qa-coast', line) })] : []),
      ...(real.length ? [] : [measure('less_inflation', PERCENT, months.map((date, index) => ({ date, value: round(Math.sin(index / 11), 4) })), { every: 'month' })]),
    ].filter((one) => one.points.length),
    pending: [], title: titleOf(id, line), line, lines: lines.map((key) => ({ key, months: monthsOf(key) })), knownFrom: first, seenFrom: '2026-12-24', knownOn: null,
    sources: [{ provider, attribution, figures: land ? ['yield', 'real_yield', 'priced_in', 'slope', 'over_euro_area'] : ['yield', 'slope', 'less_inflation'], ours: land ? ['priced_in', 'slope', 'over_euro_area'] : ['slope', 'less_inflation'] }, ...(land ? [{ provider: 'qa_coast', attribution: CURVES['yields:qa-coast'].attribution, figures: ['over_euro_area'], ours: ['over_euro_area'] }] : []), { provider: 'qa_banks', attribution: 'Source: Qa Bank of Records, policy rates.', figures: ['policy_rate'] }],
  }
}

/* ---------- Banks ---------- */

/** Each bank's levels: the day one comes into force, and what it is. */
const MANY = [['1990-01-02', 8], ['1991-02-05', 7.5], ['1991-08-06', 6.75], ['1992-03-10', 6], ['1994-02-08', 6.25], ['1994-08-16', 7.125], ['1995-02-07', 7.5], ['2001-01-04', 7], ['2001-06-12', 5.5], ['2002-01-08', 3.5], ['2004-06-30', 3.75], ['2005-07-12', 4.75], ['2006-06-30', 5.25], ['2007-09-19', 4.75], ['2008-05-01', 2], ['2008-12-17', 0.125], ['2016-12-15', 0.625], ['2018-12-20', 2.375], ['2020-03-16', 0.125], ['2022-03-17', 0.375], ['2022-12-15', 4.375], ['2023-07-27', 5.375], ['2024-09-19', 4.875], ['2024-12-19', 4.375], ['2025-12-11', 3.625], ['2026-09-17', 3.875], ['2026-12-10', 4.125]]
export const BANKS = {
  'central-bank:qa-reserve': { name: 'Qa Reserve', rate: 'Policy rate of the central bank: Qa Reserve', mainFrom: null, last: '2026-12-21', moves: MANY },
  'central-bank:qa-union': { name: 'Qa Union Bank', rate: 'Qa Union deposit rate', mainFrom: '2024-09-18', last: LAST, moves: [['1999-01-01', 2], ['2000-06-09', 3.25], ['2001-09-18', 2.25], ['2003-06-06', 1], ['2006-08-09', 2], ['2008-07-09', 3.25], ['2009-01-21', 1], ['2014-06-11', -0.1], ['2019-09-18', -0.5], ['2022-07-27', 0], ['2023-09-20', 4], ['2024-06-12', 3.75], ['2024-09-18', 3.5], ['2025-06-11', 2], ['2026-12-22', 2.25]] },
  'central-bank:qa-still': { name: 'Qa Still Bank', rate: 'Policy rate of the central bank: Qa Still Bank', mainFrom: null, last: '2026-10-19', moves: [['2019-08-20', 4.25], ['2021-12-20', 3.8], ['2025-05-20', 3.65]], holes: [{ from: '2025-03-19', to: '2025-04-20' }] },
  'central-bank:qa-once': { name: 'Qa Once Bank', rate: 'Policy rate of the central bank: Qa Once Bank', mainFrom: null, last: '2026-12-21', moves: [['2024-02-01', 1.5]] },
}
const CALM = { quarterly: true, name: 'Qa Calm Bank', rate: 'Policy rate of the central bank: Qa Calm Bank', mainFrom: null, last: '2026-12-18', moves: [['2006-07-14', 0.25], ['2010-10-05', 0.1], ['2025-01-24', 0.5]] }
const FAILING = { 'yields:qa-limit': 'Qa Limit government bond yields', 'central-bank:qa-limit': 'Qa Limit Bank', 'central-bank:qa-down': 'Qa Down Bank', 'central-bank:qa-refused': 'Qa Refused Bank', 'central-bank:qa-broken': 'Qa Broken Bank', 'central-bank:qa-late': 'Qa Late Bank', 'central-bank:qa-stuck': 'Qa Stuck Bank' }
const levels = ({ moves, last, holes = [] }) => {
  const points = moves.map(([date, value]) => ({ date, value })), on = (date) => points.filter((point) => point.date <= date).at(-1).value
  return [...new Set([...points.map((point) => point.date), ...holes.flatMap(({ from, to }) => [from, to]), last])].sort().map((date) => ({ date, value: on(date) }))
}
const rateOn = ({ moves, last }, date, late = 31) => (date < moves[0][0] || at(date) - at(last) > late * DAY ? null : moves.filter(([from]) => from <= date).at(-1)[1])
/** Rounds of a point or more, each from its first move, as the backend finds them. */
function turnsOf(bank) {
  const found = [], [first, ...rest] = bank.moves
  let way = 0, start = null
  for (const [index, move] of rest.entries()) {
    const before = index ? rest[index - 1] : first, side = Math.sign(move[1] - before[1])
    if (way === 0) way = side
    if (side !== way && start === null) start = { from: move[0], before: before[1], side }
    if (start && Math.sign(move[1] - start.before) !== start.side) start = null
    if (start && Math.abs(move[1] - start.before) >= 1) { found.push(start); way = start.side; start = null }
  }
  return found.map(({ from, before, side }, index) => ({
    kind: side < 0 ? 'cuts' : 'rises', from, before, newest: index === found.length - 1,
    path: Array.from({ length: 37 }, (_, step) => { const [y, m] = from.split('-').map(Number); return iso(Date.UTC(y, m + step, 0)) }).filter((date, step) => date <= bank.last || step === 0 || date.slice(0, 7) === bank.last.slice(0, 7)).map((date) => round(rateOn(bank, date < bank.last ? date : bank.last) - before, 4)),
  }))
}
/** An invented index of world shares: its close on a day, and the first one it has. */
const WORLD_FIRST = '1993-01-04', worldOn = (date) => 900 * Math.exp((at(date) - at(WORLD_FIRST)) / DAY / 5200 + 0.22 * Math.sin((at(date) - at(WORLD_FIRST)) / DAY / 430))
/** What it did in the months of a round, from the close before its first move. It had no close in October 2001. */
function withShares(turns, last) {
  return turns.map((turn) => {
    if (turn.from <= WORLD_FIRST) return turn
    const before = worldOn(plus(turn.from, -1)), [y, m] = turn.from.split('-').map(Number)
    return { ...turn, shares: turn.path.map((_, step) => { const end = iso(Date.UTC(y, m + step, 0)); return end.startsWith('2001-10') ? null : round((worldOn(end < last ? end : last) / before - 1) * 100, 4) }) }
  })
}
const WORLD = { instrument: { id: 'index:qa-world', kind: 'index', name: 'Qa World' }, currency: 'USD', basis: 'without_dividends' }
function bankStudy(id, bank = BANKS[id]) {
  const points = levels(bank), end = points.at(-1), last = bank.moves.at(-1), before = bank.moves.at(-2)
  const days = daysOf('2004-09-06'), months = Array.from({ length: 300 }, (_, index) => monthsBack('2026-11-01', 299 - index)).filter((date) => date !== '2025-10-01')
  const quarters = Array.from({ length: 80 }, (_, index) => monthsBack('2026-07-01', 3 * (79 - index))).filter((date) => date !== '2025-10-01').map((date, index) => ({ date, value: round(1.8 + 1.5 * Math.sin(index / 6), 1) }))
  const prices = months.map((date, index) => ({ date, value: round(2.4 + 2 * Math.sin(index / 17), 1) })), gaps = [{ date: '2025-10-01', without: ['2025-10-01'] }]
  const rich = ['central-bank:qa-reserve', 'central-bank:qa-union'].includes(id), shared = id === 'central-bank:qa-reserve', turns = turnsOf(bank), bonds = id === 'central-bank:qa-reserve' ? 'yields:qa-land' : 'yields:qa-coast'
  return {
    instrument: { id, kind: 'central-bank', name: bank.name }, value: { ...end, unit: PERCENT, says: 'policy_rate' }, missing: null, unit: PERCENT,
    change: before ? { value: round(last[1] - before[1]), unit: 'points', from: plus(last[0], -1), to: last[0], basis: null } : null,
    series: [{ key: id, name: bank.name, points, draw: 'steps', holes: bank.holes ?? [] }], ranges: rangesOf(id, points, true),
    measures: rich ? [
      measure('ten_year_yield', PERCENT, pointsOf(days, (date) => yieldOn(bonds, '10y', date)), { title: titleOf(bonds, '10y') }),
      measure('inflation_12m', PERCENT, prices, { every: 'month', gaps }),
      measure('less_inflation', PERCENT, prices.map((point) => ({ date: point.date, value: round((rateOn(bank, point.date) ?? 0) - point.value, 3) })), { every: 'month', gaps }),
    ] : bank.quarterly ? [
      measure('inflation_12m', PERCENT, quarters, { every: 'quarter', gaps }),
      // The rate at the end of each quarter, which is dated by its first day.
      measure('less_inflation', PERCENT, quarters.map((point) => ({ date: point.date, value: round((rateOn(bank, plus(monthsBack(point.date, -3), -1)) ?? 0) - point.value, 3) })), { every: 'quarter', gaps }),
    ] : [],
    pending: [], rate: RATE_OF(bank.rate, bank.mainFrom), cycles: { least: 1, ...(shared ? { shares: WORLD } : {}), turns: shared ? withShares(turns, bank.last) : turns }, knownFrom: bank.moves[0][0], seenFrom: '2026-12-24', knownOn: null,
    sources: [{ provider: 'qa_banks', attribution: 'Source: Qa Bank of Records, policy rates.', figures: rich || bank.quarterly ? ['policy_rate', 'less_inflation'] : ['policy_rate'], ...(rich || bank.quarterly ? { ours: ['less_inflation'] } : {}) }, ...(rich ? [{ provider: 'qa', attribution: 'Source: Qa Statistics Office, table QA-1.', figures: ['inflation_12m', 'less_inflation'], ours: ['inflation_12m', 'less_inflation'] }, { provider: CURVES[bonds].provider, attribution: CURVES[bonds].attribution, figures: ['ten_year_yield'] }] : []), ...(bank.quarterly ? [{ provider: 'qa', attribution: 'Source: Qa Calm Statistics, table QC-1.', figures: ['inflation_12m', 'less_inflation'], ours: ['inflation_12m', 'less_inflation'] }] : []), ...(shared ? [{ provider: 'qa_world', attribution: 'Source: Qa Index House, world shares.', figures: ['world_shares'], ours: ['world_shares'] }] : [])],
  }
}

/* ---------- Values ---------- */

const PRICES = { price_if_up_0_5: 0.5, price_if_up_1: 1, price_if_up_2: 2 }, RISES = { rise_to_zero_1y: 1, rise_to_zero_3y: 3 }
const INTEREST = 'interest_on_1000'
/** What 1,000 is paid in a year, in two halves: a yield counted otherwise is brought to them. A yearly rate, whatever the maturity. */
export function interestOn(id, line, date) {
  const paid = yieldOn(id, line, date)
  return paid === null ? null : round((CURVES[id].counts.endsWith('continuously') ? 200 * (Math.exp(paid / 200) - 1) : paid) * 10, 4)
}
const IMPLIED = 'implied_1y'
/** The maturities that end a stretch of the implied rates, to year 10. */
const endsOf = (id) => CURVES[id].lines.filter((line) => line.endsWith('y') && monthsOf(line) <= 120)
/** The first year of the stretch that a maturity ends. */
export const fromYearOf = (id, line) => { const ends = endsOf(id), place = ends.indexOf(line); return place ? monthsOf(ends[place - 1]) / 12 + 1 : 1 }
const whyNone = (id, date) => (endsOf(id).every((line) => yieldOn(id, line, date) === null) ? null : endsOf(id).some((line) => yieldOn(id, line, date) === null) ? 'maturity_missing' : CURVES[id].none === date ? 'no_such_rate' : null)
/** The shape of the rate that a stretch implies, not the arithmetic: all of a day have one or none has. */
export function impliedOn(id, line, date) {
  if (yieldOn(id, line, date) === null || whyNone(id, date)) return null
  const ends = endsOf(id), before = ends[ends.indexOf(line) - 1], years = monthsOf(line) / 12, held = before ? monthsOf(before) / 12 : 0
  return round((yieldOn(id, line, date) * years - (before ? yieldOn(id, before, date) * held : 0)) / (years - held), 4)
}
function curveFigure(id, figure, line, date) {
  if (figure === IMPLIED) return endsOf(id).includes(line) ? impliedOn(id, line, date) : null
  if (figure === 'yield') return yieldOn(id, line, date)
  const years = monthsOf(line) / 12, { linked } = CURVES[id]
  if (figure === 'real_yield') return realOn(id, line, date)
  if (figure === INTEREST) return interestOn(id, line, date)
  if (linked === null || years < 2 || yieldOn(id, line, date) === null) return null
  // The shape of the real arithmetic, not the arithmetic: a longer bond loses more and forgives less.
  return figure in PRICES ? round(-PRICES[figure] * years / (1 + years / 14), 4) : years > RISES[figure] ? round(RISES[figure] * yieldOn(id, line, date) * (1 + years / 14) / years, 4) : null
}
const worked = (figure) => !['yield', 'real_yield'].includes(figure)
function valuesOf(query) {
  const kind = query.get('kind'), id = query.get('instrument'), every = query.get('every'), figures = (query.get('figures') ?? (kind ? 'policy_rate' : 'yield')).split(',')
  const banks = Object.keys(BANKS), first = kind ? '1990-01-01' : CURVES[id].first
  const from = query.get('from') ? `${query.get('from').slice(0, 7)}-01` : first
  const dates = every ? Array.from({ length: 1200 }, (_, index) => monthsBack('2026-12-01', 1199 - index)).filter((date) => date.slice(0, 7) >= from.slice(0, 7)) : query.get('dates').split(',')
  const asked = (date) => { if (!every) return date; const [y, m] = date.split('-').map(Number), end = iso(Date.UTC(y, m, 0)); return end < LAST ? end : LAST }
  const row = (instrument, line, figure, read, end, extra = {}) => {
    const days = dates.map((date) => { const day = asked(date); return kind ? day : open(day > LAST ? LAST : day) }), values = days.map((day) => read(day))
    if (values.every((value) => value === null) && read(end) === null) return []
    const why = figure === IMPLIED ? days.map((day) => whyNone(id, day)) : []
    return [{ instrument, line, figure, unit: figure === INTEREST ? { kind: 'money', currency: CURVES[id].money } : figure.startsWith('rise_') ? POINTS : PERCENT, ...extra, ...(figure === IMPLIED ? { fromYear: fromYearOf(id, line), ...(why.some(Boolean) ? { noValue: why } : {}) } : {}), values, days: every || days.every((day, index) => day === dates[index]) ? null : days.map((day, index) => (values[index] === null ? null : day)), newest: { date: end, value: read(end) } }]
  }
  const rows = kind
    ? banks.flatMap((key) => row(key, null, 'policy_rate', (date) => rateOn(BANKS[key], date), BANKS[key].last, { rate: RATE_OF(BANKS[key].rate, BANKS[key].mainFrom) }))
    : figures.flatMap((figure) => CURVES[id].lines.flatMap((line) => row(id, line, figure, (date) => curveFigure(id, figure, line, date), LAST, { title: titleOf(id, line) })))
  return {
    instruments: kind ? banks.map((key) => ({ id: key, kind, name: BANKS[key].name })) : [{ id, kind: 'yields', name: CURVES[id].name }], every, dates, knownOn: null, rows,
    sources: [kind ? { provider: 'qa_banks', attribution: 'Source: Qa Bank of Records, policy rates.', figures: ['policy_rate'] } : { provider: CURVES[id].provider, attribution: CURVES[id].attribution, figures, ...(figures.some(worked) ? { ours: figures.filter(worked) } : {}) }],
  }
}

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
const FAILS = {
  'yields:qa-limit': LIMIT, 'central-bank:qa-limit': LIMIT,
  'central-bank:qa-down': () => ({ status: 500, body: { detail: 'fixture failure' } }),
  'central-bank:qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }),
  'central-bank:qa-asked': () => ok({ ...bankStudy('central-bank:qa-once'), instrument: { id: 'central-bank:qa-asked', kind: 'central-bank', name: 'Qa Asked Bank' } }),
  'central-bank:qa-broken': () => ok({ ...bankStudy('central-bank:qa-reserve'), instrument: { id: 'central-bank:qa-broken', kind: 'central-bank', name: 'Qa Broken Bank' }, ranges: 'none' }),
  'central-bank:qa-calm': () => ok(bankStudy('central-bank:qa-calm', CALM)),
  'central-bank:qa-late': () => ok({ ...bankStudy('central-bank:qa-still'), instrument: { id: 'central-bank:qa-late', kind: 'central-bank', name: 'Qa Late Bank' } }, 7000),
  // Two banks with meetings (instrument-meetings.mjs), and one whose meetings come late.
  ...Object.fromEntries([['qa-vote', 'Qa Vote Bank', 'qa-reserve'], ['qa-council', 'Qa Council Bank', 'qa-union'], ['qa-slow', 'Qa Slow Bank', 'qa-reserve']].map(([slug, name, like]) => [`central-bank:${slug}`, () => ok({ ...bankStudy(`central-bank:${like}`), instrument: { id: `central-bank:${slug}`, kind: 'central-bank', name } })])),
  // Longer than the site waits for any answer.
  'central-bank:qa-stuck': () => ok({ ...bankStudy('central-bank:qa-still'), instrument: { id: 'central-bank:qa-stuck', kind: 'central-bank', name: 'Qa Stuck Bank' } }, 12_000),
}

/** The countries whose bonds they are: one, or those that share a curve. */
const OF_BONDS = { 'yields:qa-land': [['qa-north', 'Qa North']], 'yields:qa-coast': [['qa-place-1', 'Qa Place 1'], ['qa-place-2', 'Qa Place 2']], 'yields:qa-slow': [['qa-place-2', 'Qa Place 2']], 'yields:qa-tardy': [['qa-place-9', 'Qa Place 9']] }

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentRatesFixture(path, query = new URLSearchParams()) {
  if (path === '/v1/instruments/values') {
    const id = query.get('instrument')
    if (id === 'yields:qa-limit') return LIMIT()
    if (id === 'yields:qa-partial') return { status: 500, body: { detail: 'fixture failure' } }
    const unknown = id === 'yields:qa-older' && query.get('figures')?.split(',').find((figure) => [INTEREST, IMPLIED].includes(figure))
    if (unknown) return { status: 422, body: { detail: `No figure '${unknown}' here.` } }
    if (id ? !CURVES[id] : query.get('kind') !== 'central-bank') return null
    return ok(valuesOf(query), id === 'yields:qa-slow' ? 1500 : 0)
  }
  const tied = decodeURIComponent(path.match(/^\/v1\/instruments\/([^/]+)\/links$/)?.[1] ?? '')
  if (OF_BONDS[tied]) return ok({ instrument: { id: tied, kind: 'yields', name: CURVES[tied].name }, counts: {}, links: OF_BONDS[tied].map(([slug, name]) => ({ instrument: { id: `country:${slug}`, kind: 'country', name }, relation: 'government_bond_yield', basis: 'same_place', date: null, source: null })) }, tied === 'yields:qa-slow' ? 1500 : 0)
  const id = decodeURIComponent(path.match(/^\/v1\/instruments\/([^/]+)\/study$/)?.[1] ?? '')
  if (FAILS[id]) return FAILS[id]()
  if (id === 'central-bank:qa-empty') return ok({ ...bankStudy('central-bank:qa-once'), instrument: { id, kind: 'central-bank', name: 'Qa Empty Bank' }, value: null, change: null, series: [], ranges: [], sources: [] })
  if (BANKS[id]) return ok(bankStudy(id))
  if (!CURVES[id]) return null
  const line = query.get('line') ?? '10y'
  return CURVES[id].lines.includes(line) ? ok(curveStudy(id, line), id === 'yields:qa-slow' ? 800 : 0) : { status: 422, body: { detail: 'No such line here.' } }
}

/** Their rows in the search list. */
export const instrumentRatesRows = () => [
  ...Object.entries(CURVES).map(([id, { name }]) => [id, name]), ...Object.entries(BANKS).map(([id, { name }]) => [id, name]), ...Object.entries(FAILING), ['central-bank:qa-empty', 'Qa Empty Bank'], ['central-bank:qa-asked', 'Qa Asked Bank'], ['central-bank:qa-vote', 'Qa Vote Bank'], ['central-bank:qa-council', 'Qa Council Bank'], ['central-bank:qa-slow', 'Qa Slow Bank'],
].map(([id, name]) => ({ id, kind: id.split(':')[0], slug: id.split(':')[1], name, code: null, aliases: [] }))
