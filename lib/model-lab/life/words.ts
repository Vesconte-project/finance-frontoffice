import { formatDayMonth, formatFullDay, formatFullMoment, formatMonth, formatMonthTick, formatMonthYearTick } from '../../format-date'
import { onDay, whenWords } from '../../when'
import { coinsAmount, count, drawn, inHundred, timesInHundred, written } from '../question/numbers'
import type { RowIs, SimpleAnswer } from '../question/types'
import { rowWord, rowsText } from '../question/words'
import type { About, Check, Expected, Forecast, LineUnit, Mark, Model, ModelItem, Origin, Place } from './read'

/**
 * Every word and every number of the pages about what models said before the fact. Nothing here judges: a doubt is a
 * number, and what waits says until when. "The simplest guess" is the answer that needs no model.
 */
export const LIFE = {
  page: 'Forecasts and what came', all: 'All forecasts', model: 'Model', now: 'Forecast now', soFar: 'Forecasts so far, one mark each', against: 'Against the simplest guess',
  nearer: 'Nearer than the simplest guess', further: 'Further', same: 'The same', waiting: 'Made, not known yet', waits: 'Not known yet', notCounted: 'Not counted', hidden: 'Kept closed', withdrawn: 'Source withdrawn',
  yourModels: 'What your models forecast now', nextDays: 'The next days', workingNow: 'Working now', withMoney: 'With money', stopTest: 'Stop test', stopping: 'Stopping', stopFailed: 'It did not stop. Try again.', open: 'Open',
  nothingWorks: 'Nothing runs now.', nothingNext: 'No day is known yet.', json: 'For a program: JSON', download: 'Download', downloading: 'Reading all', downloadFailed: 'The file was not made. Try again.',
  byModel: 'By model, and the month it was made in', each: 'Each one, with its days', eachOrder: 'The newest first', eachForecast: 'Each forecast', more: 'Show more', reading: 'Reading', moreFailed: 'The rest did not come. Try again.',
  about: 'What it is about', madeOn: 'Made on', forecast: 'Forecast', came: 'What came', guess: 'Simplest guess',
  wrongToo: 'The ones that went wrong are here too. Nobody can change one. If you delete a run, its forecasts leave this list, and the count of those taken away stays. Luck is told for each model, on its own page: models that speak of the same month do not add up.',
  wrongTooAlone: 'The ones that went wrong are here too. Nobody can change one. If you delete a run, its forecasts leave this list, and the count of those taken away stays.',
  everyState: 'All', known: 'Known', stillWaiting: 'Waiting', closed: 'Closed', allModels: 'All models', allMakers: 'All makers', which: 'Which ones',
  past: 'Past data. Not advice.', before: 'Past data, and forecasts made before the figure was known. Not advice.',
  trust: 'How far to trust it', forecastNow: 'Its forecast now', checkLock: 'Check the lock', checking: 'Checking', beforeKnown: 'Forecasts made before the figure was known', itsForecast: 'Its forecast',
  reads: 'What it reads', moved: 'How much each one moved its forecasts, in 100', onThePast: 'On the past', thisModel: 'This model', theGuess: 'The simplest guess', offByYear: 'Points off, by year', lessIsBetter: 'Less is better. In each month it knew only what was known that day.',
  compare: 'Compare', stop: 'Stop its forecasts', keepGoing: 'Keep going', technical: 'All technical numbers', how: 'How it was made', made: 'Made', tested: 'Tested on the past', kept: 'Kept', forecasts: 'Forecasts before the figure is known', enough: 'Enough to tell it from luck',
  none: 'None yet', assistant: 'With a limit of coins. Not open yet', itStopped: 'It stopped', notMovedYet: 'Not measured', noPast: 'No score', noPastSays: 'We did not see what it knew then.', waitingNow: 'No forecast waits now.', stopped: 'Stopped', notEnough: 'Too few yet', notCountedYet: 'Not counted yet',
} as const

export const ORIGIN_WORDS: Readonly<Record<Origin, string>> = { ours: 'Made in the Lab', house: 'Made by us', outside: 'Made outside' }
export const MARK_WORDS: Readonly<Record<Mark, string>> = { nearer: 'Nearer', further: LIFE.further, same: LIFE.same, waiting: LIFE.waits }

/* ---------- numbers ---------- */

const tenth = (value: number): boolean => Math.abs(value * 10 - Math.round(value * 10)) < 1e-6
/** The places that hold every one of these: a column is written in one way. */
export const placesFor = (values: readonly (number | null)[], unit: LineUnit): number | undefined => (unit === 'percent' || unit === 'points' ? (values.every((value) => value === null || tenth(value)) ? 1 : 2) : undefined)
/** What a forecast says. A chance is sealed from 0 to 1 and written of 100. A change has its sign. */
export function saidText(value: number, unit: LineUnit, { signed = false, places = placesFor([value], unit) }: Readonly<{ signed?: boolean; places?: number }> = {}): string {
  return unit === 'in_100' ? `${inHundred(value * 100)} in 100` : written(value, unit, { signed, places })
}
/** A number with no unit beside it, for an axis. */
export const axisText = (value: number, unit: LineUnit, places: number): string => (unit === 'in_100' ? inHundred(value * 100) : unit === 'percent' ? `${drawn(value, unit, { places })}%` : written(value, unit, { places }))
export const coins = (amount: number, unit: Readonly<{ one: string; many: string }>): string => `${coinsAmount(amount)} ${amount === 1 ? unit.one : unit.many}`

/* ---------- time ---------- */

const day = (moment: string): string => moment.slice(0, 10)
const monthsApart = (a: string, b: string): number => Math.abs((Number(a.slice(0, 4)) - Number(b.slice(0, 4))) * 12 + Number(a.slice(5, 7)) - Number(b.slice(5, 7)))
/** `Jan 15`, and with its year when that is not near `near`. */
export const shortDay = (value: string, near: string): string => (monthsApart(value, near) < 11 ? formatDayMonth(value) : formatFullDay(value)) ?? value
export const fullDay = (value: string): string => formatFullDay(value) ?? value
export const moment = (value: string): string => formatFullMoment(value) ?? value
export const monthShort = (value: string): string => formatMonthTick(value) ?? value
export const monthWithYear = (value: string): string => formatMonthYearTick(value) ?? value

/** The time that it speaks of: `Dec`, `Oct to Dec`, `Jan 29`. `near` leaves out a year that is this one. */
export function aboutText({ first, last, row_is: is }: About, near: string | null = null): string {
  const close = near !== null && monthsApart(last, near) < 11
  if (first === last) return close ? shortDay(last, near) : fullDay(last)
  const month = (value: string, year: boolean) => (year ? formatMonth(value) : formatMonthTick(value)) ?? value
  if (is === 'year') return last.slice(0, 4)
  if (is === 'month' || is === 'quarter') {
    const same = first.slice(0, 7) === last.slice(0, 7), oneYear = first.slice(0, 4) === last.slice(0, 4)
    return same ? month(last, !close) : `${month(first, !close && !oneYear)} to ${month(last, !close)}`
  }
  return close ? `${shortDay(first, near)} to ${shortDay(last, near)}` : `${fullDay(first)} to ${fullDay(last)}`
}
/** What it speaks of when the backend does not say the time as a whole: the day on which it ends. */
export const placeTime = (place: Pick<Place, 'about' | 'until' | 'moment'>, near: string | null = null): string => (place.about ? aboutText(place.about, near) : near ? shortDay(day(place.until ?? place.moment), near) : fullDay(day(place.until ?? place.moment)))

/** By when what came should be known, by the one file that says when. An estimated day is never written as one that the source announced. */
export function expectedWords(expected: Expected): Readonly<{ line: string; stamp: string; estimated: boolean }> {
  const { day: shown, stamp } = whenWords(onDay(expected.by, { state: 'to_come' }), 'release')
  const estimated = expected.kind === 'estimated'
  return { line: estimated ? `By ${shown}, estimated` : `On ${shown}`, stamp, estimated }
}
const expectedShort = (expected: Expected, near: string): string => (expected.kind === 'estimated' ? `by ${shortDay(expected.by, near)}, estimated` : `known on ${shortDay(expected.by, near)}`)

/* ---------- a list of models ---------- */

export const modelUnder = (model: Pick<ModelItem, 'speaks' | 'version' | 'origin'>): string => (model.origin === 'outside' ? ORIGIN_WORDS.outside : `${model.speaks}. Version ${model.version}`)
export function nowWords(model: Pick<ModelItem, 'now' | 'unit' | 'is_change' | 'state'>, near: string): Readonly<{ value: string | null; under: string }> {
  const { now } = model
  if (!now) return { value: null, under: model.state === 'stopped' ? LIFE.stopped : LIFE.waitingNow }
  const value = now.said !== null ? saidText(now.said, model.unit, { signed: model.is_change }) : now.said_yes !== null ? `${count(now.said_yes)} of ${count(now.how_many)} yes` : `${count(now.how_many)} things`
  // A forecast of what happens within a time is known when that time ends: its last day is said once.
  if (now.about && now.about.first !== now.about.last && now.expected?.by === now.about.last) return { value, under: `until ${shortDay(now.about.last, near)}${now.expected.kind === 'estimated' ? ', estimated' : ''}` }
  const time = now.about ? `for ${aboutText(now.about, near)}` : null
  const known = now.expected ? (now.about && now.about.first === now.about.last && now.about.last === now.expected.by && now.expected.kind === 'announced' ? null : expectedShort(now.expected, near)) : 'day not known'
  return { value, under: [time, known].filter(Boolean).join(', ') }
}
export const luckAlone = (in100: number): string => `Luck alone does that ${inHundred(in100)} in 100 times`
export function recordWords({ record }: Pick<ModelItem, 'record'>): Readonly<{ score: string; under: string }> {
  const gone = [record.silent ? `Silent ${count(record.silent)} ${record.silent === 1 ? 'time' : 'times'}` : null, record.taken_away ? `${count(record.taken_away)} taken away` : null].filter(Boolean).join('. ')
  const first = record.nearer_of === 0
    ? { score: 'None known yet', under: `${count(record.made)} made` }
    : { score: `${count(record.nearer)} of ${count(record.nearer_of)} nearer`, under: record.luck_in_100 === null ? 'Too few to count luck' : luckAlone(record.luck_in_100) }
  return { score: first.score, under: [first.under, gone].filter(Boolean).join('. ') }
}
export function marksLabel(marks: readonly Readonly<{ mark: Mark }>[]): string {
  const of = (mark: Mark) => marks.filter((one) => one.mark === mark).length
  return `${count(of('nearer'))} of ${count(marks.length - of('waiting'))} nearer than the simplest guess, ${count(of('waiting'))} waiting`
}

/* ---------- each forecast ---------- */

export const unitOf = (forecast: Pick<Forecast, 'unit_code' | 'kind'>): LineUnit | undefined => forecast.unit_code ?? (forecast.kind === 'yes_no' ? 'in_100' : undefined)
/** A value of a forecast. Without a code for its unit it has the word of the engine, as it is sent. */
export function valueText(value: number, forecast: Pick<Forecast, 'unit_code' | 'kind' | 'unit'>, signed: boolean, places?: number): string {
  const unit = unitOf(forecast)
  if (unit !== undefined) return saidText(value, unit, { signed, places: places ?? placesFor([value], unit) })
  return [drawn(value, null, { signed }), forecast.unit].filter(Boolean).join(' ')
}
/** Against the simplest guess. The server says it; until it does, it is what the two misses say, by the rule of the backend: only for what came and counts, and never for an order. */
export function againstOf(place: Place, forecast: Pick<Forecast, 'kind'>): 'nearer' | 'further' | 'same' | null {
  // Of what stopped before its time ended nobody knows what its holder got.
  if (place.state !== 'came') return null
  if (place.against !== undefined) return place.against
  if (place.counts === null || place.said === null || place.came === null || place.usual === null || forecast.kind === 'order') return null
  const own = Number(Math.abs(place.said - place.came).toPrecision(12)), guess = Number(Math.abs(place.usual - place.came).toPrecision(12))
  return own < guess ? 'nearer' : own > guess ? 'further' : 'same'
}
/** Why a forecast does not count. Null for one that does, or that waits. */
export function whyNot(place: Place, forecast: Pick<Forecast, 'copied'>): string | null {
  if (place.state === null) return null
  if (place.again) return 'Made twice with the same question. Only the first one counts.'
  if (forecast.copied) return 'Not locked when it was made.'
  if (place.counts === 'begun') return 'Made when figures of that time were already out. It counts only when nothing of its time is out yet.'
  if (place.state === 'had_stopped') return 'Its source had stopped before it was made. Nobody can say if it was right.'
  if (place.state === 'stopped') return 'It stopped before its time ended. Nobody can say if it was right.'
  if (place.state === 'unknown') return 'Nothing came, so nobody can say if it was right.'
  return null
}
export const HIDDEN_WORDS = { hidden_until_the_final_test: 'Closed until its final test', source_withdrawn: 'Its source was withdrawn' } as const
export const nameOf = (forecast: Pick<Forecast, 'name'>, names: Readonly<Record<string, string>>, question: string): string => forecast.name ?? names[question] ?? 'A question of yours'
export const correctedText = (value: string): string => `Corrected later to ${value}; the first one counts`

/* ---------- one model ---------- */

/** The simplest guess by name, for a sentence that begins "The simplest guess,". */
const GUESS: Readonly<Record<SimpleAnswer, string>> = {
  compared_line: 'the line it is compared with', no_link: 'no link', no_change: 'no change', usual: 'the usual so far', halfway: 'half way between no change and the usual', again: 'the same as last time', always_no: 'always no',
}
export const guessName = (name: SimpleAnswer): string => GUESS[name]
export const madeText = (model: Pick<Model, 'version' | 'made_at' | 'made_by' | 'origin'>): string => (model.origin === 'outside'
  ? `Made outside${model.made_by ? `, by: ${model.made_by}` : ''}. Here since ${fullDay(model.made_at)}. Nobody can change a forecast.`
  : `Version ${model.version}, made on ${fullDay(model.made_at)}. Nobody can change a version, only make the next one.`)

export type Step = Readonly<{ id: 'made' | 'tested' | 'kept' | 'forecasts' | 'enough'; name: string; says: string; state: 'done' | 'now' | 'next' }>
/** The five steps of the life of a model. */
export function steps(model: Model): readonly Step[] {
  const { record, trust, past, origin } = model
  const enough = trust ? record.luck_in_100 !== null && record.luck_in_100 <= trust.enough_in_100 : false
  const from = trust?.enough_in_100 ?? 5
  const more = trust?.more ? ` About ${rowsText(trust.more.count, trust.more.row_is).replace(/^(\S+)/, '$1 more')}, if it goes on like this.` : ''
  const began = record.made > 0
  return [
    { id: 'made', name: LIFE.made, says: origin === 'outside' ? 'Outside the Lab' : day(model.first_made_at) === day(model.made_at) ? fullDay(model.made_at) : `First version ${shortDay(day(model.first_made_at), day(model.made_at))}, this one ${shortDay(day(model.made_at), day(model.first_made_at))}`, state: 'done' },
    { id: 'tested', name: LIFE.tested, says: past ? `${rowsText(past.rows, past.row_is)}, ${count(past.tries)} ${past.tries === 1 ? 'try' : 'tries'}` : origin === 'outside' ? `${LIFE.noPast}. ${LIFE.noPastSays}` : 'Closed until its final test', state: 'done' },
    { id: 'kept', name: LIFE.kept, says: fullDay(model.kept_at), state: 'done' },
    { id: 'forecasts', name: LIFE.forecasts, says: began ? `${model.since ? `Since ${shortDay(day(model.since), model.data.to)}. ` : ''}${count(record.made)} made, ${count(record.known)} known` : model.next_on ? `The first one on ${shortDay(model.next_on, model.data.to)}` : LIFE.none, state: enough ? 'done' : 'now' },
    { id: 'enough', name: LIFE.enough, says: enough ? `Luck does as well only ${inHundred(record.luck_in_100!)} in 100 times` : `When luck does as well only ${drawn(from, 'in_100')} times in 100.${more}`, state: enough ? 'now' : 'next' },
  ]
}

const gapPlaces = (unit: LineUnit): number | undefined => (unit === 'in_100' ? 1 : undefined)
/** A distance from what came. A forecast in percent is off by points. */
export function gapText(value: number, unit: LineUnit, signed = false): Readonly<{ number: string; unit: string | null }> {
  if (unit === 'points' || unit === 'percent') return { number: drawn(value, 'points', { signed }), unit: 'points' }
  if (unit === 'in_100') return { number: drawn(value * 100, 'points of chance', { signed, places: gapPlaces(unit) }), unit: 'in 100' }
  return { number: written(value, unit, { signed }), unit: null }
}
const gapLine = (value: number, unit: LineUnit): string => { const text = gapText(value, unit); return text.unit ? `${text.number} ${text.unit}` : text.number }
export const missedText = (trust: NonNullable<Model['trust']>): string => `It missed by ${gapLine(trust.miss, trust.unit)} on average. The simplest guess missed by ${gapText(trust.usual_miss, trust.unit).number}.`
export const gainSays = ({ low, high, unit, right_in_100: right }: NonNullable<Model['trust']>): string => {
  const end = (value: number) => `${gapText(Math.abs(value), unit).number} ${value < 0 ? 'worse' : 'nearer'}`
  return `${low < 0 && high > 0 ? 'It can also be no better: from' : 'From'} ${end(low)} to ${end(high)}. Of 100 ranges made like this, ${drawn(right, 'in_100')} are right.`
}
export const silentText = (record: ModelItem['record']): string => [
  `It was silent ${count(record.silent)} ${record.silent === 1 ? 'time' : 'times'}.`, record.taken_away ? `${count(record.taken_away)} taken away with a run.` : null,
].filter(Boolean).join(' ')
export const triesSays = (past: NonNullable<Model['past']>): string => `The more one tries, the easier a good past comes by luck${past.luck_in_100 === null ? '' : `: here ${inHundred(past.luck_in_100)} ${timesInHundred(past.luck_in_100)}`}. Number 2 is not touched by this.`
export const pastSays = (past: NonNullable<Model['past']>): string => `The simplest guess was ${gapText(past.usual_miss, past.unit).number} off, in the same ${rowsText(past.rows, past.row_is)}.`
export const lockedText = (sealedAt: string, expected: Expected | null, near: string): string => `Made and locked on ${moment(sealedAt)}. ${expected ? `The figure comes ${expected.kind === 'estimated' ? `by ${shortDay(expected.by, near)}, an estimated day` : `on ${shortDay(expected.by, near)}`}.` : 'Nobody knows yet when the figure comes.'}`
export const SEAL_WORDS = {
  agrees: 'The lock agrees. We worked it out again in your browser, from every forecast of that night.', differs: 'The lock does not agree with what was written down that night.', open: 'It is locked. The list of its night is not closed yet: check again tomorrow.',
  'not-there': 'This forecast is not in the list of its night.', failed: 'The list did not come. Try again.',
} as const
export const STOP_WORDS = { title: 'Stop its forecasts?', says: 'What it said stays, and is still judged when the figure comes. To begin again you make a new version.', stop: 'Stop them', failed: 'It did not stop. Try again.', stopped: 'It makes no new forecast. What it said is still judged.' } as const

/* ---------- bring in a model ---------- */

export const BRING = {
  title: 'Bring in a model', lede: 'The model stays with you. Only its forecasts come here, before each figure is known.', what: '1. What it forecasts', how: '2. How it sends its forecasts', read: '3. What we read in the file', target: 'What it forecasts', pick: 'Pick a measure', every: 'For each', name: 'Its name here', who: 'Who made it', whoFirst: 'You, outside the Lab',
  chooseFile: 'Choose a file', another: 'Choose another', noFile: 'No file yet', next: 'What happens next', needs: 'What a line needs', empty: 'Get an empty file', bring: 'Bring it in', bringing: 'Bringing it in', for: 'For', forecast: 'Forecast', knownOn: 'Known on', happens: 'What happens', will: 'Will count', willNot: 'Will not count', nothing: 'nothing', noDate: 'no date', notKnown: 'Not known',
  notYet: 'Not open yet', price: 'Price', priceNotDecided: 'Not decided yet', examplePrice: 'An example price', checking: 'Reading the file', checkFailed: 'The lines were not checked. Try again.', failed: 'It was not brought in. Try again.', changed: 'The price changed. Look at it, and press again.', sentBut: 'The model is here, and its lines did not arrive. Press again to send them.', pickFirst: 'First pick what it forecasts.', theTime: 'The time', theForecast: 'The forecast',
} as const
export const WAY_WORDS = { file: ['A file', 'From any spreadsheet, as CSV'], program: ['Your own program', 'It sends each one by itself'], assistant: ['Your assistant', 'It sends each one for you'] } as const
export const NEXT_WORDS = [['When it arrives', 'Locked with its day', 'Nobody can change it, you neither'], ['When the figure comes', 'Judged by the same rule', 'Beside the same simplest guess as any model'], ['On the past', 'No score', 'We did not see what it knew then']] as const
export const WHY_WORDS = { already_known: 'The figure is known since that day', already_begun: 'Its time had begun when it arrived', no_value: 'There is no number', no_time: 'There is no date that we know', twice: 'The file has it twice' } as const
export const FILE_WORDS = { empty: 'The file has no lines.', no_columns: 'The file needs two columns, “for” and “value”.', too_many: 'The file has more than 500 lines.' } as const
export const linesText = (check: Check): string => `${count(check.lines.length)} ${check.lines.length === 1 ? 'line' : 'lines'}: ${count(check.will_count)} will count, ${count(check.lines.length - check.will_count)} will not`
export const everyWord = (is: RowIs): string => rowWord(is, 1)
