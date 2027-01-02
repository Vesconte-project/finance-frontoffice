import { instrumentMarketsFixture } from './instrument-markets.mjs'

/**
 * Invented markets of company debt with what banks said of their loans to companies, as the backend sends it (`/v1/instruments/<id>/study?line=lending_standards`):
 * no name and no figure here is a real one. The first line of each is that of `credit:qa-bonds`.
 *
 * - `credit:qa-lending`         two sizes of borrower since 1990
 * - `credit:qa-lending-one`     small firms alone, for two years: too short for a usual range, with a quarter missing, and as many banks on each side in the last one
 * - `credit:qa-lending-behind`  small firms without the newest quarter
 * - `credit:qa-lending-none`, `-old`, `-down`, `-broken`  no figures, a backend that does not know the line, one that fails, and an answer that is not the contract's
 * - `credit:qa-lending-late`, `-late-none`, `-late-down`  long after the page; `-late-1440`, or any number: held back until the test that asks for it lets it go (`/__qa/held` of the stub) or 7 seconds have passed
 */
const LARGE = 'large-and-middle-market-firms', SMALL = 'small-firms', PERCENT = { kind: 'percent', currency: null }
const CREDIT = 'Source: Board of Qa, survey of lending officers.'
const one = (value) => Math.round(value * 10) / 10 + 0
const quarters = (from, to) => { const all = []; for (let [year, quarter] = from; year < to[0] || (year === to[0] && quarter <= to[1]); quarter === 4 ? (year += 1, quarter = 1) : quarter += 1) all.push(`${year}-${String(quarter * 3 - 2).padStart(2, '0')}-01`); return all }
/** Three times that banks were strict, and a small wave between them. */
const strict = (at, year, size) => size * Math.exp(-(((at - year) / 1.1) ** 2)), at = (date) => Number(date.slice(0, 4)) + Number(date.slice(5, 7)) / 12
const lineOf = (scale, tail) => { const dates = quarters([1990, 2], [2026, 4]); return dates.map((date, index) => ({ date, value: tail[index - dates.length + tail.length] ?? one(scale * (strict(at(date), 1990.2, 55) + strict(at(date), 2001, 58) + strict(at(date), 2008.7, 84) + strict(at(date), 2020.6, 70) + strict(at(date), 2023.4, 48) - 9 + 6 * Math.sin(index / 1.7))) })) }

function stretches(points) {
  const all = []
  for (const [index, point] of points.entries()) {
    if (point.value <= 0) continue
    const last = all.at(-1), next = last && points[index - 1]?.date === last.to && points[index - 1].value > 0 && Date.parse(point.date) - Date.parse(last.to) < 93 * 86_400_000
    if (next) Object.assign(last, { to: point.date, quarters: last.quarters + 1, highest: point.value > last.highest.value ? point : last.highest })
    else all.push({ from: point.date, to: point.date, quarters: 1, highest: point, ended: true })
  }
  return all.map((stretch) => ({ ...stretch, ended: stretch.to !== points.at(-1).date }))
}
function standard(borrowers, points) {
  const end = points.at(-1), kept = points.slice(-80), sorted = kept.map(({ value }) => value).sort((a, b) => a - b), whole = points.toSorted((a, b) => a.value - b.value)
  return {
    borrowers, title: `Qa net percentage, ${borrowers}`, date: end.date, value: end.value, balance: end.value > 0 ? 'tightened' : end.value < 0 ? 'eased' : 'as_many', before: points.at(-2),
    place: { date: end.date, since: kept[0].date, years: kept.length / 4, low: sorted[0], high: sorted.at(-1), usual: kept.length < 12 ? null : { low: sorted[Math.floor(sorted.length * 0.25)], high: sorted[Math.floor(sorted.length * 0.75)] } },
    highest: whole.at(-1), lowest: whole[0], tightened: stretches(points),
  }
}
function lending(id, name, lines) {
  const first = lines[0].points, end = first.at(-1)
  const ranges = [['6M', 2], ['1Y', 4], ['5Y', 20], ['10Y', 40], ['All', Infinity]].flatMap(([key, back]) => (back !== Infinity && first.length <= back ? [] : [{ key, from: first[Math.max(0, first.length - 1 - back)].date, changes: [] }]))
  return {
    instrument: { id, kind: 'credit', name }, value: { value: end.value, unit: PERCENT, date: end.date, says: 'lending_standards' }, missing: null, change: null, unit: PERCENT, title: `Qa net percentage, ${lines[0].borrowers}`,
    series: lines.map(({ points, holes = [] }, index) => ({ key: index ? SMALL : id, name: index ? null : name, points, holes })), ranges, measures: [], pending: [], every: 'quarter',
    line: 'lending_standards', lines: [{ key: 'spread' }, { key: 'excess_premium' }, { key: 'lending_standards' }], standards: lines.map(({ borrowers, points }) => standard(borrowers, points)),
    sources: [{ provider: 'qa_board', attribution: CREDIT, figures: ['lending_standards'] }],
  }
}
const large = { borrowers: LARGE, points: lineOf(1, [-3.1, 0, 1.7]) }, small = { borrowers: SMALL, points: lineOf(0.88, [4.2, 6.6, 3.9, 1.8, 5.1]) }
const short = quarters([2025, 1], [2026, 4]).map((date, index) => ({ date, value: [6, 3.5, -2, 9, 0, 4, -1.5, 0][index] })).filter(({ date }) => date !== '2026-01-01')
const HELD = { '': [large, small], '-one': [{ borrowers: SMALL, points: short, holes: [{ from: '2025-10-01', to: '2026-04-01' }] }], '-behind': [large, { ...small, points: small.points.slice(0, -1) }], '-late': [large, small] }
const WAYS = ['', '-one', '-behind', '-none', '-old', '-down', '-broken', '-late', '-late-none', '-late-down'], nameOf = (way) => `Qa${way.replaceAll('-', ' ')} company lending`
const LATE = 2500, HELD_BACK = /^-late-\d+$/, HELD_MS = 7000

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentLendingFixture(path, query = new URLSearchParams()) {
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related)$/) ?? [], id = decodeURIComponent(name), way = id.replace(/^credit:qa-lending/, '')
  if (HELD_BACK.test(way)) {
    const sent = instrumentLendingFixture(path.replace(/(-late)-\d+\//, '$1/'), query), waits = end === 'study' && query.get('line') === 'lending_standards'
    return { status: sent.status, body: { ...sent.body, instrument: { ...sent.body.instrument, id, name: nameOf(way) } }, ...(waits ? { held: { ms: HELD_MS, then: 0 } } : {}) }
  }
  if (way === id || !WAYS.includes(way)) return null
  const instrument = { id, kind: 'credit', name: nameOf(way) }, delayMs = way.startsWith('-late') ? LATE : 0
  if (end === 'related' || query.get('line') !== 'lending_standards') { const { status, body } = instrumentMarketsFixture(`/v1/instruments/credit:qa-bonds/${end}`, query); return { status, body: { ...body, instrument } } }
  if (way === '-old') return { status: 422, body: { detail: { error: 'unknown_line', availableLines: ['spread', 'excess_premium'] } } }
  if (way.endsWith('-down')) return { status: 500, body: { detail: 'fixture failure' }, delayMs }
  if (way.endsWith('-none')) return { status: 200, body: { instrument, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line: 'lending_standards', lines: [{ key: 'spread' }], sources: [] }, delayMs }
  const body = lending(id, instrument.name, HELD[way] ?? HELD[''])
  return { status: 200, body: way === '-broken' ? { ...body, standards: body.standards.map((one) => ({ ...one, value: one.value + 1 })) } : body, delayMs }
}

/** Their rows in the search list. */
export const instrumentLendingRows = () => WAYS.map((way) => ({ id: `credit:qa-lending${way}`, kind: 'credit', slug: `qa-lending${way}`, name: nameOf(way), aliases: [] }))
