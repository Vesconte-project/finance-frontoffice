/**
 * Invented countries, as the backend sends them (`/v1/instruments/<id>/study`, `/links` and `/v1/instruments/values`):
 * no name and no figure here is a real one.
 *
 * - `country:qa-north`    every figure, a year without one, and a central bank, a currency and bonds with pages
 * - `country:qa-south`    few figures: prices and manufacturing stopped years ago, one by the quarter, a currency without a page
 * - `country:qa-isle`     the search names it and no source has a figure of it; it has a currency
 * - `country:qa-partial`  its first chapter comes, and nothing else does
 * - `country:qa-place-1` to `-18`   more of them, for the table
 * - `country:qa-limit`, `-down`, `-refused`, `-broken`, `-slow`, `-stuck`: each way a page can fail or wait
 */
const PERCENT = { kind: 'percent', currency: null }, DOLLARS = { kind: 'money-compact', currency: 'USD' }, PEOPLE = { kind: 'count', currency: null }
const TODAY = '2026-12-25'
const round = (value, digits = 4) => Number(value.toFixed(digits))
const two = (value) => String(value).padStart(2, '0')

/** Each figure: how often it comes, its last date and the first year of it, the title of its series, how it is counted. */
const FIGURES = {
  output: { every: 'year', last: '2025-01-01', first: 1960, unit: DOLLARS, title: 'Gross domestic product in current US dollars', basis: 'current_prices', source: 'bank' },
  current_account: { every: 'year', last: '2025-01-01', first: 1980, title: 'Current account balance, share of gross domestic product', source: 'bank' },
  debt_service: { every: 'quarter', last: '2026-04-01', first: 1999, title: 'Debt service of households and companies, share of their income', source: 'record' },
  government_debt: { every: 'quarter', last: '2026-04-01', first: 1995, title: 'Debt of the general government at face value, share of gross domestic product', basis: 'face_value', source: 'record' },
  growth: { every: 'year', last: '2025-01-01', first: 1961, title: 'Growth of gross domestic product at constant prices, year on year', basis: 'after_inflation', source: 'bank' },
  house_prices: { every: 'quarter', last: '2026-07-01', first: 1990, title: 'House prices after inflation, change over 12 months', basis: 'after_inflation', source: 'record' },
  household_debt: { every: 'quarter', last: '2026-04-01', first: 1995, title: 'Debt of households and the non-profit institutions serving them, share of gross domestic product', basis: 'market_value', source: 'record' },
  inflation: { every: 'month', last: '2026-11-01', first: 1975, title: 'Consumer prices, change over 12 months', source: 'record' },
  manufacturing: { every: 'year', last: '2024-01-01', first: 1970, title: 'Value added by manufacturing, share of gross domestic product', source: 'bank' },
  policy_rate: { every: null, last: '2026-12-21', first: 2005, source: 'record' },
  population: { every: 'year', last: '2025-01-01', first: 1960, unit: PEOPLE, title: 'Population in the middle of the year', source: 'bank' },
  services: { every: 'year', last: '2024-01-01', first: 1970, title: 'Value added by services, share of gross domestic product', source: 'bank' },
  unemployment: { every: 'year', last: '2025-01-01', first: 1991, title: 'Unemployment, share of the labour force, as estimated by the ILO', basis: 'ilo_estimate', source: 'bank' },
}
const LINES = Object.keys(FIGURES)
const PLACES = Array.from({ length: 18 }, (_, index) => [`qa-place-${index + 1}`, { name: `Qa Place ${index + 1}`, seed: index + 3, size: 0.05 * 1.5 ** index }])
const COUNTRIES = {
  'qa-north': { name: 'Qa North', seed: 1, size: 3.2, holes: { growth: [1990] }, links: ['central-bank:qa-reserve', 'currency:qa-crown', 'macro:qa-jobs', 'yields:qa-land'] },
  'qa-south': { name: 'Qa South', seed: 2, size: 0.3, lines: ['output', 'growth', 'inflation', 'manufacturing', 'population', 'services'], last: { inflation: '2025-07-01', manufacturing: '2021-01-01' }, every: { inflation: 'quarter' }, currency: 'QQS' },
  'qa-partial': { name: 'Qa Partial', seed: 2, size: 0.4 },
  ...Object.fromEntries(PLACES),
}
const NOTHING = { 'qa-isle': { name: 'Qa Isle', currency: 'QQI' } }
const FAILING = { 'qa-limit': 'Qa Limit', 'qa-down': 'Qa Down', 'qa-refused': 'Qa Refused', 'qa-broken': 'Qa Broken', 'qa-slow': 'Qa Slow', 'qa-stuck': 'Qa Stuck' }

const linesOf = (land) => LINES.filter((line) => !land.lines || land.lines.includes(line))
const everyOf = (land, line) => land.every?.[line] ?? FIGURES[line].every
const lastOf = (land, line) => land.last?.[line] ?? FIGURES[line].last

/** An invented figure of a country on the first day of its period. */
function level({ seed, size }, line, date) {
  const [year, month] = date.split('-').map(Number), time = year + (month - 1) / 12, wave = Math.sin(time / 2.3 + seed) + 0.4 * Math.sin(time * 1.7 + seed * 2)
  switch (line) {
    case 'output': return round(size * 1e12 * Math.exp((time - 2025) * 0.052) * (1 + wave * 0.04), 0)
    case 'population': return Math.round(size * 2.1e7 * Math.exp((time - 2025) * 0.008))
    case 'growth': return round(2.1 + wave * 2.2)
    case 'inflation': return round(2.6 + wave * 1.9)
    case 'unemployment': return round(6.4 + wave * 1.8)
    case 'house_prices': return round(1.5 + wave * 5)
    case 'current_account': return round(wave * 3.1)
    case 'debt_service': return round(13 + wave * 1.2, 1)
    case 'government_debt': return round(60 + seed * 4 + wave * 6 + (time - 2010) * 0.8, 1)
    case 'household_debt': return round(48 + seed * 2 + wave * 4, 1)
    case 'manufacturing': return round(17 + wave - (time - 2010) * 0.11)
    case 'services': return round(58 + wave + (time - 2010) * 0.24)
    default: return null
  }
}
/** The moves of its policy rate, each on its day. */
const movesOf = ({ seed }) => Array.from({ length: 22 }, (_, index) => ({ date: `${2005 + index}-${two(1 + ((index * 5 + seed) % 12))}-12`, value: Math.max(0.25, round(2.5 + Math.round(Math.sin(index / 3 + seed) * 8) / 4, 3)) }))

const STEP = { month: 1, quarter: 3, year: 12 }
/** Every period of a figure that has one, by its first day. */
function points(land, line) {
  if (line === 'policy_rate') { const moves = movesOf(land).filter(({ date }) => date <= lastOf(land, line)); return [...moves, { date: lastOf(land, line), value: moves.at(-1).value }].filter((point, index, all) => index === 0 || point.date > all[index - 1].date) }
  const found = [], step = STEP[everyOf(land, line)], last = lastOf(land, line)
  for (let at = 0; ; at += step) {
    const date = `${FIGURES[line].first + Math.floor(at / 12)}-${two((at % 12) + 1)}-01`
    if (date > last) return found
    if (!land.holes?.[line]?.includes(Number(date.slice(0, 4)))) found.push({ date, value: level(land, line, date) })
  }
}
export const countryPoints = (slug, line) => points(COUNTRIES[slug], line)

const SOURCES = {
  bank: (figures) => ({ provider: 'qa_world', attribution: `Source: Qa World Fund, table ${figures[0].toUpperCase()}.`, figures }),
  record: (figures) => ({ provider: 'qa_record', attribution: 'Source: Qa Bank of Records, from national sources.', figures }),
}
const sourcesOf = (figures) => [...figures.filter((figure) => FIGURES[figure].source === 'bank').map((figure) => SOURCES.bank([figure])), ...(figures.some((figure) => FIGURES[figure].source === 'record') ? [SOURCES.record(figures.filter((figure) => FIGURES[figure].source === 'record'))] : [])]
const meaning = (land, line) => ({
  ...(line === 'policy_rate' ? { rate: { name: 'Policy rate of the central bank: Qa Reserve', mainFrom: null } } : { title: `${FIGURES[line].title}: ${land.name}`, every: everyOf(land, line) }),
  ...(FIGURES[line].basis ? { basis: FIGURES[line].basis } : {}),
})
const unitOf = (line) => FIGURES[line].unit ?? PERCENT
const back = (date, years) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`

function study(slug, land, line) {
  const own = linesOf(land).includes(line), head = { instrument: { id: `country:${slug}`, kind: 'country', name: land.name } }, lines = [...(linesOf(land).includes('output') ? ['output'] : []), ...linesOf(land).filter((key) => key !== 'output')].map((key) => ({ key }))
  if (!own) return { ...head, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line, lines }
  const held = points(land, line), last = held.at(-1), rate = line === 'policy_rate', amount = unitOf(line) !== PERCENT, key = `country:${slug}`
  const by = (from, to) => ({ value: amount ? round((to.value / from.value - 1) * 100, 2) : round(to.value - from.value, 2), unit: amount ? 'percent' : 'points', from: from.date, to: to.date, basis: null })
  const lengths = [...(rate || STEP[everyOf(land, line)] === 1 ? [['1Y', 1]] : []), ['5Y', 5], ['10Y', 10]]
  const ranges = [...lengths.map(([name, years]) => [name, back(last.date, years)]).filter(([, from]) => from > held[0].date), ['All', held[0].date]].map(([name, from]) => {
    const start = rate ? { ...held.findLast((point) => point.date <= from), date: from } : held.find((point) => point.date >= from)
    return { key: name, from: start.date, changes: [{ ...by(start, last), series: key }] }
  })
  const moved = rate ? held.findLast((point, index) => index > 0 && point.value !== held[index - 1].value) : last, before = held[held.indexOf(moved) - 1]
  const holes = (land.holes?.[line] ?? []).map((year) => ({ from: `${year - 1}-01-01`, to: `${year + 1}-01-01` }))
  return {
    ...head, value: { value: last.value, unit: unitOf(line), date: last.date, says: line }, missing: null, change: by(before, moved), unit: unitOf(line),
    series: [{ key, name: land.name, points: held, ...(rate ? { draw: 'steps' } : {}), holes }], ranges, measures: [], pending: [], ...meaning(land, line), line, lines, knownFrom: TODAY, sources: sourcesOf([line]),
  }
}

/** How long a figure stands, in months. */
const STANDS = { month: 4, quarter: 9, year: 24 }
const monthsFrom = (from, to) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))
function values(query) {
  const one = query.get('instrument')?.split(':')[1], lands = one ? [one] : Object.keys(COUNTRIES), figures = query.get('figures').split(','), every = query.get('every')
  const from = Number((query.get('from') ?? '1960').slice(0, 4)), dates = every ? Array.from({ length: 2026 - from + 1 }, (_, index) => `${from + index}-01-01`) : query.get('dates').split(',')
  const rows = lands.flatMap((slug) => figures.filter((figure) => linesOf(COUNTRIES[slug]).includes(figure)).map((figure) => {
    const land = COUNTRIES[slug], held = points(land, figure), rate = figure === 'policy_rate', often = everyOf(land, figure)
    const found = dates.map((date) => {
      if (every) return (rate ? (held.findLast((point) => point.date.slice(0, 4) <= date.slice(0, 4)) ?? null) : held.findLast((point) => point.date.startsWith(date.slice(0, 4)))) ?? null
      const point = held.findLast((item) => item.date <= date) ?? null
      return point && (rate || monthsFrom(point.date, date) < STANDS[often]) ? point : null
    })
    return { instrument: `country:${slug}`, line: null, figure, unit: unitOf(figure), values: found.map((point) => point?.value ?? null), days: every && often === 'year' ? null : found.map((point) => point?.date ?? null), newest: { date: held.at(-1).date, value: held.at(-1).value }, ...meaning(land, figure), ...(rate ? { every: 'day' } : {}) }
  }))
  return { instruments: lands.map((slug) => ({ id: `country:${slug}`, kind: 'country', name: COUNTRIES[slug].name })), every, dates, knownOn: null, rows, sources: sourcesOf(figures.filter((figure) => rows.some((row) => row.figure === figure))) }
}

const LINKED = {
  'central-bank:qa-reserve': ['Qa Reserve', 'central_bank_policy_rate', 'same_series', '2005-01-12'], 'currency:qa-crown': ['Qa crown', 'currency', 'same_currency', null], 'macro:qa-jobs': ['Qa Land jobs', 'unemployment_rate', 'same_place', null], 'yields:qa-land': ['Qa Land government bond yields', 'government_bond_yield', 'same_place', null],
}
function links(slug, land) {
  const found = (land.links ?? []).map((id) => { const [name, relation, basis, date] = LINKED[id], kind = id.split(':')[0]; return { instrument: { id, kind, name }, relation, basis, date, source: basis === 'same_currency' ? null : { provider: 'qa', attribution: 'Source: Qa Statistics Office.' }, ...(basis === 'same_currency' ? { currency: 'QQN' } : {}) } })
  if (land.currency) found.push({ instrument: null, relation: 'currency', basis: 'same_currency', date: null, source: null, currency: land.currency })
  return { instrument: { id: `country:${slug}`, kind: 'country', name: land.name }, counts: {}, links: found }
}

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
const DOWN = () => ({ status: 500, body: { detail: 'fixture failure' } })
const as = (slug) => ({ ...study('qa-south', COUNTRIES['qa-south'], 'output'), instrument: { id: `country:${slug}`, kind: 'country', name: FAILING[slug] } })
const FAILS = {
  'qa-limit': LIMIT, 'qa-down': DOWN, 'qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }), 'qa-broken': () => ok({ ...as('qa-broken'), ranges: 'none' }),
  // After the band has stopped waiting; and longer than the site waits for any answer.
  'qa-slow': () => ok(as('qa-slow'), 7000), 'qa-stuck': () => ok(as('qa-stuck'), 12_000),
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCountriesFixture(path, query = new URLSearchParams()) {
  if (path === '/v1/instruments/values') {
    const slug = query.get('instrument')?.match(/^country:(.+)$/)?.[1]
    if (query.get('kind') === 'country') return ok(values(query))
    if (!slug) return null
    if (slug === 'qa-limit') return LIMIT()
    if (FAILING[slug] || slug === 'qa-partial') return DOWN()
    if (NOTHING[slug]) return ok({ instruments: [{ id: `country:${slug}`, kind: 'country', name: NOTHING[slug].name }], every: query.get('every'), dates: query.get('dates')?.split(',') ?? ['2026-01-01'], knownOn: null, rows: [], sources: [] })
    return COUNTRIES[slug] ? ok(values(query)) : null
  }
  const [, id = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|links)$/) ?? [], slug = decodeURIComponent(id).match(/^country:(.+)$/)?.[1]
  if (!slug) return null
  if (FAILS[slug]) return end === 'study' || slug === 'qa-limit' ? FAILS[slug]() : ok(links(slug, { name: FAILING[slug] }))
  if (end === 'links' && slug === 'qa-partial') return DOWN()
  const land = COUNTRIES[slug] ?? NOTHING[slug]
  if (!land) return null
  if (end === 'links') return ok(links(slug, land))
  const line = query.get('line')
  if (line && !LINES.includes(line)) return { status: 422, body: { detail: 'No such line here.' } }
  if (NOTHING[slug]) return ok({ instrument: { id: `country:${slug}`, kind: 'country', name: land.name }, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], ...(line ? { line } : {}), lines: [] })
  return ok(study(slug, land, line ?? 'output'))
}

/** Their rows in the search list. */
export const instrumentCountriesRows = () => [...Object.entries({ ...COUNTRIES, ...NOTHING }).map(([slug, { name }]) => [slug, name]), ...Object.entries(FAILING)]
  .map(([slug, name]) => ({ id: `country:${slug}`, kind: 'country', slug, name, code: null, aliases: [] }))
