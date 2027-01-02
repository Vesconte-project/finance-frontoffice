import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ModelLabError } from '../contract'
import { QuestionError, type Send } from '../question/api'

/**
 * A made-up world of models that forecast before the fact, for the design review and the browser tests. Every number is
 * invented. `life=` in the preview cookie picks what the backend answers: `full`, `day-one` (nothing has come yet, and
 * `/forecasts` sends only the fields that it has today), `empty`, `hidden`, `old` (a backend without these addresses,
 * and what is answered when the cookie says nothing), `error` and `no-access`.
 */
const STATES = ['full', 'day-one', 'empty', 'hidden', 'old', 'error', 'no-access'] as const
type State = (typeof STATES)[number]
type Row = Readonly<Record<string, unknown>>
type Month = readonly [month: string, usual: number, said: number, came: number | null, on: string, known: string]

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const id = (name: string) => sha(name).replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, '$1-$2-4$3-8$4-$5')
const lastDay = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10)
const at = (day: string, clock = '14:05:00') => `${day}T${clock}Z`
const TO = '2026-12-30'

/** The ids that the tests open. */
export const LIFE = { prices: id('prices'), euro: id('euro'), recession: id('recession'), rents: id('rents'), houses: id('houses'), regions: id('regions') } as const
/** The examples of a question and of its run: the links of a model lead to them. */
const QUESTION = '20e9196c-1533-5d97-9d8b-3acd2044f724', TEST = 'd818efb4-64c0-5377-9b11-05ad0173f204'

const PRICES: readonly Month[] = [
  ['2026-03', 2.3, 2.4, 2.5, '2026-03-31', '2026-04-15'], ['2026-04', 2.5, 2.6, 2.8, '2026-04-30', '2026-05-14'], ['2026-05', 2.8, 2.7, 2.6, '2026-05-29', '2026-06-12'], ['2026-06', 2.6, 2.8, 2.5, '2026-06-30', '2026-07-14'],
  ['2026-07', 2.5, 2.6, 2.9, '2026-07-31', '2026-08-13'], ['2026-08', 2.9, 3, 3.2, '2026-08-31', '2026-09-15'], ['2026-09', 3.2, 3.1, 3.3, '2026-09-30', '2026-10-14'], ['2026-10', 3.3, 3.1, 3, '2026-10-30', '2026-11-13'],
  ['2026-11', 3, 2.9, 2.8, '2026-11-30', '2026-12-15'], ['2026-12', 2.8, 2.7, null, '2026-12-30', '2027-01-15'],
]
/** Each one a month after the one that it was said in. */
const EURO: readonly Month[] = [
  ['2026-04', 1.08, 1.11, 1.07, '2026-03-31', '2026-04-30'], ['2026-05', 1.07, 1.09, 1.1, '2026-04-30', '2026-05-29'], ['2026-06', 1.1, 1.13, 1.09, '2026-05-29', '2026-06-30'], ['2026-07', 1.09, 1.06, 1.1, '2026-06-30', '2026-07-31'],
  ['2026-08', 1.1, 1.08, 1.07, '2026-07-31', '2026-08-31'], ['2026-09', 1.07, 1.05, 1.04, '2026-08-31', '2026-09-30'], ['2026-10', 1.04, 1.06, 1.07, '2026-09-30', '2026-10-30'], ['2026-11', 1.07, 1.05, 1.07, '2026-10-30', '2026-11-30'],
  ['2026-12', 1.07, 1.09, 1.06, '2026-11-30', '2026-12-30'], ['2027-01', 1.06, 1.07, null, '2026-12-30', '2027-01-29'],
]
const RENTS: readonly Month[] = [['2026-04', 1.2, 1.5, 1.1, '2026-06-30', '2026-07-22'], ['2026-07', 1.1, 1.3, 1.6, '2026-09-30', '2026-10-22'], ['2026-10', 1.6, 1.4, null, '2026-12-30', '2027-01-22']]
const HOUSES: readonly Month[] = [['2026-04', 1.9, 2.2, 2.4, '2026-05-04', '2026-09-22'], ['2026-07', 2.4, 2.1, 2.0, '2026-07-02', '2026-12-22'], ['2026-08', 2.3, 1.9, 2.2, '2026-10-02', '2026-12-22'], ['2026-10', 2.2, 2, null, '2027-01-02', '2027-03-23']]
const REGIONS = ['Andalusia', 'Aragon', 'Asturias', 'Balearic Islands', 'Basque Country', 'Canary Islands', 'Cantabria', 'Castile and León', 'Castile-La Mancha', 'Catalonia', 'Ceuta', 'Extremadura', 'Galicia', 'La Rioja', 'Madrid', 'Melilla', 'Murcia', 'Navarre', 'Valencia']

const judged = (said: number, usual: number, came: number): 'nearer' | 'further' | 'same' => {
  const own = Math.round(Math.abs(said - came) * 1e6), other = Math.round(Math.abs(usual - came) * 1e6)
  return own < other ? 'nearer' : own > other ? 'further' : 'same'
}
const place = (n: number, thing: string, name: string, first: string, last: string, rowIs: string, said: number, usual: number, came: number | null, known: string, announced: boolean, more: Row = {}): Row => ({
  place: n, thing, moment: at(first, '00:00:00'), until: at(last, '22:00:00'), said, level: null, again: false, state: came === null ? 'waiting' : 'came', counts: came === null ? null : 'before', came, known: came === null ? null : at(known, '09:00:00'),
  no_change: came === null ? null : usual, usual: came === null ? null : usual, corrected: null, expected: came === null ? { by: known, kind: announced ? 'announced' : 'estimated' } : null,
  about: { first, last, row_is: rowIs }, against: came === null ? null : judged(said, usual, came), thing_name: name, ...more,
})
let sealed = 0
const statement = (model: string, name: string, kind: string, unit: string | null, code: string | null, on: string, places: readonly Row[], more: Row = {}): Row => {
  sealed += 1
  const own = id(`${model}:${on}:${sealed}`)
  return {
    statement: own, test_id: TEST, question_id: QUESTION, version: 1, origin: 'ours', copied: false, kind, unit, recipe: sha(model), data: sha(`set ${on}`), said_at: at(on), sealed_at: `${on}T14:05:0${sealed % 10}.485209+00:00`,
    seal: { sha256: sha(own), place: sealed, night: on < '2026-12-30' ? 1 : null }, how_many: places.length, held: places.length, hidden: null, places, name, unit_code: code, ...more,
  }
}
const quarter = (month: string) => lastDay(`${month.slice(0, 4)}-${String(Number(month.slice(5)) + 2).padStart(2, '0')}`)
const SAID: Readonly<Record<keyof typeof LIFE, readonly Row[]>> = {
  prices: PRICES.map(([month, usual, said, came, on, known]) => statement('prices', 'Prices in shops, Spain', 'number', 'percent', 'percent', on, [place(1, 'country:spain', 'Spain', `${month}-01`, lastDay(month), 'month', said, usual, came, known, true, { level: 118.4 })], { version: 3 })),
  euro: EURO.map(([, usual, said, came, on, known]) => statement('euro', 'The euro in dollars', 'number', 'USD', 'USD', on, [place(1, 'currency:eur', 'Euro', known, known, 'day', said, usual, came, known, true)])),
  recession: PRICES.map(([, , , , on], i) => statement('recession', 'US recession', 'yes_no', 'fraction', 'in_100', on, [place(1, 'country:us', 'US', on, `2027-${on.slice(5)}`, 'other', 0.09 + i * 0.01, 0.12, null, i < 1 ? '2027-03-31' : `2027-${on.slice(5)}`, false)], { version: 2 })),
  rents: RENTS.map(([month, usual, said, came, on, known]) => statement('rents', 'Rents, Madrid', 'number', 'percent', 'percent', on, [place(1, 'city:madrid', 'Madrid', `${month}-01`, quarter(month), 'quarter', said, usual, came, known, false, { level: 15.2 })])),
  houses: HOUSES.map(([month, usual, said, came, on, known], i) => statement('houses', 'House prices, Portugal', 'number', 'percent', 'percent', on, [place(1, 'country:portugal', 'Portugal', `${month}-01`, quarter(month), 'quarter', said, usual, came, known, true, { level: 210.1, ...(i === 2 ? { corrected: { came: 2.4, known: at('2026-12-29', '09:00:00') } } : {}) })], { origin: 'outside' })),
  regions: PRICES.slice(5).map(([month, , , came, on, known], n) => statement('regions', 'Regions that follow Madrid', 'yes_no', 'fraction', 'in_100', on, REGIONS.map((name, i) => {
    const said = i < 6 - (n === 4 ? 0 : 1) ? 1 : 0
    return place(i + 1, `region:${name.toLowerCase().replaceAll(' ', '-')}`, name, `${month}-01`, lastDay(month), 'month', said, 0.21, came === null ? null : (i % 9 === n || (n === 2 && i % 2 === 0) ? 1 - said : said), known, true)
  }))),
}
/** Said before the fact as well, and not counted. */
const NOT_COUNTED: readonly Row[] = [
  statement('late', 'The euro in dollars', 'number', 'USD', 'USD', '2026-11-12', [place(1, 'currency:eur', 'Euro', '2026-11-30', '2026-11-30', 'day', 1.06, 1.07, 1.07, '2026-11-30', true, { counts: 'begun', against: null })]),
  statement('twice', 'Prices in shops, Spain', 'number', 'percent', 'percent', '2026-09-30', [place(1, 'country:spain', 'Spain', '2026-09-01', '2026-09-30', 'month', 3.1, 3.2, 3.3, '2026-10-14', true, { level: 118.4, again: true, counts: null, against: null })], { version: 3 }),
  statement('ended', 'A rent index that its source stopped', 'number', 'index', 'index', '2026-08-31', [place(1, 'city:porto', 'Porto', '2026-08-01', '2026-08-31', 'month', 104.2, 104, null, '2026-09-20', true, { state: 'had_stopped', counts: null, expected: null })]),
]
const newest = (rows: readonly Row[]) => [...rows].sort((a, b) => String(b.sealed_at).localeCompare(String(a.sealed_at)))
const ALL = newest([...Object.values(SAID).flat(), ...NOT_COUNTED])
const placesOf = (row: Row) => row.places as readonly Row[]

/* The night, worked out as the backend does, so that the page can work it out again. */
const line = (row: Row) => `${row.statement} ${(row.seal as Row).sha256} ${String(row.sealed_at).replace('+00:00', 'Z')}`
const NIGHT_LINES = [...ALL].filter((row) => (row.seal as Row).night === 1).sort((a, b) => Number((a.seal as Row).place) - Number((b.seal as Row).place)).map(line)
const NIGHT = { night: 1, seals: NIGHT_LINES.length, before_sha256: null, sha256: sha(`\n${NIGHT_LINES.join('\n')}`), made_at: '2026-12-30T02:00:00.583806+00:00' }

/** What the backend of today does not send yet. */
const LATER = ['name', 'unit_code'], LATER_OF_A_PLACE = ['about', 'against', 'thing_name']
const without = (row: Row, names: readonly string[]): Row => Object.fromEntries(Object.entries(row).filter(([name]) => !names.includes(name)))
const asToday = (row: Row): Row => ({ ...without(row, LATER), places: placesOf(row).map((one) => without(one, LATER_OF_A_PLACE)) })
/** On the first day each forecast is of a question of the examples, since it has no name of its own yet. */
const ASKED: Readonly<Record<string, string>> = Object.fromEntries((JSON.parse(readFileSync(join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question', 'questions.json'), 'utf8')) as { items: readonly { question_id: string; opens: string }[] }).items.filter((one) => one.opens === 'question').slice(0, 6).map((one, i) => [Object.values(SAID)[i]?.[0]?.name, one.question_id]))
const waits = (row: Row) => placesOf(row).every((one) => one.state === 'waiting')
const FIRST_DAY = ALL.filter((row) => waits(row) && String(row.said_at) >= '2026-12-30' && row.origin === 'ours').map((row) => asToday({ ...row, question_id: ASKED[String(row.name)] ?? QUESTION, places: placesOf(row).map((one) => ({ ...one, expected: one.expected && { ...(one.expected as Row), kind: 'estimated' } })) }))

function hide(row: Row): Row {
  const why = row.name === 'Rents, Madrid' ? 'hidden_until_the_final_test' : row.name === 'The euro in dollars' ? 'source_withdrawn' : null
  if (!why) return row
  return { ...row, hidden: why, places: placesOf(row).map((one) => ({ ...one, ...(why === 'source_withdrawn' ? { said: null, level: null } : {}), state: null, counts: null, came: null, known: null, no_change: null, usual: null, corrected: null, expected: null, against: null })) }
}

function forecasts(state: State, query: Row): Row {
  const world = state === 'empty' ? [] : state === 'day-one' ? FIRST_DAY : state === 'hidden' ? ALL.map(hide) : ALL
  const key = (Object.entries(LIFE).find(([, one]) => one === query.model) ?? [])[0] as keyof typeof LIFE | undefined
  const own = key ? new Set(SAID[key].map((row) => row.statement)) : null
  const is = (row: Row) => (row.hidden ? 'hidden' : waits(row) ? 'waiting' : 'known')
  const rows = world.filter((row) => (!own || own.has(row.statement)) && (!query.state || is(row) === query.state) && (!query.origin || row.origin === query.origin) && (!query.statement || row.statement === query.statement))
  if (query.statement) {
    if (!rows.length) throw new ModelLabError('not-found')
    return { items: rows, next_cursor: null, total: null }
  }
  const start = Number(query.cursor ?? 0), limit = Number(query.limit ?? 25)
  const places = rows.flatMap((row) => placesOf(row)), told = places.filter((one) => one.against)
  return {
    items: rows.slice(start, start + limit), next_cursor: start + limit < rows.length ? String(start + limit) : null,
    total: {
      statements: rows.length, places: places.length, known: places.filter((one) => one.state !== null && one.state !== 'waiting').length, waiting: places.filter((one) => one.state === 'waiting').length, hidden: places.filter((one) => one.state === null).length,
      taken_away: state === 'full' || state === 'hidden' ? 2 : 0, waiting_when_taken: state === 'full' || state === 'hidden' ? 1 : 0,
      ...(state === 'day-one' ? {} : { nearer: told.filter((one) => one.against === 'nearer').length, nearer_of: told.length }),
    },
    ...(state === 'day-one' ? {} : { filters: { states: ['known', 'waiting', ...(state === 'hidden' ? ['hidden'] : [])], origins: ['ours', 'outside'] } }),
  }
}

/* ---------- the models: proposed with the backend, and served by nobody yet ---------- */

type ModelFacts = Readonly<{ name: string; speaks: string; version: number; unit: string; change: boolean; origin?: string; next: string | null; luck: number | null; marks: string }>
/** `marks`: nearer, further or waiting, the oldest first. */
const MODELS: Readonly<Record<keyof typeof LIFE, ModelFacts>> = {
  prices: { name: 'Prices in shops, Spain', speaks: 'Next figure', version: 3, unit: 'percent', change: true, next: '2027-01-29', luck: 9, marks: 'yyynyynyyw' },
  euro: { name: 'The euro in dollars', speaks: 'In one month', version: 1, unit: 'USD', change: false, next: '2027-01-29', luck: 75, marks: 'nynnyyynnw' },
  recession: { name: 'US recession', speaks: 'Within 12 months', version: 2, unit: 'in_100', change: false, next: '2027-01-29', luck: null, marks: 'wwwwwwwwww' },
  rents: { name: 'Rents, Madrid', speaks: 'Each quarter', version: 1, unit: 'percent', change: true, next: '2027-03-31', luck: 75, marks: 'nyw' },
  houses: { name: 'House prices, Portugal', speaks: 'Each quarter', version: 1, unit: 'percent', change: true, origin: 'outside', next: null, luck: 50, marks: 'yynw' },
  regions: { name: 'Regions that follow Madrid', speaks: 'Next figure', version: 1, unit: 'in_100', change: false, next: '2027-01-29', luck: 31, marks: 'yynyw' },
}
const MARK = { y: 'nearer', n: 'further', w: 'waiting' } as const
const KEYS = Object.keys(LIFE) as (keyof typeof LIFE)[]

function model(key: keyof typeof LIFE, state: State): Row {
  const facts = MODELS[key], dayOne = state === 'day-one'
  const said = dayOne ? SAID[key].slice(-1) : SAID[key]
  const marks = (dayOne ? 'w' : facts.marks).split('').map((mark, i) => ({ statement: said[i].statement, version: facts.version, said_at: said[i].said_at, mark: MARK[mark as keyof typeof MARK] }))
  const last = said[said.length - 1], [one] = placesOf(last)
  const known = marks.filter((mark) => mark.mark !== 'waiting').length, many = Number(last.how_many)
  const usual = { prices: 2.8, euro: 1.06, recession: 0.12, rents: 1.6, houses: 2.2, regions: null }[key]
  return {
    id: LIFE[key], name: facts.name, version: facts.version, question_id: facts.origin ? null : QUESTION, test_id: facts.origin ? null : TEST, origin: facts.origin ?? 'ours', speaks: facts.speaks, state: 'forecasting', unit: facts.unit, is_change: facts.change,
    now: { statement: last.statement, said: many > 1 ? null : one.said, usual, how_many: many, said_yes: many > 1 ? 6 : null, about: one.about, expected: dayOne ? { ...(one.expected as Row), kind: 'estimated' } : one.expected },
    next_on: facts.next, marks, record: { made: marks.length, known, nearer: marks.filter((mark) => mark.mark === 'nearer').length, nearer_of: known, silent: 0, taken_away: key === 'rents' && !dayOne ? 1 : 0, luck_in_100: dayOne ? null : facts.luck, versions: [facts.version] },
  }
}

const YEARS = [[0.22, 0.25], [0.21, 0.27], [0.19, 0.24], [0.24, 0.26], [0.22, 0.28], [0.2, 0.23], [0.18, 0.22], [0.17, 0.21], [0.29, 0.27], [0.33, 0.45], [0.41, 0.52], [0.3, 0.37], [0.21, 0.26], [0.19, 0.23]] as const
function oneModel(key: keyof typeof LIFE, state: State): Row {
  const item = model(key, state), outside = item.origin === 'outside', dayOne = state === 'day-one', first = String((item.marks as readonly Row[])[0].said_at)
  const versions = Array.from({ length: Number(item.version) }, (_, i) => ({ version: i + 1, made_at: at(['2026-02-10', '2026-02-19', '2026-02-27'][i + (key === 'prices' ? 0 : 1)] ?? '2026-02-27'), test_id: outside ? null : TEST }))
  return {
    ...item, first_made_at: versions[0].made_at, made_at: versions[versions.length - 1].made_at, kept_at: versions[versions.length - 1].made_at, since: first,
    says: key === 'prices' ? [{ text: 'Prices in shops in Spain, against a year before.' }] : key === 'recession' ? [{ text: 'The chance that a US recession begins within 12 months.' }] : [{ text: `${item.name}.` }],
    usual_name: key === 'recession' || key === 'regions' ? 'usual' : 'again', made_by: outside ? 'You, outside the Lab' : null, versions,
    trust: dayOne || key === 'recession' ? null : key === 'prices'
      ? { miss: 0.18, usual_miss: 0.23, gain: 0.06, low: -0.03, high: 0.14, right_in_100: 95, unit: 'points', enough_in_100: 5, more: { count: 7, row_is: 'month' } }
      : { miss: 0.31, usual_miss: 0.3, gain: -0.01, low: -0.12, high: 0.1, right_in_100: 95, unit: 'points', enough_in_100: 5, more: null },
    past: outside ? null : { rows: 168, row_is: 'month', tries: 14, miss: 0.24, usual_miss: 0.29, unit: 'points', luck_in_100: 11, years: YEARS.map(([miss, usual], i) => ({ year: 2012 + i, miss, usual_miss: usual })) },
    reads: outside ? [] : [{ name: 'Prices in shops, Spain', how: 'The 12 months before', moved_in_100: 46 }, { name: 'Power price, Spain', how: 'The month that ends', moved_in_100: 27 }, { name: 'Oil price, in euros', how: '1 month before', moved_in_100: 18 }, { name: 'Food prices, world', how: '3 months before', moved_in_100: 9 }],
    can: outside ? ['stop'] : ['stop', 'next_version', 'compare'], data: { name: sha('set'), to: TO },
  }
}

/** The quarters that a file can speak of, and when each figure is known. */
const QUARTERS: Readonly<Record<string, readonly [first: string, last: string, known: string]>> = {
  '2026-Q2': ['2026-04-01', '2026-06-30', '2026-08-12'], '2026-Q3': ['2026-07-01', '2026-09-30', '2026-11-11'], '2026-Q4': ['2026-10-01', '2026-12-31', '2027-02-10'], '2027-Q1': ['2027-01-01', '2027-03-31', '2027-05-12'],
}
function check(body: Row): Row {
  const seen = new Set<string>()
  const lines = ((body.lines ?? []) as readonly { for: string; value: string }[]).map((one) => {
    const time = QUARTERS[one.for], value = one.value.trim() !== '' && Number.isFinite(Number(one.value)) ? Number(one.value) : null
    const why = !time ? 'no_time' : value === null ? 'no_value' : time[2] < TO ? 'already_known' : seen.has(one.for) ? 'twice' : null
    seen.add(one.for)
    return { for: one.for, about: time ? { first: time[0], last: time[1], row_is: 'quarter' } : null, value, known: time ? { by: time[2], kind: 'announced' } : null, counts: why === null, why }
  })
  const count = lines.filter((one) => one.counts).length
  return { lines, will_count: count, unit: 'percent', price: { each: 0.1, amount: Math.round(count * 10) / 100, unit: { one: 'coin', many: 'coins' }, provisional: true }, ways: ['file'], line: { for: '2026-Q4', value: '6.1', every: 'quarter' } }
}

const PATHS = /^\/(?:forecasts|seals|kept-models)(?:\/|$)/
/** The answers about models, and `rest` for every other address. */
export function lifeExampleSend(cookie: string | undefined, rest: Send): Send {
  const picked = (cookie ?? '').split(';').find((part) => part.startsWith('life='))?.slice(5)
  const state = STATES.find((one) => one === picked) ?? 'old'
  return async (method, path, call) => {
    if (!PATHS.test(path)) return rest(method, path, call)
    if (state === 'old') throw new ModelLabError('not-found')
    if (state === 'error') throw new QuestionError(503, null, null)
    if (state === 'no-access') throw new QuestionError(403, null, { reason: 'research_plan_required' })
    const query = (call.query ?? {}) as Row, body = (call.body ?? {}) as Row
    const [, root, one, act] = path.split('/')
    if (root === 'forecasts') return forecasts(state, query)
    if (root === 'seals') {
      if (!one) return { items: [NIGHT], next_cursor: null }
      if (one !== '1') throw new ModelLabError('not-found')
      return { night: 1, lines: NIGHT_LINES, next_cursor: null }
    }
    if (!one) {
      const items = state === 'empty' ? [] : KEYS.filter((key) => state !== 'day-one' || MODELS[key].origin !== 'outside').map((key) => model(key, state))
      return { items, next_cursor: null, total: items.length, data: { name: sha('set'), to: TO } }
    }
    if (one === 'outside') return act === 'check' ? check(body) : oneModel('houses', state)
    const key = KEYS.find((name) => LIFE[name] === one)
    if (!key || state === 'empty') throw new ModelLabError('not-found')
    if (act === 'stop') return { ...oneModel(key, state), state: 'stopped', can: ['next_version', 'compare'] }
    if (act === 'statements') return { id: one, counted: (body.lines as readonly unknown[]).length, refused: 0 }
    return oneModel(key, state)
  }
}
