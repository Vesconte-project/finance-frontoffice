import { instrumentForecastsFixture } from './instrument-forecasts.mjs'
import { instrumentRatesFixture } from './instrument-rates.mjs'

/**
 * Invented banks whose rate a survey gives chances to, as the backend sends them (`/v1/instruments/<id>/probabilities`), each with its
 * band and its forecasts: no name and no figure here is a real one.
 *
 * - `central-bank:qa-odds`         a meeting that is over, two ends of years and the longer run, of which one adds up to 99 and one to 101; the edition before asked in other ranges about the last two
 * - `central-bank:qa-odds-newer`   a newer survey that is not whole: of one year that is shown, and of the meetings, of which none is; an edition with its day, corrected later
 * - `central-bank:qa-odds-first`   a first edition, ranges below zero, two of them as likely, no rate to mark, a question the site does not know, and no path
 * - `central-bank:qa-odds-many`    a meeting for each of twelve dates, and later ones left out
 * - `central-bank:qa-odds-none`, `-soon`, `-old`, `-down`, `-broken`  no survey, one still to be collected, a backend without the question, one that fails, and an answer that is not the contract's
 * - `central-bank:qa-odds-late`, `-late-none`, `-late-down`  the chances long after the page: whole, none and failing; `-late-path` the forecasts, `-late-all` both
 */
const RATES = 'Source: Qa Bank of Records, policy rates.', CREDIT = '© [year] Qa Exchange Office. Subject to the terms of use of its Survey of Rates.'
const label = (edition) => new Date(`${edition}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const RATE = { value: 1.5, date: '2026-12-21', name: 'Qa policy rate', mainFrom: null, source: RATES }
const editionOf = (edition, more = {}) => ({ edition, label: label(edition), published: null, corrected: null, ...more })
const two = (value) => Math.round(value * 100) / 100
/** Ranges a quarter of a point wide from an open start to an open end, the lowest first; `chances` and `before` are of them in that order. */
function ranges(lowest, chances, before, rate) {
  return chances.map((chance, index) => {
    const from = index ? two(lowest + 0.25 * (index - 1) + 0.01) : null, to = index < chances.length - 1 ? two(lowest + 0.25 * index) : null, had = before?.[index] ?? null
    return { from, to, title: `Qa chance, range ${index + 1}`, chance, before: had, change: had === null ? null : two(chance - had), holdsRate: rate && (from === null || rate.value > from - 0.01) && (to === null || rate.value <= to) }
  })
}
function target(period, { edition = '2026-10', had = '2026-09', same = true, ended = false, lowest = 0.5, chances, before = null, rate = RATE, more }) {
  return { period, ended, edition: editionOf(edition, more), before: had && { edition: had, label: label(had), published: null, sameRanges: same }, count: chances.length, total: two(chances.reduce((sum, one) => sum + one, 0)), ranges: ranges(lowest, chances, before, rate) }
}
const ASKED = { measure: 'policy_rate_probability_forecast', of: 'central_bank_policy_rate', by: 'survey', survey: 'market-expectations', stat: 'mean-probability', policy: 'own', source: CREDIT, whose: null, rate: RATE, missing: null, newerNotWhole: null, moreTargets: false }
const MEETING = { ...ASKED, every: 'day', counted: null, horizon: null }, YEAR = { ...ASKED, every: 'year', counted: 'year-end', horizon: null }, LONGER = { ...ASKED, every: 'month', counted: null, horizon: 'longer-run' }
const NEW_YEAR = target('2026-01-01', { chances: [0, 0, 1, 17, 61, 19, 1], before: [0, 0, 4, 57, 21, 17, 1] })
const WHOLE = [
  { ...MEETING, targets: [target('2026-10-28', { ended: true, chances: [0, 0, 0, 72, 27, 0, 0], before: [0, 1, 3, 60, 31, 4, 1] })] },
  { ...YEAR, targets: [NEW_YEAR, target('2027-01-01', { same: false, chances: [2, 6, 12, 17, 22, 25, 17], before: [null, null, null, null, null, null, 8] })] },
  { ...LONGER, targets: [target(null, { had: '2026-03', same: false, lowest: 0, chances: [3, 9, 20, 22, 20, 16, 10] })] },
]
const NEWER = { edition: '2026-12', label: label('2026-12') }
const HELD = {
  'qa-odds': WHOLE,
  'qa-odds-newer': [
    { ...MEETING, targets: [], missing: 'not_collected', newerNotWhole: { ...NEWER, periods: ['2027-01-27'] } },
    { ...YEAR, targets: [{ ...NEW_YEAR, edition: editionOf('2026-10', { published: '2026-11-05', corrected: '2026-11-20T10:00:00Z' }) }, WHOLE[1].targets[1]], newerNotWhole: { ...NEWER, periods: ['2026-01-01'] } },
    WHOLE[2],
  ],
  'qa-odds-first': [
    { ...MEETING, stat: 'median-probability', rate: null, targets: [target('2027-01-27', { had: null, rate: null, chances: [50, 50] })] },
    { ...YEAR, rate: null, targets: [target('2027-01-01', { had: null, rate: null, lowest: -0.75, chances: [4.5, 11, 32, 32, 14.25, 5] })] },
  ],
  'qa-odds-many': [{ ...MEETING, moreTargets: true, targets: Array.from({ length: 12 }, (_, index) => target(`${2027 + Math.floor(index / 8)}-${String((index % 8) + 2).padStart(2, '0')}-17`, { chances: [1, 4 + index, 60 - index * 3, 30 + index * 2, 5] })) }, WHOLE[1]],
  'qa-odds-broken': [{ ...WHOLE[1], targets: [{ ...NEW_YEAR, ranges: NEW_YEAR.ranges.slice(1) }] }],
}
for (const way of ['late', 'late-path', 'late-all']) HELD[`qa-odds-${way}`] = WHOLE
const NONE = { 'qa-odds-none': 'no_probabilities', 'qa-odds-late-none': 'no_probabilities', 'qa-odds-soon': 'not_collected' }
const BANKS = { ...Object.fromEntries(['qa-odds', ...['newer', 'first', 'many', 'broken', 'late', 'late-path', 'late-all', 'none', 'late-none', 'soon', 'old', 'down', 'late-down'].map((way) => `qa-odds-${way}`)].map((slug) => [slug, `Qa ${slug.slice(3).replaceAll('-', ' ')} bank`])) }
const LATE = 2500
const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })

function probabilities(slug, day) {
  const id = `central-bank:${slug}`, delayMs = /-late(-none|-down|-all)?$/.test(slug) ? LATE : 0, questions = HELD[slug]
  if (slug === 'qa-odds-old' || (day && day < '2026-12-10')) return { status: 404, body: { detail: 'Not Found' } }
  if (slug.endsWith('-down')) return { status: 500, body: { detail: 'fixture failure' }, delayMs }
  const head = { instrument: { id, kind: 'central-bank', name: BANKS[slug] }, knownFrom: questions ? '2026-12-10' : null, knownOn: day, missing: NONE[slug] ?? null }
  if (!questions) return ok({ ...head, questions: [], sources: [], links: [] }, delayMs)
  return ok({
    ...head, questions, links: [{ kind: 'source', url: 'https://example.com/qa-survey-of-rates' }, { kind: 'licence', url: 'https://example.com/qa-terms' }],
    sources: [{ provider: 'qa_exchange_office', attribution: CREDIT, figures: ['probabilities', 'probability_change'], ours: ['probability_change'] }, ...(questions.some(({ rate }) => rate) ? [{ provider: 'qa_records', attribution: RATES, figures: ['policy_rate'] }] : [])],
  }, delayMs)
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentProbabilitiesFixture(path, query = new URLSearchParams()) {
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|forecasts|probabilities)$/) ?? [], [kind, slug] = decodeURIComponent(name).split(':')
  if (kind !== 'central-bank') return null
  if (!BANKS[slug]) return end === 'probabilities' ? { status: 404, body: { detail: 'Not Found' } } : null
  if (end === 'probabilities') return probabilities(slug, query.get('known_on'))
  const like = end === 'study' || slug === 'qa-odds-first' ? 'qa-once' : 'qa-asked', { body, status } = (end === 'study' ? instrumentRatesFixture : instrumentForecastsFixture)(`/v1/instruments/central-bank:${like}/${end}`, query)
  return { status, body: { ...body, instrument: { id: `central-bank:${slug}`, kind, name: BANKS[slug] } }, delayMs: end === 'forecasts' && /-late-(path|all)$/.test(slug) ? LATE : 0 }
}

/** Their rows in the search list. */
export const instrumentProbabilitiesRows = () => Object.entries(BANKS).map(([slug, name]) => ({ id: `central-bank:${slug}`, kind: 'central-bank', slug, name, code: null, aliases: [] }))
