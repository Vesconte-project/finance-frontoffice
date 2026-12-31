/**
 * Invented forecasts, as the backend sends them (`/v1/instruments/<id>/forecasts`), of the invented indicators and central
 * banks of the other fixtures: no name and no figure here is a real one.
 *
 * - `macro:qa-jobs`     a committee's figures with their ranges, medians since Sep 2015, what followed, a second measure, and a survey of the means of its answers, for the years ahead and for the longer term
 * - `macro:qa-prices`   the same of a measure with no figure to compare, one edition corrected later
 * - `macro:qa-union`    one figure an edition, by a staff
 * - `macro:qa-gap`      a survey for each meeting, of a measure, by a forecaster and in a way of counting that the site has no words for
 * - `macro:qa-waits`    five seconds late
 * - `macro:qa-year`     none was known on a day before Mar 2026, and the answer has no such day before 2025-11-20
 * - `macro:qa-limit`, `qa-down`, `qa-broken`  over the limit, not loading, not what the contract says
 * - `macro:qa-brief`    a backend that does not know the question; the other indicators have no forecasts
 * - `central-bank:qa-reserve`  a rate by its own committee, the longer run apart, and output growth, which is of no page
 * - `central-bank:qa-asked`    the same rate, and a survey of it by meeting, by quarter and by year
 * - `central-bank:qa-met`      the survey by meeting, days after one: the rate that it left is not known yet
 * - `central-bank:qa-union`    a rate that is assumed, with none to compare
 * - `central-bank:qa-still`    held in the catalogue and still to be collected
 * - `central-bank:qa-late`     five seconds late
 * - `central-bank:qa-limit`, `qa-down`  over the limit, not loading; the other banks have no forecasts, and `qa-stuck` a backend without the question
 */
const PERCENT = { kind: 'percent', currency: null }
const COMMITTEE = 'Source: Qa Reserve Board, Summary of Projections.', STAFF = 'Source: Qa Union Bank, staff projections.', SURVEY = 'Source: Qa Survey of Forecasters (free to use with its name).', RECORDS = 'Source: Qa Bank of Records, policy rates.', MARKET = 'Qa Exchange Office, Survey of Rates, subject to its terms of use.', OFFICE = 'Source: Qa Statistics Office, table QA-3 (free to use with its name).'
const round = (value) => Math.round(value * 10) / 10
const NOW = '2026-12'
/** Every third month, from the first to the last. */
const quarterly = (from, to = NOW) => { const months = []; for (let [y, m] = from.split('-').map(Number); ;) { const month = `${y}-${String(m).padStart(2, '0')}`; if (month > to) return months; months.push(month); m += 3; if (m > 12) { m -= 12; y += 1 } } }
const KEYS = { all: ['central-high', 'central-low', 'high', 'low', 'median'], one: ['figure'], mean: ['mean'], answers: ['median', 'percentile-25', 'percentile-75'], survey: ['average', 'median'] }
const SAID = { 'central-high': 'upper end of the central tendency', 'central-low': 'lower end of the central tendency', high: 'highest projection', low: 'lowest projection', median: 'median projection', average: 'average', mean: 'mean', 'percentile-25': '25th percentile', 'percentile-75': '75th percentile' }
const MEDIANS_SINCE = '2015-09'

/** What an edition said of a target, `ahead` years before it ended: the farther, the wider and the more wrong. */
function said(key, edition, target, base) {
  const ahead = Math.max(0, target - (Number(edition.slice(0, 4)) + Number(edition.slice(5)) / 12) + 1), middle = base(target) + ahead * (0.3 * Math.sin(target * 2.3) + 0.35 * Math.sin(ahead * 3 + target))
  const half = 0.1 + 0.22 * ahead
  return { median: middle, figure: middle, mean: middle, average: middle + 0.1, 'percentile-25': middle - half, 'percentile-75': middle + half, 'central-low': middle - half, 'central-high': middle + half * 1.2, low: middle - half * 2, high: middle + half * 2.6, mystery: 9 }[key]
}
const start = { year: (at) => `${at}-01-01`, quarter: (at) => `${Math.floor(at)}-${String(Math.round((at % 1) * 12) + 1).padStart(2, '0')}-01`, day: (at) => at }

/** One item of `forecasts`. `targets` are numbers of years, and `had(target)` the editions that had it. */
function forecast({ whose, survey = null, says = null, horizon = null, more = false, measure, main = true, kind = 'forecast', by, policy = null, counted, every = 'year', source, keys = 'all', title, base, editions, targets, had, followed = () => [null, 'not_held'], corrected = {}, extra = [] }) {
  const used = [...KEYS[keys], ...extra]
  return {
    // One item leaves `whose` and `survey` out, as a backend from before them does.
    measure, main, kind, by, ...(whose === undefined ? {} : { whose, survey, says, moreTargets: more }), policy, counted, horizon, every, unit: PERCENT, source,
    figures: used.map((key) => ({ key, title: key === 'figure' ? title : `${title}: ${SAID[key] ?? key} of those asked` })),
    editions: editions.map((edition) => ({ edition, knownFrom: `${edition}-17T19:00:00Z`, corrected: corrected[edition] ?? null })), moreEditions: false,
    targets: targets.map((target) => {
      const mine = had(target), year = Math.floor(typeof target === 'number' ? target : Number(target.slice(0, 4)) + Number(target.slice(5, 7)) / 13), [value, missing] = followed(target)
      return {
        period: start[every](target), editions: mine,
        figures: Object.fromEntries(used.map((key) => [key, mine.map((edition) => (['median', 'average'].includes(key) && edition < MEDIANS_SINCE ? null : round(said(key, edition, typeof target === 'number' ? target : year, base))))]).filter(([, all]) => all.some((one) => one !== null))),
        followed: value, missing,
      }
    }),
    knownFrom: `${editions[0]}-18`, missing: null,
  }
}
/** The same of no date: one target, in every edition. */
const longer = (item, value) => ({
  ...item, counted: null, horizon: 'longer-run', every: 'quarter', figures: item.figures.map(({ key }) => ({ key, title: `In the longer run: ${SAID[key]} of those asked` })), moreTargets: false,
  targets: [{ period: null, editions: item.editions.map(({ edition }) => edition), figures: Object.fromEntries(item.figures.map(({ key }) => [key, item.editions.map(({ edition }) => (key === 'median' && edition < MEDIANS_SINCE ? null : round(value + { 'central-low': -0.2, 'central-high': 0.2, low: -0.4, high: 0.6, 'percentile-25': -0.3, 'percentile-75': 0.3 }[key] || value)))])), followed: null, missing: 'no_target' }],
})
const years = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index)
/** A year is first said in September three years before, and last in its own December. */
const inYears = (editions) => (year) => editions.filter((edition) => edition >= `${year - 3}-09` && edition <= `${year}-12`)
const over = (year, answer) => (year >= 2026 ? [null, 'not_ended'] : answer)
const jobs = (year) => 4.4 + 0.9 * Math.sin(year / 1.7), prices = (year) => 2.3 + 0.8 * Math.sin(year / 1.9), rate = (year) => 3.4 + 1.4 * Math.sin(year / 2.6)

const FULL = quarterly('2013-03')
const COMMITTEE_ITEM = { by: 'participants', whose: 'Qa Reserve Board', policy: 'own', source: COMMITTEE, editions: FULL, targets: years(2013, 2029), had: inYears(FULL) }
const jobsItem = forecast({ ...COMMITTEE_ITEM, measure: 'unemployment_rate_forecast', counted: 'q4-average', title: 'Qa Land unemployment rate, average of the fourth quarter', base: jobs, followed: (year) => (year < 2014 ? [null, 'not_complete'] : over(year, [{ value: round(jobs(year) + 0.1), says: 'average', title: 'Unemployment rate: Qa Land', source: OFFICE, early: year === 2025 }, null])) })
const pricesItem = forecast({ ...COMMITTEE_ITEM, whose: undefined, measure: 'pce_inflation_forecast', counted: 'q4-on-q4', title: 'Qa Land PCE inflation, fourth quarter on fourth quarter', base: prices, followed: (year) => over(year, [null, 'not_held']), corrected: { '2024-09': '2024-10-02T12:00:00Z' }, extra: ['mystery'] })
const coreItem = forecast({ ...COMMITTEE_ITEM, measure: 'core_pce_inflation_forecast', main: false, counted: 'q4-on-q4', title: 'Qa Land PCE inflation without food and energy, fourth quarter on fourth quarter', base: (year) => prices(year) + 0.3, followed: (year) => over(year, [null, 'not_held']) })
const rateItem = forecast({ ...COMMITTEE_ITEM, measure: 'policy_rate_forecast', counted: 'year-end', title: 'Qa rate at the end of the year', base: rate, editions: quarterly('2015-09'), targets: years(2015, 2029), had: inYears(quarterly('2015-09')), followed: (year) => over(year, [{ value: Math.round((rate(year) + 0.2) * 4) / 4 + 0.125, says: 'level_at_end', title: 'Policy rate of the central bank: Qa Reserve', source: RECORDS, early: false }, null]) })
const growthItem = forecast({ ...COMMITTEE_ITEM, measure: 'real_gdp_growth_forecast', main: false, counted: 'q4-on-q4', title: 'Growth of Qa Land', base: prices, followed: (year) => over(year, [null, 'not_held']) })
/** The codes and the shape of the survey of professional forecasters: the mean of this year and the two after it, and of one year far ahead. */
const ROUNDS = quarterly('2020-01', '2026-10'), yearOf = (edition) => Number(edition.slice(0, 4))
const SURVEY_ITEM = { measure: 'unemployment_rate_forecast', by: 'survey', whose: 'Qa Survey Office', survey: 'professional-forecasters', policy: 'own', counted: 'year-average', source: SURVEY, keys: 'mean', base: jobs, editions: ROUNDS }
const surveyItem = forecast({ ...SURVEY_ITEM, title: 'Qa Land unemployment rate, average of the year', targets: years(2020, 2028), had: (year) => ROUNDS.filter((edition) => year >= yearOf(edition) && year <= yearOf(edition) + 2), followed: (year) => over(year, [{ value: round(jobs(year)), says: 'average', title: 'Unemployment rate: Qa Land', source: OFFICE, early: false }, null]) })
const farItem = forecast({ ...SURVEY_ITEM, horizon: 'longer-term', title: 'Qa Land unemployment rate in the longer term, average of the year', targets: years(2024, 2030), had: (year) => ROUNDS.filter((edition) => year === yearOf(edition) + 4), followed: (year) => over(year, [{ value: round(jobs(year)), says: 'average', title: 'Unemployment rate: Qa Land', source: OFFICE, early: false }, null]) })
/** Those of the survey of market expectations: one rate after each meeting, at the end of each quarter and of each year, and in the longer run. */
const ASKING = ['2025-01', '2025-03', '2025-04', '2025-06', '2025-07', '2025-09', '2025-10', '2025-12', '2026-01', '2026-03', '2026-04', '2026-06', '2026-07', '2026-09', '2026-10', '2026-12']
const MARKET_ITEM = { measure: 'policy_rate_forecast', by: 'survey', whose: 'Qa Exchange Office', survey: 'market-expectations', says: 'most-likely', policy: 'own', source: MARKET, keys: 'answers', base: rate, editions: ASKING }
const SITTINGS = [2025, 2026, 2027].flatMap((year) => ['01-29', '03-19', '04-30', '06-18', '07-30', '09-17', '10-29', '12-10'].map((day) => `${year}-${day}`)), whenIs = (edition) => yearOf(edition) + (Number(edition.slice(5)) - 1) / 12
/** The rate that each meeting left: of the first of them, and of one a year later, the day is not proven. */
const UNPROVEN = '2026-03-19'
const afterMeeting = (day) => (day > '2026-12-20' ? [null, 'not_ended'] : day < '2025-02-01' || day === UNPROVEN ? [null, 'not_counted']
  : [{ value: Math.round(rate(whenIs(day.slice(0, 7))) * 4) / 4 + 0.125, says: 'level_after_meeting', title: 'Policy rate of the central bank: Qa Reserve', source: RECORDS, early: false }, null])
const marketItems = [
  forecast({ ...MARKET_ITEM, counted: null, every: 'day', title: 'Qa rate after each meeting', more: true, targets: SITTINGS, had: (day) => ASKING.filter((edition) => edition <= day.slice(0, 7) && whenIs(edition) >= whenIs(day.slice(0, 7)) - 1), followed: afterMeeting }),
  forecast({ ...MARKET_ITEM, counted: 'quarter-end', every: 'quarter', title: 'Qa rate at the end of the quarter', targets: Array.from({ length: 12 }, (_, index) => 2025 + index / 4), had: (at) => ASKING.filter((edition) => whenIs(edition) < at + 0.25 && whenIs(edition) >= at - 1), followed: (at) => (at >= 2026.75 ? [null, 'not_ended'] : [{ value: Math.round(rate(at) * 4) / 4 + 0.125, says: 'level_at_end', title: 'Policy rate of the central bank: Qa Reserve', source: RECORDS, early: false }, null]) }),
  forecast({ ...MARKET_ITEM, counted: 'year-end', title: 'Qa rate at the end of the year', targets: years(2025, 2029), had: (year) => ASKING.filter((edition) => year >= yearOf(edition) && year <= yearOf(edition) + 3), followed: (year) => over(year, [{ value: Math.round((rate(year) + 0.2) * 4) / 4 + 0.125, says: 'level_at_end', title: 'Policy rate of the central bank: Qa Reserve', source: RECORDS, early: false }, null]) }),
]
const MEETINGS = ['2026-10-28', '2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16'], ASKED = ['2026-09', '2026-10', '2026-12']
const meetingItem = forecast({ measure: 'qa_unheard_measure', by: 'panel', whose: null, survey: 'qa-unheard-survey', counted: 'after-the-meeting', every: 'day', source: SURVEY, keys: 'survey', title: 'Qa rate after the meeting', base: rate, editions: ASKED, targets: MEETINGS, had: (date) => ASKED.filter((edition) => edition <= date.slice(0, 7)), followed: (date) => (date < NOW ? [null, 'not_counted'] : [null, 'not_ended']) })
const STAFFED = quarterly('2013-12')
const staffItem = (more) => forecast({ by: 'staff', whose: 'Qa Union Bank', policy: 'markets', source: STAFF, keys: 'one', editions: STAFFED, targets: years(2013, 2029), had: (year) => STAFFED.filter((edition) => edition >= `${year - 3}-12` && edition <= `${year}-12`), ...more })
const unionItem = staffItem({ measure: 'unemployment_rate_forecast', counted: 'year-average', title: 'Qa union unemployment rate, average of the year: projection of the staff', base: jobs, followed: (year) => over(year, [{ value: round(jobs(year) - 0.1), says: 'average', title: 'Unemployment rate: Qa union, its 5 countries', source: OFFICE, early: false }, null]) })
const assumedItem = staffItem({ measure: 'short_term_rate_assumption', kind: 'assumption', counted: 'year-average', title: 'Interest rate assumed in the Qa Union projections, not a forecast of the bank: three-month QAIBOR, average of the year', base: rate, followed: (year) => over(year, [null, 'not_held']) })

const HELD = {
  'macro:qa-jobs': [jobsItem, longer(jobsItem, 4.2), farItem, surveyItem, { ...coreItem, source: COMMITTEE }],
  'macro:qa-prices': [pricesItem, longer({ ...pricesItem, figures: pricesItem.figures.filter(({ key }) => key !== 'mystery') }, 2), coreItem],
  'macro:qa-union': [unionItem],
  'macro:qa-gap': [meetingItem],
  'macro:qa-waits': [jobsItem],
  'macro:qa-year': [pricesItem],
  'macro:qa-broken': [{ ...jobsItem, every: 'fortnight' }],
  'central-bank:qa-reserve': [rateItem, longer(rateItem, 3), growthItem, longer(growthItem, 1.8)],
  // In the order of the backend, which is of no meaning.
  'central-bank:qa-met': [{ ...marketItems[0], targets: marketItems[0].targets.map((one) => (one.period === '2026-12-10' ? { ...one, followed: null, missing: 'not_complete' } : one)) }],
  'central-bank:qa-asked': [rateItem, longer(rateItem, 3), longer(marketItems[2], 3.1), marketItems[2], marketItems[1], marketItems[0]],
  'central-bank:qa-union': [assumedItem, { ...growthItem, by: 'staff', whose: 'Qa Union Bank', source: STAFF }],
  'central-bank:qa-still': [{ ...rateItem, editions: [], targets: [], knownFrom: null, missing: 'not_collected' }],
  'central-bank:qa-late': [rateItem, longer(rateItem, 3)],
}
const NONE = ['macro:qa-quiet', 'macro:qa-slow', 'macro:qa-late', 'macro:qa-past', 'central-bank:qa-once', 'central-bank:qa-empty', 'central-bank:qa-refused', 'central-bank:qa-broken']

/** As known on a day: the editions out by then, and no figure that followed after it. */
function on(day, item) {
  if (!day) return item
  const editions = item.editions.filter(({ knownFrom }) => knownFrom.slice(0, 10) <= day)
  if (!editions.length) return { ...item, editions, targets: [], missing: 'not_known_then' }
  const names = editions.map(({ edition }) => edition)
  return { ...item, editions, targets: item.targets.flatMap((target) => {
    const kept = target.editions.flatMap((edition, index) => (names.includes(edition) ? [index] : []))
    if (!kept.length) return []
    const ended = target.period !== null && target.period.slice(0, 4) < day.slice(0, 4)
    return [{ ...target, editions: kept.map((index) => target.editions[index]), figures: Object.fromEntries(Object.entries(target.figures).map(([key, list]) => [key, kept.map((index) => list[index])])), ...(target.period === null || ended ? {} : { followed: null, missing: 'not_ended' }) }]
  }) }
}

const down = (status, headers) => ({ status, body: { detail: 'fixture' }, headers })
/** What the backend answers to a read of the forecasts of one of these, or null for every other path. */
export function instrumentForecastsFixture(path, search = new URLSearchParams()) {
  const id = decodeURIComponent(/^\/v1\/instruments\/([^/]+)\/forecasts$/.exec(path)?.[1] ?? '')
  if (!id) return null
  const day = search.get('known_on')
  if (id.endsWith(':qa-limit')) return down(429, { 'retry-after': '240' })
  if (id.endsWith(':qa-down')) return down(500)
  if (!HELD[id] && !NONE.includes(id)) return down(404)
  if (day && day < (id === 'macro:qa-year' ? '2025-11-20' : '2013-03-18')) return down(404)
  const items = id === 'macro:qa-year' && day && day < '2026-03-01' ? HELD[id].map((item) => ({ ...item, editions: [], targets: [], missing: 'not_known_then' })) : (HELD[id] ?? []).map((item) => on(day, item))
  const said = [...new Set(items.map(({ source }) => source))], followed = [...new Set(items.flatMap(({ targets }) => targets.flatMap((target) => (target.followed ? [target.followed.source] : []))))]
  const body = {
    instrument: { id, kind: id.split(':')[0], name: `Qa ${id.split(':qa-')[1]}` }, knownOn: day, knownFrom: '2013-03-18', missing: items.length ? null : 'no_forecasts',
    sources: [...said.map((attribution) => ({ provider: 'qa', attribution, figures: ['forecast'] })), ...followed.map((attribution) => ({ provider: 'qa_office', attribution, figures: ['followed'], ...(attribution === OFFICE ? { ours: ['followed'] } : {}) }))],
    forecasts: items,
  }
  return { status: 200, body, delayMs: id === 'macro:qa-waits' || id === 'central-bank:qa-late' ? 5000 : 0 }
}
