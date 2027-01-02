/**
 * Invented regions of the invented countries of `instrument-property.mjs`, as the backend sends them: `/places` of a country and
 * `/study?place=`. The codes are real ones, so that the site's own outlines are drawn; no name and no figure is.
 *
 * - `country:qa-homes`       26 regions with all five measures; two without a figure of the year, and one that never had any; years left out; one drawn anew; of unemployment no year that most have. The country has the years that they lack
 * - `country:qa-homes-few`   400 regions, by net arrivals and by nights alone; the line of the second one fails
 * - `country:qa-homes-none`  one region
 * - `country:qa-homes-plain` 73 regions of a country whose outlines may not be used
 * - `country:qa-homes-rents` 316 places of an office with codes of its own, by a year of rent; one late, one a month behind, one without. `country:united-kingdom` has the same, invented too, and answers after the page: the site keeps the room of its answer by its name; `country:germany` too, with 400 regions and, by income, 38
 * - `country:qa-homes-asked` four regions by quarter, with what is asked for vacant homes: the first ends a quarter before the others and lacks one of 2020. `country:united-states` has the same, invented too, and answers after the page
 * - `country:qa-homes-old`   a backend that does not know the question; `-down` one that fails; `-late` says after the page that it knows of none; `country:portugal` answers after it, as the first one
 */
import { readFileSync } from 'node:fs'

const CODES = JSON.parse(readFileSync(new URL('../../tests/fixtures/region-codes.json', import.meta.url), 'utf8'))
const PER_THOUSAND = { kind: 'per_thousand', currency: null }, MEASURES = {
  net_arrivals: { level: 'nuts3', unit: PER_THOUSAND, size: 6, swing: 14 }, population_change: { level: 'nuts3', unit: PER_THOUSAND, size: 1, swing: 9 },
  home_income: { level: 'nuts2', unit: { kind: 'money', currency: 'EUR', per: 'person' }, basis: 'current_prices', size: 14_000, swing: 4_000 }, unemployment_15_to_74: { level: 'nuts2', unit: { kind: 'percent', currency: null }, size: 6.4, swing: 2.6 },
  short_let_nights: { level: 'nuts3', unit: { kind: 'count', currency: null }, size: 600_000, swing: 580_000 },
}
const ALL = Object.keys(MEASURES), RENTS = ['year_of_rent_flats', 'year_of_rent_terraced_houses'], COUNTRIES = { 'qa-homes': ['PT', ALL], portugal: ['PT', ALL], 'qa-homes-few': ['DE', ['net_arrivals', 'short_let_nights']], germany: ['DE', ['net_arrivals', 'short_let_nights', 'home_income']], 'qa-homes-none': ['LU', ['net_arrivals']], 'qa-homes-plain': ['PL', ALL], 'qa-homes-rents': ['GB', RENTS], 'qa-homes-asked': ['US', ['asking_price', 'asking_rent']], 'united-states': ['US', ['asking_price', 'asking_rent']], 'united-kingdom': ['GB', RENTS] }
const LEFT_OUT = new Set([2020, 2022]), day = (year) => `${year}-01-01`, unitOf = ({ kind, currency, per }) => ({ kind, currency, ...(per ? { per } : {}) })
const nameOf = (id) => `Qa Region ${id.slice(2)}`, parentOf = (id, level) => (level === 'nuts3' ? { id: id.slice(0, 4), name: nameOf(id.slice(0, 4)), level: 'nuts2' } : { id: id.slice(0, 3), name: nameOf(id.slice(0, 3)), level: 'nuts1' })
/** Those that lack something in the country with every measure. */
const ENDS_EARLY = new Set(['PT150', 'PT200']), NEVER = 'PT300', ANEW = 'PT1A0', SHORT = new Set(['net_arrivals', 'population_change']), FEW = 'unemployment_15_to_74'

/** Its figures by year: none for one without. */
function pointsOf(id, key, at) {
  const { size, swing, unit } = MEASURES[key]
  if (id === NEVER && SHORT.has(key)) return []
  if (id.startsWith('PT') && key === FEW) return [2014 + at, 2015 + at].map((year) => ({ date: day(year), value: size + at / 10 }))
  const years = Array.from({ length: 11 }, (_, index) => 2014 + index).filter((year) => !(SHORT.has(key) && LEFT_OUT.has(year)) && !(SHORT.has(key) && ENDS_EARLY.has(id) && year > 2019))
  return years.map((year) => ({ date: day(year), value: Number((size + swing * Math.sin(at * 1.7 + (year - 2014) / 5)).toFixed(unit.kind === 'money' || unit.kind === 'count' ? 0 : 1)) || 0 }))
}
const holesOf = (points) => points.flatMap(({ date }, at) => (at && Number(date.slice(0, 4)) - Number(points[at - 1].date.slice(0, 4)) > 1 ? [{ from: points[at - 1].date, to: date }] : []))
const sourceOf = (key) => [{ provider: 'qa', attribution: 'Source: Qa Union Statistics.', figures: [key, 'country'] }]
/** The whole country by the same measure, with figures in the years that were left out of its regions. */
const wholeOf = (key) => { const { size, unit } = MEASURES[key]; return Array.from({ length: 11 }, (_, index) => ({ date: day(2014 + index), value: unit.kind === 'count' ? 45_000_000 + index * 40_000 : Number((size * (0.9 + index / 50)).toFixed(unit.kind === 'money' ? 0 : 1)) })) }
/** The country is counted in another way from here on. */
const BREAK = day(2022)
/** The years that no region has: left out, since they do not add up to the country, or never published. */
const emptyOf = (key) => (SHORT.has(key) ? [{ date: day(2012), reason: null }, ...[...LEFT_OUT].map((year) => ({ date: day(year), reason: 'places_do_not_add_up' }))] : [])

/** The months of a place, each with an invented rent and price. The third is late, the fourth a month behind, and the fifth has none. */
const MONTHS = Array.from({ length: 82 }, (_, index) => `${2020 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`), ENDS = { 2: '2026-05-01', 3: '2026-09-01', 4: '' }
const rentsOf = (key, at) => MONTHS.filter((date) => date <= (ENDS[at] ?? '9')).map((date, index) => {
  const more = key === RENTS[1], rent = 640 + ((at * 37) % 900) + index * 4 + (more ? 90 : 0), price = 120_000 + ((at * 7_919) % 300_000) + index * 300 + (more ? 30_000 : 0)
  return { date, rent, price, value: Math.round((12_000 * rent) / price) / 10 }
}).filter(({ date }) => at !== 6 || date !== '2024-03-01')
/** A year of rent, by place and as the line of one. */
function rentAnswer(end, instrument, key, place) {
  const codes = CODES.GB.municipality, unit = { kind: 'percent', currency: null }, list = { level: 'municipality', classification: 'Local authorities 2026' }
  const head = { instrument, unit, basis: null, every: 'month', missing: null, sources: [{ provider: 'qa', attribution: 'Source: Qa Office of Rents.', figures: [key], ours: [key] }] }
  const headOfPlace = (at) => ({ id: codes[at], name: `Qa Town ${String(at + 1).padStart(3, '0')}`, parent: null })
  if (end === 'places') {
    const places = codes.map((_, at) => {
      const points = rentsOf(key, at), last = points.at(-1), before = (years) => points.find(({ date }) => date === `${Number(last.date.slice(0, 4)) - years}${last.date.slice(4)}`)?.value ?? null
      if (!last) return { ...headOfPlace(at), value: null, marks: [], missing: 'no_source' }
      return { ...headOfPlace(at), value: last.value, marks: [], yearOfRent: { date: last.date, rent: last.rent, price: last.price, late: at === 2, yearBefore: before(1), fiveYearsBefore: at === 7 ? null : before(5) } }
    })
    return { ...head, ...list, figure: key, figures: RENTS.map((one) => ({ key: one, level: list.level, unit })), knownFrom: '2026-12-27', knownOn: null, date: '2026-10-01', places, rentAndPrice: { rent: { kind: 'money', currency: 'GBP', per: 'month' }, price: { kind: 'money-compact', currency: 'GBP' } }, whole: null, emptyYears: [] }
  }
  const at = codes.indexOf(place), points = at < 0 ? [] : rentsOf(key, at).map(({ date, value }) => ({ date, value }))
  const own = { ...headOfPlace(at), ...list, inForceSince: null, endedOn: null, replacedBy: [], replaces: [], marks: [], emptyYears: [] }, more = { change: null, ranges: [], measures: [], pending: [], line: key, lines: [], place: own }
  if (!points.length) return { ...head, ...more, value: null, missing: 'no_source', unit: null, every: null, series: [], sources: [] }
  return { ...head, ...more, value: { ...points.at(-1), unit, says: key }, series: [{ key: place, name: own.name, points, holes: at === 6 ? [{ from: '2024-02-01', to: '2024-04-01' }] : [] }] }
}

/** What is asked for vacant homes, by region and quarter: every year counted again in 1989, 1993 and 2002, and the last quarter of 2025 of two months. */
const ASKED = { asking_price: { unit: { kind: 'money-compact', currency: 'USD' }, size: 60_000, grows: 1_900 }, asking_rent: { unit: { kind: 'money', currency: 'USD', per: 'month' }, size: 340, grows: 8 } }, CENSUS = { level: 'census_region', classification: 'Census regions 2023' }, RECOUNTS = ['1989-01-01', '1993-01-01', '2002-01-01']
const QUARTERS = Array.from({ length: 155 }, (_, at) => `${1988 + Math.floor(at / 4)}-${String((at % 4) * 3 + 1).padStart(2, '0')}-01`)
const askedOf = (key, at) => QUARTERS.map((date, quarter) => ({ date, value: Math.round((ASKED[key].size + ASKED[key].grows * quarter) * (1.4 - at * 0.15 + Math.sin(quarter + at) / 30)) })).filter(({ date }) => at !== 0 || (date !== '2026-07-01' && date !== '2020-04-01'))
function askedAnswer(end, instrument, key, place) {
  const codes = CODES.US.census_region, { unit } = ASKED[key], head = { instrument, unit, basis: 'asked_for_vacant_homes', every: 'quarter', missing: null, sources: [{ provider: 'qa', attribution: 'Source: Qa Census of Homes.', figures: [key, 'country'] }] }, at = codes.indexOf(place)
  const whole = askedOf(key, 1.5), headOfPlace = (index) => ({ id: codes[index], name: nameOf(codes[index]), parent: null })
  if (end === 'places') {
    const places = codes.map((_, index) => { const last = askedOf(key, index).at(-1); return { ...headOfPlace(index), ...(last.date === QUARTERS.at(-1) ? { value: last.value, marks: [] } : { value: null, marks: [], missing: 'not_this_year', lastYear: last.date }) } })
    return { ...head, ...CENSUS, figure: key, figures: Object.entries(ASKED).map(([one, { unit: of }]) => ({ key: one, level: CENSUS.level, unit: of })), knownFrom: '2026-12-27', knownOn: null, date: QUARTERS.at(-1), places, whole: { value: whole.at(-1).value, marks: [] }, emptyYears: [] }
  }
  const points = askedOf(key, at), empty = at === 0 ? [{ date: '2020-04-01', reason: null }] : []
  const own = { ...headOfPlace(at), ...CENSUS, inForceSince: null, endedOn: null, replacedBy: [], replaces: [], marks: [{ date: '2025-10-01', marks: ['other_definition'] }], emptyYears: empty }
  return { ...head, value: { ...points.at(-1), unit, says: key }, change: null, ranges: [], measures: [], pending: [], line: key, lines: [], place: own, series: [{ key: place, name: own.name, points, holes: at === 0 ? [{ from: '2020-01-01', to: '2020-07-01' }] : [], breaks: RECOUNTS }, { key: 'country', name: null, points: whole.filter(({ date }) => date <= points.at(-1).date), holes: [], breaks: RECOUNTS }] }
}

/** What the backend answers on the regions of a country, or null for a question that is not about them. */
export function instrumentRegionsFixture(slug, name, end, query) {
  const place = query.get('place')
  if (end !== 'places' && !(end === 'study' && place)) return null
  if (slug === 'qa-homes-old') return { status: end === 'places' ? 404 : 422, body: { detail: 'Not Found' } }
  if (slug === 'qa-homes-down') return { status: 500, body: { detail: 'fixture failure' } }
  const instrument = { id: `country:${slug}`, kind: 'country', name }
  if (!COUNTRIES[slug]) return { status: 200, delayMs: slug === 'qa-homes-late' ? 3_000 : 0, body: { instrument, figure: 'net_arrivals', figures: [], knownFrom: null, knownOn: null, missing: 'no_places', level: null, classification: null, unit: null, basis: null, every: null, date: null, places: [], whole: null, emptyYears: [], sources: [] } }
  if (query.has('known_on') && query.get('known_on') < '2026-12-27') return { status: 404, body: { detail: { code: 'not_known', knownFrom: '2026-12-27' } } }
  const [country, keys] = COUNTRIES[slug], key = query.get(end === 'places' ? 'figure' : 'line') ?? keys[0]
  if (!keys.includes(key)) return { status: 422, body: { detail: 'No such figure.' } }
  if (Object.hasOwn(ASKED, key)) return { status: 200, delayMs: slug === 'united-states' ? 3_000 : 0, body: askedAnswer(end, instrument, key, place) }
  if (RENTS.includes(key)) return { status: 200, delayMs: slug === 'united-kingdom' ? 3_000 : 0, body: rentAnswer(end, instrument, key, place) }
  const { level, unit, basis = null } = MEASURES[key], codes = CODES[country][level], delayMs = ['portugal', 'germany'].includes(slug) ? 3_000 : 0, head = { instrument, unit: unitOf(unit), basis, every: 'year', missing: null, sources: sourceOf(key) }
  if (end === 'places') {
    const lines = codes.map((id, at) => pointsOf(id, key, at)), years = [...new Set(lines.flatMap((points) => points.map(({ date }) => date)))].sort()
    // The newest year that two in three of them have.
    const date = years.findLast((year) => lines.filter((points) => points.some((point) => point.date === year)).length * 3 >= codes.length * 2) ?? null
    const places = codes.map((id, at) => {
      const last = lines[at].at(-1), own = lines[at].find((point) => point.date === date)
      return { id, name: nameOf(id), parent: parentOf(id, level), value: own?.value ?? null, marks: own && at === 1 ? ['provisional'] : [], ...(own ? {} : last ? { missing: 'not_this_year', lastYear: last.date } : { missing: 'no_source' }) }
    })
    return { status: 200, delayMs, body: { ...head, ...(date ? {} : { missing: 'few_places', sources: [] }), figure: key, figures: keys.map((one) => ({ key: one, level: MEASURES[one].level, unit: unitOf(MEASURES[one].unit) })), knownFrom: '2026-12-27', knownOn: null, level, classification: 'NUTS 2024', date, places, whole: date ? { value: wholeOf(key).find((point) => point.date === date).value, marks: [] } : null, emptyYears: emptyOf(key) } }
  }
  const at = codes.indexOf(place), points = at < 0 ? [] : pointsOf(place, key, at)
  if (slug === 'qa-homes-few' && at === 1) return { status: 500, body: { detail: 'fixture failure' } }
  const own = { id: place, name: nameOf(place), level: place.length === 5 ? 'nuts3' : 'nuts2', classification: 'NUTS 2024', parent: parentOf(place, level), inForceSince: place === ANEW ? day(2024) : null, endedOn: null, replacedBy: [], replaces: place === ANEW ? [{ id: 'PT170', name: 'Qa Region 170', level: 'nuts3' }] : [], marks: points.length && at === 1 ? [{ date: day(2023), marks: ['estimate'] }, { date: day(2024), marks: ['provisional'] }] : [], emptyYears: emptyOf(key) }
  if (!points.length) return { status: 200, delayMs, body: { ...head, value: null, missing: 'no_source', change: null, unit: null, every: null, series: [], ranges: [], measures: [], pending: [], line: key, lines: [], place: own, sources: [] } }
  return { status: 200, delayMs, body: { ...head, value: { ...points.at(-1), unit: unitOf(unit), says: key }, change: null, series: [{ key: place, name: own.name, points, holes: holesOf(points) }, { key: 'country', name: null, points: wholeOf(key).filter(({ date }) => date >= points[0].date && date <= points.at(-1).date), holes: [], ...(SHORT.has(key) && points[0].date < BREAK && points.at(-1).date >= BREAK ? { breaks: [BREAK] } : {}) }], ranges: [], measures: [], pending: [], line: key, lines: [], place: own } }
}
