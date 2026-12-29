import { countryPoints, instrumentCountriesFixture } from './instrument-countries.mjs'
import { linkAll } from './links.mjs'

/**
 * Two invented countries beside each other by what their governments pay for ten years, as the backend sends it: the
 * reading `gap` of `/study?line=ten_year_yield&against=…`, and `/related?line=ten_year_yield`. No name and no figure here is a real one.
 *
 * Against these the gap is not a line that comes at once:
 * - `country:qa-place-3`  no figure of January to March 2015
 * - `country:qa-place-4`  the backend is down
 * - `country:qa-place-5`  it comes after a second and a half
 * - `country:qa-place-7`  too few months in common
 * - `country:romania`     the reader's limit is reached
 *
 * One of the related, `country:qa-place-7`, has no last month. Those of `country:qa-place-2` come late, those of `country:qa-place-9` later still, and those of `country:qa-place-8` are too few for a list.
 */
const LINE = 'ten_year_yield', PATH = '/v1/instruments/'
const HOLE = ['2015-01-01', '2015-03-01'], SOURCE = 'Source: Qa Bank of Records, from national sources.'
const round = (value) => Number(value.toFixed(4))
const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const slugOf = (id) => id.split(':')[1]
/** Every country with such a yield, and its name. */
const lands = () => { const { rows, instruments } = instrumentCountriesFixture(`${PATH}values`, new URLSearchParams(`kind=country&figures=${LINE}&every=month&from=2026-07-01`)).body; return rows.map(({ instrument }) => ({ id: instrument, kind: 'country', name: instruments.find(({ id }) => id === instrument).name })) }
const pointsOf = (id) => countryPoints(slugOf(id), LINE).filter(({ date }) => id !== 'country:qa-place-3' || date < HOLE[0] || date > HOLE[1])

/** The months both have, this one less the other. */
export function gapPoints(id, against) {
  const other = new Map(pointsOf(against).map(({ date, value }) => [date, value]))
  return pointsOf(id).flatMap(({ date, value }) => (other.has(date) ? [{ date, value: round(value - other.get(date)) }] : []))
}

function study(id, against) {
  const all = lands(), other = all.find((one) => one.id === against), { body } = instrumentCountriesFixture(`${PATH}${id}/study`, new URLSearchParams(`line=${LINE}`))
  if (!body.series.length) return ok({ ...body, against: { instrument: other, basis: 'published_mean', missing: 'no_source' } })
  const few = against === 'country:qa-place-7', points = gapPoints(id, against), holes = [id, against].includes('country:qa-place-3') ? [{ from: '2014-12-01', to: '2015-04-01' }] : []
  const gap = { key: 'gap', unit: { kind: 'points', currency: null }, draw: 'line', covers: null, points, holes, place: null, title: `Long-term government bond yield: ${other.name}`, every: null, against }
  return ok({
    ...body, measures: few ? [] : [gap], against: { instrument: other, basis: 'published_mean', missing: few ? 'few_in_common' : null },
    sources: body.sources.map((source) => (few ? source : { ...source, figures: [...source.figures, 'gap'], ours: ['gap'] })),
  }, against === 'country:qa-place-5' ? 1500 : 0)
}

const TIED_TO = '2026-10-01', YEAR = Array.from({ length: 13 }, (_, index) => new Date(Date.UTC(2025, 9 + index, 1)).toISOString().slice(0, 10))
/** Invented: how alike each moved, by its place in the list. */
const TIES = [0.93, 0.88, 0.81, 0.74, 0.69, 0.55, 0.42, 0.31, 0.18, -0.12]
function related(id) {
  const all = lands(), own = all.find((one) => one.id === id), head = { instrument: own ?? { id, kind: 'country', name: 'Qa' }, line: LINE, every: 'month' }
  const none = (missing) => ok({ ...head, missing, tiedFrom: null, tiedTo: null, own: null, peers: [] })
  if (!own) return none('no_source')
  if (id === 'country:qa-place-8') return none('few_countries')
  const year = (one) => {
    const values = YEAR.map((date) => pointsOf(one).find((point) => point.date === date)?.value ?? null)
    return {
      basis: 'published_mean', change: values.at(-1) === null ? null : { value: round(values.at(-1) - values[0]), unit: 'points', from: YEAR[0], to: TIED_TO, basis: null },
      line: values.at(-1) === null ? null : { from: YEAR[0], to: TIED_TO, values: values.map((value) => (value === null ? null : round(value - values[0]))) },
    }
  }
  const peers = linkAll(all.filter((one) => one.id !== id).map((instrument, index) => ({ instrument, link: TIES[index % TIES.length], ...year(instrument.id) })), ({ instrument }) => (instrument.id === 'country:qa-place-7' ? 58 : 60)).sort((a, b) => Math.abs(b.link.value) - Math.abs(a.link.value))
  return ok({ ...head, missing: null, tiedFrom: '2021-10-01', tiedTo: TIED_TO, own: year(id), peers, sources: [{ provider: 'qa_record', attribution: SOURCE, figures: ['change_1y'], ours: ['change_1y'] }] }, { 'country:qa-place-2': 2500, 'country:qa-place-9': 5000 }[id] ?? 0)
}

/** What the backend answers on two countries, or null for another question. */
export function instrumentYieldGapsFixture(path, query = new URLSearchParams()) {
  const [, id = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related)$/) ?? [], own = decodeURIComponent(id), against = query.get('against')
  if (!own.startsWith('country:') || query.get('line') !== LINE || (end === 'study' && !against)) return null
  if (end === 'related') return related(own)
  if (against === 'country:qa-place-4') return { status: 503, body: { detail: 'fixture failure' } }
  if (against === 'country:romania') return { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
  return lands().some((one) => one.id === against) ? study(own, against) : { status: 404, body: { detail: 'No such instrument here.' } }
}
