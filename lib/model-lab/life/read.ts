import { SIMPLE_ANSWERS, ROWS, UNITS, sentence, type Currency } from '../question/read'
import { bool, day, either, list, mapOf, num, obj, oneOf, orNull, refuse, str, uuid, type Of, type Read } from '../question/shape'

/**
 * What a model said before the fact, and what came. Two parts of the contract:
 * - `/forecasts` and `/seals` are served. The fields that they do not send yet (`name`, `unit_code`, `about`,
 *   `against`, `nearer`) are read when they come, and the page says what is missing until then.
 * - `/kept-models` is not served yet. Its shape is the one proposed with the backend, and it is asked only where
 *   the feature `model_lab.kept_models` is open.
 */

/** A moment in UTC, written with `Z` or with `+00:00`: both are sent. */
const moment: Read<string> = (v, at) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|\+00:00)$/.test(v) ? v : refuse(at, 'not a moment in UTC'))
const hash: Read<string> = (v, at) => (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v) ? v : refuse(at, 'not a hash'))
const currency: Read<Currency> = (v, at) => (typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? (v as Currency) : refuse(at, 'not a currency'))
const unit = orNull(either(currency, oneOf(UNITS)))
const rowIs = oneOf(ROWS)

export const ORIGINS = ['ours', 'house', 'outside'] as const
export const SAID_KINDS = ['number', 'yes_no', 'order'] as const
export const PLACE_STATES = ['waiting', 'came', 'stopped', 'had_stopped', 'unknown'] as const
export const HIDDEN = ['hidden_until_the_final_test', 'source_withdrawn'] as const
export const AGAINST = ['nearer', 'further', 'same'] as const
export const MARKS = [...AGAINST, 'waiting'] as const
export const LIST_STATES = ['known', 'waiting', 'hidden'] as const
export const LINE_WHY = ['already_known', 'already_begun', 'no_value', 'no_time', 'twice'] as const
export const WAYS = ['file', 'program', 'assistant'] as const

/** The time that a forecast speaks of. */
const about = orNull(obj({ first: day, last: day, row_is: rowIs }))
/** By when what came should be known. `estimated` is counted from the longest wait of the source: no day that it announced. */
const expected = orNull(obj({ by: day, kind: oneOf(['announced', 'estimated']) }))

const place = obj({
  place: num, thing: str, moment, until: orNull(moment), said: orNull(num), level: orNull(num), again: bool, state: orNull(oneOf(PLACE_STATES)), counts: orNull(oneOf(['before', 'begun'])),
  came: orNull(num), known: orNull(moment), no_change: orNull(num), usual: orNull(num), corrected: orNull(obj({ came: orNull(num), known: orNull(moment) })), expected,
}, { about, against: orNull(oneOf(AGAINST)), thing_name: orNull(str) })

const statement = obj({
  statement: uuid, test_id: uuid, question_id: uuid, version: num, origin: oneOf(ORIGINS), copied: bool, kind: oneOf(SAID_KINDS), unit: orNull(str), recipe: hash, data: hash, said_at: moment, sealed_at: moment,
  seal: obj({ sha256: hash, place: num, night: orNull(num) }), how_many: num, held: num, hidden: orNull(oneOf(HIDDEN)), places: list(place),
}, { name: orNull(str), unit_code: unit })

/** `GET /forecasts`. `total` is null for one statement alone. */
export const readForecasts = obj({
  items: list(statement), next_cursor: orNull(str),
  total: orNull(obj({ statements: num, places: num, known: num, waiting: num, hidden: num, taken_away: num, waiting_when_taken: num }, { nearer: num, nearer_of: num })),
}, { filters: orNull(obj({ states: list(oneOf(LIST_STATES)), origins: list(oneOf(ORIGINS)) })) })
/** `GET /seals/{night}` and one row of `GET /seals`. */
export const readNight = obj({ night: num, lines: list(str), next_cursor: orNull(str) })
export const readNights = obj({ items: list(obj({ night: num, seals: num, before_sha256: orNull(hash), sha256: hash, made_at: moment })), next_cursor: orNull(str) })

const record = obj({ made: num, known: num, nearer: num, nearer_of: num, silent: num, taken_away: num, luck_in_100: orNull(num), versions: list(num) })
const MODEL = {
  id: uuid, name: str, version: num, question_id: orNull(uuid), test_id: orNull(uuid), origin: oneOf(ORIGINS), speaks: str, state: oneOf(['forecasting', 'stopped']), unit, is_change: bool,
  now: orNull(obj({ statement: uuid, said: orNull(num), usual: orNull(num), how_many: num, said_yes: orNull(num), about, expected })), next_on: orNull(day),
  marks: list(obj({ statement: uuid, version: num, said_at: moment, mark: oneOf(MARKS) })), record,
}
export const readModels = obj({ items: list(obj(MODEL)), next_cursor: orNull(str), total: num, data: obj({ name: str, to: day }) })
export const readModel = obj({
  ...MODEL, first_made_at: moment, made_at: moment, kept_at: moment, since: orNull(moment), says: sentence, usual_name: oneOf(SIMPLE_ANSWERS), made_by: orNull(str),
  versions: list(obj({ version: num, made_at: moment, test_id: orNull(uuid) })),
  /** Null until enough moments that do not overlap are known. `more` counts such moments, not forecasts. */
  trust: orNull(obj({ miss: num, usual_miss: num, gain: num, low: num, high: num, right_in_100: num, unit, enough_in_100: num, more: orNull(obj({ count: num, row_is: rowIs })) })),
  /** Null for a model made outside, and while its months kept apart are closed. */
  past: orNull(obj({ rows: num, row_is: rowIs, tries: num, miss: num, usual_miss: num, unit, luck_in_100: orNull(num), years: list(obj({ year: num, miss: num, usual_miss: num })) })),
  reads: list(obj({ name: str, how: orNull(str), moved_in_100: orNull(num) })), can: list(oneOf(['stop', 'next_version', 'compare'])), data: obj({ name: str, to: day }),
})

const priceUnit = obj({ one: str, many: str })
/** `POST /kept-models/outside/check`. `price` is null while nobody decided one. */
export const readCheck = obj({
  lines: list(obj({ for: str, about, value: orNull(num), known: expected, counts: bool, why: orNull(oneOf(LINE_WHY)) })), will_count: num, unit,
  price: orNull(obj({ each: num, amount: num, unit: priceUnit, provisional: bool })), ways: list(oneOf(WAYS)), line: obj({ for: str, value: str, every: rowIs }),
})
/** `POST /kept-models/{id}/statements`. */
export const readHandedIn = obj({ id: uuid, counted: num, refused: num })
export const detailOf = mapOf(str)

export type Forecasts = Of<typeof readForecasts>
export type Forecast = Forecasts['items'][number]
export type Place = Forecast['places'][number]
export type About = NonNullable<Of<typeof about>>
export type Expected = NonNullable<Of<typeof expected>>
export type Models = Of<typeof readModels>
export type ModelItem = Models['items'][number]
export type Model = Of<typeof readModel>
export type Mark = (typeof MARKS)[number]
export type Origin = (typeof ORIGINS)[number]
export type Check = Of<typeof readCheck>
export type LineUnit = ModelItem['unit']
