import { instrumentCommoditiesFixture } from './instrument-commodities.mjs'

/**
 * Invented supply of invented crops, as the backend sends it (`/v1/instruments/<id>/supply`): no figure here is a real one,
 * though the countries are, because their names, their places on a map and their pages are what the blocks draw.
 * Every sum, share and rest is worked out here as the backend does.
 *
 * - `commodity:qa-maize`   25 years, 24 countries; China holds more than half of the stocks
 * - `commodity:qa-berries` in bags of 60 kg; the European Union holds the most, and makes none
 * - `commodity:qa-fibre`   in bales of 480 lb; its newest year is past, so nothing is an estimate; the US holds the most, and no country has more than a tenth
 * - `commodity:qa-tubers`  a small crop in calendar years; nobody holds a third of the stocks, an area without a place on the map, and fewer countries than a list has rows
 * - `commodity:qa-husks`   the world alone, and a year without stocks
 * - `commodity:qa-crude`   nothing of the world: what the US keeps, makes and uses by week, with one week missing
 * - `commodity:qa-methane` the same with months beside the weeks
 * - `commodity:qa-chaff`   a source that adds up to more than the world: its output and its net exports have no share and no rest
 * - `commodity:qa-canes`   stocks under zero: of the world in one year, and of Brazil in the newest, which then have no share and no part of use
 * - `commodity:qa-nuggets` a metal: only what is mined, by country, in a world that its source rounds; one country is withheld and one is no estimate. Reserves in a unit of their own, and two countries without a figure
 * - `commodity:qa-flakes`  a metal whose rest is lost in the rounding, and whose reserves are of a group of metals, of a world known only as a lower limit
 * - `commodity:qa-ingots`  a metal made in smelters, with small and large amounts and no reserves. Its source has a figure of its own of the other countries
 * - `commodity:qa-weeds` no such lines, `qa-seeds` not read yet, `qa-roots` a backend that does not know the question, `qa-stalks` one that fails, `qa-stems` an answer of another shape
 * - `-late` after a name    the same answer, held back until a test lets it go (`/__qa/held` of the stub) or 7 seconds have passed;
 *   `-later` with its currencies later still, as many as fill the room kept for them
 */
/** The site gives an answer 9 seconds. */
const LATE_MS = 7_000, STILL_MS = 1_500
const round = (value, digits = 3) => Number(value.toFixed(digits)) || 0
const share = (value, of) => (value === null || !of ? null : round((value / of) * 100, 1))
const middle = (values) => { const sorted = [...values].sort((a, b) => a - b), at = sorted.length / 2; return sorted.length % 2 ? sorted[Math.floor(at)] : (sorted[at - 1] + sorted[at]) / 2 }
const PAGES = { AR: ['argentina', 'Argentina'], BR: ['brazil', 'Brazil'], CN: ['china', 'China'], IN: ['india', 'India'], JP: ['japan', 'Japan'], MX: ['mexico', 'Mexico'], VN: ['vietnam', 'Vietnam'] }
const country = (area) => (PAGES[area] ? { id: `country:${PAGES[area][0]}`, kind: 'country', name: PAGES[area][1], hasPage: area !== 'VN' } : null)
/** Output, use, exports, imports and closing stocks of the newest year. */
const MAIZE = {
  US: [410, 322, 82, 1, 41], CN: [296, 318, 0, 22, 158], BR: [138, 95, 44, 2, 9], EU: [57, 76, 4, 23, 7], AR: [52, 14, 38, 0, 3], IN: [41, 40, 1, 0, 4], UA: [29, 5, 24, 0, 2], MX: [24, 47, 0, 23, 3], ZA: [16, 13, 2, 0, 2], CA: [15, 16, 2, 3, 2],
  RU: [14, 11, 3, 0, 1], TR: [8, 11, 0, 3, 1], EG: [7, 18, 0, 11, 1], VN: [4, 17, 0, 13, 1], PY: [5, 2, 3, 0, 0], IR: [1, 9, 0, 8, 1], CO: [1, 8, 0, 7, 0], KR: [0, 11, 0, 11, 2], JP: [0, 15, 0, 15, 1], TW: [0, 5, 0, 5, 0], SA: [0, 4, 0, 4, 1], DZ: [0, 5, 0, 5, 1], MY: [0, 4, 0, 4, 0], PE: [2, 6, 0, 4, 0],
}
const BERRIES = { BR: [66, 22, 41, 0, 3], VN: [30, 4, 26, 0, 1], CO: [13, 2, 11, 1, 1], ID: [11, 5, 7, 1, 2], ET: [11, 4, 7, 0, 1], UG: [7, 0.4, 6, 0, 0.5], IN: [6, 1.4, 5, 0, 0.3], HN: [5.5, 0.4, 5, 0, 0.2], EU: [0, 40, 1, 45, 9], US: [0.1, 25, 0, 25, 6] }
const FIBRE = { IN: [11, 25, 1, 3, 9], CN: [10.9, 38, 0, 9, 8], BR: [10.6, 3, 12, 0, 4], US: [10.4, 2, 12, 0, 27], PK: [6, 11, 0, 5, 2], AU: [5, 0, 5.2, 0, 3], TR: [4, 7, 1, 4, 2], UZ: [3, 3, 0, 0, 1], BD: [0.2, 8, 0, 8, 2], VN: [0, 7, 0, 7, 1] }
const TUBERS = { NG: [6.2, 6.1, 0.004, 0, 0.3], GH: [2.1, 2.2, 0, 0.1, 0.2], XK: [1.4, 1.2, 0.2, 0, 0.1] }

function supply({ name, areas, rest, unit, calendar = false, seed = 1, stocks = true, under = null, states = { estimate: 1, projection: 1 }, listed = Object.keys(areas ?? {}).length, above = [], years: long = 25 }) {
  const id = `commodity:${name.toLowerCase().replace(' ', '-')}`, last = calendar ? 2025 : 2026, MEASURES = ['output', 'use', 'exports', 'imports', 'closingStocks', 'netExports']
  const total = Object.fromEntries(MEASURES.slice(0, 5).map((measure, at) => [measure, round(Object.values(areas).reduce((sum, row) => sum + row[at], 0) + rest[at])]))
  const wave = (back, by) => 1 - back * 0.019 + 0.035 * Math.sin(back * 1.9 + seed * by)
  const holder = Object.entries(areas).sort((a, b) => b[1][4] - a[1][4])[0], held = holder[1][4] / total.closingStocks
  const state = (back) => (back < states.projection ? 'projection' : back < states.projection + states.estimate ? 'estimate' : 'past')
  const label = (back) => (calendar ? `${last - back}` : `${last - back}/${`${last - back + 1}`.slice(2)}`), at = (back) => ({ period: `${last - back}-01-01`, label: label(back), state: state(back) })
  const closing = (back) => (back === under ? round(total.closingStocks * -0.1) : round(back === 0 ? total.closingStocks : total.closingStocks * (1.16 + 0.16 * Math.sin(back * 0.7 + seed)) * wave(back, 3)))
  const world = Array.from({ length: long }, (_, place) => {
    const back = long - 1 - place, none = !stocks && back === 1, output = round(back ? total.output * wave(back, 1) : total.output), use = round(back ? total.use * wave(back, 2) : total.use)
    const end = none ? null : closing(back), start = !stocks && back === 0 ? null : closing(back + 1)
    return { ...at(back), output, use, exports: round(back ? total.exports * wave(back, 4) : total.exports), imports: round(back ? total.imports * wave(back, 4) : total.imports), openingStocks: start, closingStocks: end, loss: null, stocksChange: end === null || start === null ? null : round(end - start), stocksOfUse: end === null || end < 0 ? null : share(end, use) }
  })
  const usualOf = (list) => ({ stocksOfUse: round(middle(list.slice(-11, -1).flatMap(({ stocksOfUse }) => (stocksOfUse === null ? [] : [stocksOfUse]))), 1), years: list.slice(-11, -1).filter(({ stocksOfUse }) => stocksOfUse !== null).length })
  const others = world.map((year, place) => { const back = long - 1 - place, output = round(year.output - holder[1][0] * wave(back, 1)), use = round(year.use - holder[1][1] * wave(back, 2)), closingStocks = year.closingStocks === null ? null : round(year.closingStocks * (1 - held * (1 - back * 0.012))); return { ...at(back), output, use, closingStocks, stocksOfUse: closingStocks === null || closingStocks < 0 ? null : share(closingStocks, use) } })
  const figures = (row) => ({ ...Object.fromEntries(MEASURES.slice(0, 5).map((measure, place) => [measure, round(row[place])])), netExports: round(row[2] - row[3]) })
  const whole = { ...total, netExports: round(total.exports - total.imports) }, of = (measure, value) => (above.includes(measure) ? null : share(value, measure === 'netExports' ? total.exports : whole[measure]))
  const parts = (row) => Object.fromEntries(Object.entries(figures(row)).map(([measure, value]) => [measure, { value, share: measure === 'closingStocks' && value < 0 ? null : of(measure, value) }]))
  const members = Object.entries(areas).slice(0, listed).map(([area, row]) => ({ ...parts(row), area, country: country(area) })), size = (measure) => (member) => (measure === 'netExports' ? Math.abs(member[measure].value) : member[measure].value)
  const orders = MEASURES.map((measure) => {
    // Stocks under zero come last, by their size.
    const ordered = members.filter((member) => member[measure].value).sort((a, b) => size(measure)(b) - size(measure)(a))
    let left = whole[measure]
    return { measure, areas: ordered.map(({ area }) => area), rest: ordered.map((member) => { left = round(left - member[measure].value); return above.includes(measure) ? { value: null, share: null } : { value: left, share: of(measure, left) } }) }
  })
  const attribution = 'Source: Qa Farm Office, Crops of the World, CC BY 4.0.'
  return {
    instrument: { id, kind: 'commodity', name }, knownFrom: '2026-12-27', knownOn: null, missing: null, unit, yearIs: calendar ? 'calendar' : 'marketing', changedOn: '2026-12-27',
    world, usual: usualOf(world), largestHolder: { area: holder[0], country: country(holder[0]), closingStocks: holder[1][4], share: round(held * 100, 1) },
    withoutLargest: held >= 0.33 ? { years: others, usual: usualOf(others) } : null,
    countries: { ...at(0), members, rest: parts(rest), world: whole, orders, above: [...above] },
    sources: [
      { provider: 'qa_farm', attribution, figures: ['countries', 'net_exports', 'share', 'rest', 'without_largest'], ours: ['net_exports', 'share', 'rest', 'without_largest'] },
      { provider: 'qa_farm', attribution: `${attribution} World total: our calculation.`, figures: ['world', 'stocks_change', 'stocks_of_use'], ours: ['world', 'stocks_change', 'stocks_of_use'] },
    ],
    links: [{ kind: 'source', url: 'https://example.test/crops' }, { kind: 'licence', url: 'https://example.test/licence' }],
  }
}
const TONNES = { name: 'million tonnes', one: null, kilograms: null, asPublished: 'thousand tonnes' }, BAGS = { name: 'million bags', one: 'bag of 60 kg', kilograms: 60, asPublished: 'thousand bags of 60 kg' }, BALES = { name: 'million bales', one: 'bale of 480 lb', kilograms: 217.7243, asPublished: 'thousand bales of 480 lb' }

/** What is mined or smelted of a metal, as the backend sends it: two years of the world, its countries, and reserves. A country is an amount, or why there is none; `states` are those that are not the one of the year. */
function metal({ name, unit, what, content, world, step, areas, states = {}, others = null, reserves = null }) {
  const id = `commodity:${name.toLowerCase().replace(' ', '-')}`, MEASURES = ['output', 'use', 'exports', 'imports', 'closingStocks', 'netExports'], titled = (of, inside, measure) => `${of}${inside ? ` (${inside})` : ''}: ${measure}`
  const empty = { value: null, share: null }, only = (output, other) => Object.fromEntries(MEASURES.map((measure) => [measure, measure === 'output' ? output : other]))
  const figure = (value, of) => (typeof value === 'string' ? { ...empty, why: value } : { value, share: share(value, of) })
  /** The rest after each, lost where it is no larger than half a step of the rounding. */
  const restsOf = (values, of, by) => { let left = of; return values.map((value) => { if (of === null) return { ...empty, why: 'not_available' }; left = round(left - value); return left <= by / 2 ? { ...empty, why: 'within_rounding' } : { value: left, share: share(left, of), within: by / 2 } }) }
  const sorted = (rows) => Object.entries(rows).sort((a, b) => (typeof a[1] === 'string') - (typeof b[1] === 'string') || b[1] - a[1]), known = (rows) => sorted(rows).filter(([, value]) => typeof value === 'number' && value > 0)
  const year = (label, state, output) => ({ period: `${label}-01-01`, label, state, ...only(output, null), openingStocks: null, loss: null, stocksChange: null, stocksOfUse: null }), rests = restsOf(known(areas).map(([, value]) => value), world[1], step)
  // The source has a figure of its own of those that it does not name: after all the others it is the rest, and before it is a part of a sum.
  if (others !== null) { let more = others; for (let at = rests.length - 1; at >= 0; at--) { rests[at] = { value: round(more), share: share(more, world[1]), ...(at === rests.length - 1 ? { published: true, state: 'past' } : {}) }; more += known(areas)[at][1] } }
  const kept = (own) => {
    const rows = known(own.areas), after = restsOf(rows.map(([, value]) => value), own.world, own.step)
    return {
      period: '2025-01-01', label: '2025', state: 'past', of: own.group ? 'group' : 'instrument', measured: { title: titled(own.group ?? name, own.content, 'reserves'), concept: 'commodity_reserves' }, unit: own.unit,
      world: own.world === null ? { value: null, why: 'only_a_lower_limit' } : { value: own.world, roundedTo: own.step },
      members: sorted(own.areas).map(([area, value]) => ({ ...figure(value, own.world), ...(own.states?.[area] ? { state: own.states[area] } : {}), area, country: country(area) })), rest: after.at(-1), restAfter: after, above: false,
    }
  }
  const attribution = 'Source: Qa Mine Office, Metals of the World.'
  return {
    instrument: { id, kind: 'commodity', name }, knownFrom: '2026-12-27', knownOn: null, missing: null, unit, measured: { output: { title: titled(name, content, `${what} of a year`), concept: what.startsWith('mine') ? 'commodity_mine_output' : 'commodity_smelter_output' } },
    yearIs: 'calendar', changedOn: '2026-12-27', world: [year('2024', 'past', world[0]), year('2025', 'estimate', world[1])], usual: null, largestHolder: null, withoutLargest: null,
    countries: {
      period: '2025-01-01', label: '2025', state: 'estimate', members: sorted(areas).map(([area, value]) => ({ ...only({ ...figure(value, world[1]), ...(states[area] ? { state: states[area] } : {}) }, empty), area, country: country(area) })),
      rest: only(rests.at(-1), empty), world: only(world[1], null), worldRoundedTo: { output: step }, orders: [{ measure: 'output', areas: known(areas).map(([area]) => area), rest: rests }], above: [],
    },
    reserves: reserves && kept(reserves),
    sources: [{ provider: 'qa_mines', attribution: `${attribution} World total rounded by the source.`, figures: ['world', 'stocks_change', 'stocks_of_use', 'reserves', 'share', 'rest'], ours: ['share', 'rest'] }, { provider: 'qa_mines', attribution, figures: ['countries', 'net_exports', 'share', 'rest', 'reserves'], ours: ['net_exports', 'share', 'rest'] }],
    links: [{ kind: 'source', url: 'https://example.test/metals' }, { kind: 'licence', url: 'https://example.test/metals-licence' }],
  }
}
const WEIGHT = { name: 'tonnes', one: null, kilograms: null, asPublished: 'tonnes' }, KILOGRAMS = { name: 'kilograms', one: null, kilograms: null, asPublished: 'kilograms' }
const none = (name, missing) => ({ instrument: { id: `commodity:${name.toLowerCase().replace(' ', '-')}`, kind: 'commodity', name }, knownFrom: null, knownOn: null, missing, unit: null, yearIs: null, changedOn: null, world: [], usual: null, largestHolder: null, withoutLargest: null, countries: null, sources: [], links: [] })
/* ---------- The newest weeks and months of one country ---------- */

const DAY_MS = 86_400_000, LAST_WEEK = '2026-12-25', dayAfter = (date, days) => new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10), before = (date, years) => `${Number(date.slice(0, 4)) - years}${date.slice(4)}`
const exact = (value) => Math.round(value * 1e6) / 1e6 + 0
/** A level of each Friday with a season of its own, but the weeks that are `gone`. */
const fridays = ({ first, level, swing, peak, gone = [] }) => {
  const points = []
  for (let date = LAST_WEEK, back = 0; date >= first; date = dayAfter(date, -7), back += 1) {
    const season = Math.cos(((Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / DAY_MS - peak) / 365 * 2 * Math.PI)
    if (!gone.includes(date)) points.unshift({ date, value: exact(Math.max(0, level * (1 + 0.1 * Math.sin(back / 130) + 0.012 * Math.sin(back * 1.7)) + swing * season)) })
  }
  return points
}
const near = (values, date) => [0, 1, -1, 2, -2, 3, -3].map((away) => dayAfter(date, away)).find((day) => values.has(day))
const rangesIn = (points, unit) => {
  const last = points.at(-1), values = new Map(points.map(({ date, value }) => [date, value])), since = (value) => Math.round((unit === 'percent' ? last.value - value : (last.value / value - 1) * 100) * 10) / 10
  return [...[1, 5, 10].filter((years) => before(last.date, years) > points[0].date).map((years) => { const there = near(values, before(last.date, years)); return { key: `${years}Y`, from: there ?? points.find(({ date }) => date >= before(last.date, years)).date, change: there && values.get(there) > 0 ? since(values.get(there)) : null } }),
    { key: 'All', from: points[0].date, change: points[0].value > 0 ? since(points[0].value) : null }]
}
const lineIn = (key, title, unit, points, every = 'week') => {
  const holes = points.slice(1).flatMap(({ date }, at) => (Date.parse(date) - Date.parse(points[at].date) > (every === 'week' ? 7 : 31) * DAY_MS ? [{ from: points[at].date, to: date }] : []))
  return { key, title, unit, every, points, ranges: rangesIn(points, unit), ...(holes.length ? { holes } : {}) }
}
const storedIn = (key, title, unit, points) => {
  const values = new Map(points.map(({ date, value }) => [date, value])), change = (date) => (values.has(date) && values.has(dayAfter(date, -7)) ? exact(values.get(date) - values.get(dayAfter(date, -7))) : null)
  const same = (date) => [1, 2, 3, 4, 5].flatMap((years) => near(values, before(date, years)) ?? [])
  return {
    ...lineIn(key, title, unit, points),
    usual: points.flatMap(({ date }) => { const found = same(date).map((week) => values.get(week)); return found.length < 3 ? [] : [{ date, low: Math.min(...found), high: Math.max(...found), years: found.length }] }),
    weeks: Array.from({ length: 26 }, (_, at) => dayAfter(LAST_WEEK, (at - 25) * 7)).map((date) => { const moved = same(date).map(change).filter((one) => one !== null); return { date, change: change(date), usual: moved.length < 3 ? null : { change: exact(moved.reduce((sum, one) => sum + one, 0) / moved.length), years: moved.length } } }),
  }
}
const monthsOf = ({ level, swing, peak }) => Array.from({ length: 300 }, (_, at) => ({ date: new Date(Date.UTC(2001, 9 + at, 1)).toISOString().slice(0, 10), value: exact(level * (0.7 + at / 1000) + swing * Math.cos((((at + 9) % 12) - peak) / 12 * 2 * Math.PI)) }))
/** Nothing of the world, and the weeks of the US. */
const national = (name, stocks, flows) => ({
  ...none(name, 'no_supply'), knownFrom: '2026-12-28',
  national: {
    area: 'US', country: { id: 'country:united-states', kind: 'country', name: 'United States', hasPage: false }, changedOn: '2026-12-28', stocks, flows,
    sources: [{ provider: 'qa_energy', attribution: 'Source: Qa Energy Office.', figures: ['national_stocks', 'national_flows', 'usual_stocks', 'week_change'], ours: ['usual_stocks', 'week_change'] }],
    links: [{ kind: 'source', url: 'https://example.test/energy' }],
  },
})
const BARRELS = 'million barrels', A_DAY = 'million barrels a day', CUBIC = 'billion cubic feet'
const ANSWERS = {
  'qa-crude': () => national('Qa crude', [
    storedIn('stocks', 'Qa crude in stock in the United States without the strategic reserve, end of the week', BARRELS, fridays({ first: '1990-01-05', level: 420, swing: 17, peak: 120, gone: ['2026-11-13'] })),
    storedIn('strategicReserve', 'Qa crude in the strategic reserve of the United States, end of the week', BARRELS, fridays({ first: '1990-01-05', level: 560, swing: 0, peak: 0 })),
  ], [['production', 11.2, 0.2], ['refineryUse', 86, 4, 'Part of the capacity of refineries in use in the United States, week'], ['imports', 6.4, 0.3], ['exports', 3.9, 0.2], ['supplied', 19.8, 0.5]].map(([key, level, swing, title], at) => lineIn(key, title ?? `Qa crude, ${key}, United States`, key === 'refineryUse' ? 'percent' : A_DAY, fridays({ first: '1995-01-06', level, swing, peak: 180 + at * 20 })))),
  'qa-methane': () => national('Qa methane', [storedIn('stocks', 'Qa methane in underground storage in the United States, end of the week', CUBIC, fridays({ first: '2010-01-01', level: 2600, swing: 950, peak: 300 }))],
    [['production', 3000, 40, 6], ['use', 2500, 500, 0]].map(([key, level, swing, peak]) => lineIn(key, `US natural gas, ${key}`, CUBIC, monthsOf({ level, swing, peak }), 'month'))),
  'qa-maize': () => supply({ name: 'Qa maize', areas: MAIZE, rest: [150, 236, 3, 43, 24], unit: TONNES }),
  'qa-berries': () => supply({ name: 'Qa berries', areas: BERRIES, rest: [24, 68, 32, 65, 1], unit: BAGS, seed: 2 }),
  'qa-fibre': () => supply({ name: 'Qa fibre', areas: FIBRE, rest: [57, 13, 14, 9, 14], unit: BALES, seed: 3, states: { estimate: 0, projection: 0 } }),
  'qa-tubers': () => supply({ name: 'Qa tubers', areas: TUBERS, rest: [0.6, 0.7, 0.01, 0.1, 0.6], unit: TONNES, calendar: true, seed: 4, years: 12 }),
  'qa-husks': () => ({ ...supply({ name: 'Qa husks', areas: MAIZE, rest: [150, 236, 3, 43, 24], unit: TONNES, stocks: false, seed: 5 }), countries: null, largestHolder: null, withoutLargest: null }),
  'qa-chaff': () => supply({ name: 'Qa chaff', areas: MAIZE, rest: [-20, 236, 3, 43, 24], unit: TONNES, seed: 6, above: ['output', 'netExports'] }),
  'qa-canes': () => supply({ name: 'Qa canes', areas: { ...BERRIES, BR: [66, 22, 41, 0, -1.4] }, rest: [24, 68, 32, 65, 5.4], unit: TONNES, seed: 7, under: 4 }),
  'qa-nuggets': () => metal({
    name: 'Qa nuggets', unit: WEIGHT, what: 'mine production', content: 'nugget content', world: [4100, 4200], step: 100, areas: { AU: 900, CN: 700, CA: 520, MX: 410, PE: 300, GH: 210, KZ: 150, BR: 90, PL: 40, US: 'withheld' }, states: { CA: 'past' },
    reserves: { unit: WEIGHT, content: 'nugget content', world: 71000, step: 1000, areas: { AU: 21000, PE: 12000, CN: 9000, CA: 6000, MX: 5000, GH: 3000, BR: 2000, PL: 1000, US: 'withheld', KZ: 'not_available' } },
  }),
  'qa-flakes': () => metal({
    name: 'Qa flakes', unit: KILOGRAMS, what: 'mine production', content: 'flake content', world: [217000, 190000], step: 10000, areas: { RU: 85000, ZA: 71000, CA: 17000, ZW: 14000, US: 1000 },
    reserves: { unit: KILOGRAMS, group: 'Qa-group metals together', content: 'metal content', world: null, areas: { ZA: 63000000, RU: 12000000, ZW: 1300000, CA: 310000, US: 'only_a_lower_limit' }, states: { RU: 'estimate' } },
  }),
  'qa-ingots': () => metal({ name: 'Qa ingots', unit: TONNES, what: 'smelter production', world: [71.5, 73], step: 1, areas: { CN: 44, IN: 4.2, RU: 3.95, CA: 3.3, AE: 2.7, BH: 1.6 }, others: 13.4 }),
  'qa-weeds': () => none('Qa weeds', 'no_supply'),
  'qa-seeds': () => none('Qa seeds', 'not_collected'),
  'qa-stems': () => ({ ...supply({ name: 'Qa stems', areas: MAIZE, rest: [150, 236, 3, 43, 24], unit: TONNES }), world: 'none' }),
}
const NAMES = { ...Object.fromEntries(Object.keys(ANSWERS).map((slug) => [slug, `Qa ${slug.slice(3)}`])), 'qa-roots': 'Qa roots', 'qa-stalks': 'Qa stalks' }
const SLUGS = Object.keys(NAMES).flatMap((slug) => [slug, `${slug}-late`, `${slug}-later`])
const nameOf = (slug) => NAMES[slug.replace(/-later?$/, '')]
const own = (slug, body) => ({ ...body, instrument: { ...body.instrument, id: `commodity:${slug}`, name: nameOf(slug) } })

/** What the backend answers on one of them, or null for an address that is not here. Their prices are those of the coal, by month alone, and of the oil for the maize. */
export function instrumentCommoditySupplyFixture(path, query = new URLSearchParams()) {
  const [, id = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(\w+)$/) ?? [], slug = decodeURIComponent(id).replace(/^commodity:/, '')
  if (!SLUGS.includes(slug) || !decodeURIComponent(id).startsWith('commodity:')) return null
  const base = slug.replace(/-later?$/, ''), late = slug !== base, all = slug.endsWith('-later')
  if (end !== 'supply') {
    if (end === 'study' && query.get('line')?.startsWith('positions')) return null
    const slow = all && end === 'exposure', came = instrumentCommoditiesFixture(`/v1/instruments/commodity:${slow ? 'qa-many' : base === 'qa-maize' ? 'qa-oil' : 'qa-coal'}/${end}`, query)
    return came && { ...came, body: own(slug, came.body), ...(slow ? { held: { ms: LATE_MS, then: STILL_MS } } : {}) }
  }
  const delay = late ? { held: { ms: LATE_MS, then: 0 } } : {}
  if (base === 'qa-roots') return { status: 404, body: { detail: 'Not Found' }, ...delay }
  if (base === 'qa-stalks') return { status: 500, body: { detail: 'fixture failure' }, ...delay }
  return { status: 200, body: own(slug, ANSWERS[base]()), ...delay }
}

/** Their rows in the search list. */
export const instrumentCommoditySupplyRows = () => SLUGS.map((slug) => ({ id: `commodity:${slug}`, kind: 'commodity', slug, name: nameOf(slug), aliases: [] }))
