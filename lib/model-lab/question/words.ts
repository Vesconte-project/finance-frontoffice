import { MISSING_REASON } from '../../missing-value'
import { count, drawn, inHundred, rowDay, scaleEnd, timesInHundred, written, type WrittenUnit } from './numbers'
import type * as read from './read'
import type { Answer, AnswerType, FiveNumber, FiveNumbers, FinalTestRead, Facts, Kind, Price, RowIs, SimpleAnswer, Statement, Stop, TechnicalKey, Unit } from './types'

/**
 * Every word of the Lab's question pages that the site writes: fixed words with the server's numbers in
 * them, one for each closed code. A sentence with the name of a thing in it is the server's.
 * It gives no opinion: what was measured, and how far to trust it as a number (FV-153).
 */
type Codes<C extends readonly string[]> = Readonly<Record<C[number], string>>
const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many)

export const LAB = {
  ask: 'Ask', runs: 'Runs', empty: 'What do you want to know?', enter: 'Write it and press Enter, or begin with one of these', beginWith: 'Or begin with a question', last: 'Your last questions',
  everything: 'See everything we have', testAgain: 'Test again', addThing: 'Add a thing', edit: 'Edit', change: 'Change', run: 'Run', past: 'Past data. Not advice.', forecastPast: 'A forecast made from past data. Not advice.',
  willRun: 'This will run', known: 'Known before it runs', askNext: 'Ask next', behind: 'Behind this answer', explore: 'Explore this', askThis: 'Ask this', inTheLab: 'In the Model Lab',
} as const

export const ROW_WORDS: Readonly<Record<RowIs, readonly [string, string]>> = {
  day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], quarter: ['quarter', 'quarters'], year: ['year', 'years'], event: ['event', 'events'], bunch_of_events: ['group of events', 'groups of events'],
}
export const rowWord = (rowIs: RowIs, n: number): string => ROW_WORDS[rowIs][n === 1 ? 0 : 1]
/** `332 months`. */
export const rowsText = (n: number, rowIs: RowIs): string => `${count(n)} ${rowWord(rowIs, n)}`
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export const KIND_WORDS: Codes<typeof read.KINDS> = {
  together: 'Do they move together?', first: 'Does one move first?', after: 'What happens after?', forecast: 'Can it be forecast?', money: 'What if I bought and sold by it?',
}
export const TYPE_WORDS: Codes<typeof read.TYPES> = { link: 'A relation', after: 'What happens after', number: 'A number', yes_no: 'A yes or no', order: 'An order', money: 'Money' }
export const AS_WORDS: Codes<typeof read.ANSWERS_AS> = { number: 'A number', yes_no: 'A yes or no', order: 'An order' }
export const ROLE_WORDS: Codes<typeof read.ROLES> = {
  about: 'What is asked about', reads: 'What it is read from', only_when: 'Only when it is so', compared_with: 'What it is compared with', groups: 'The groups to look by',
}
/** The rows of the things in a question. */
export const ROLE_ROWS: Codes<typeof read.ROLES> = { about: 'You ask about', reads: 'It will read', only_when: 'Only when', compared_with: 'Compared with', groups: 'In groups of' }
export const RIGHT_WORDS = { may_be_used: null, not_in_models: 'Can be shown, not used in a question', internal_only: 'For the team only' } as const
export const EVERY_WORDS = { day: 'Every day', week: 'Every week', month: 'Every month', quarter: 'Every quarter', year: 'Every year' } as const

/** A simple answer, by the type of question it is set against. */
const SIMPLE: Readonly<Record<SimpleAnswer, string>> = {
  no_link: 'two things with no link', no_change: 'no change', usual: 'the usual change so far', halfway: 'half way between no change and the usual', again: 'the same change as last time', always_no: 'always no',
}
export function simpleWord(name: SimpleAnswer, type: AnswerType): string {
  if (name === 'usual') return type === 'yes_no' ? 'the usual share' : type === 'after' ? 'the usual' : SIMPLE.usual
  if (name === 'again') return type === 'yes_no' ? 'the same as last time' : SIMPLE.again
  return SIMPLE[name]
}
const rival = (name: SimpleAnswer, type: AnswerType): string => (name === 'no_change' || name === 'halfway' || name === 'always_no' ? `“${simpleWord(name, type)}”` : simpleWord(name, type))
export const againstWords = rival
/** What the answer calls itself in the list of the simple answers. */
export const ownWord = (type: AnswerType): string => (type === 'number' || type === 'yes_no' ? 'This forecast' : 'This answer')

/* ---------- the five numbers ---------- */

export const FIVE_NAMES = { luck: 'Luck alone does as well', range: 'The range', next: 'Whether it lasts', cases: 'What it takes to see it' } as const
export const NOT_MEASURED = 'Not measured yet'
export const COUNTING = 'Counting'
export const NOT_RUN = 'Not run yet'

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const
const small = (n: number): string => NUMBER_WORDS[n] ?? count(n)
/** `80` is 4 times in 5. */
const often = (in100: number): string => (in100 === 80 ? '4 times in 5' : in100 === 75 ? '3 times in 4' : `${drawn(in100, 'in_100')} times in 100`)
export const yearsText = (years: number): string => (years > 100 ? 'over 100 years' : years < 1 ? 'under 1 year' : `${count(years)} ${plural(Math.round(years), 'year')}`)
const side = (value: number): string => (value < 0 ? 'further off' : 'closer')
/** The two ends of a range, in the places that the range of its unit is written with. */
export function rangeText(low: number, high: number, unit: Unit): string {
  const options = { signed: true, places: unit === 'points of chance' ? 0 : unit === 'percent' ? 1 : undefined }
  const end = (value: number) => (unit === 'percent' ? written(value, unit, options) : drawn(value, unit, options))
  return `${end(low)} to ${end(high)}`
}
/** The number of a statement with its sign: `+0.02`, `+0.05%`. */
export const gainText = (value: number, unit: Unit): string => (unit === 'percent' ? written(value, unit, { signed: true }) : drawn(value, unit, { signed: true }))

const RANGE_RIGHT = (n: number) => `Of 100 ranges made like this, ${drawn(n, 'in_100')} are right.`

export function fiveTitle(statement: Statement, answer: Answer): string {
  if (statement.about === 'link') return `How far to trust the link, ${gainText(statement.gain, statement.unit)}`
  if (statement.about === 'closer' && answer.against) return `How far to trust it, against ${rival(answer.against.hardest, answer.type)}`
  if (statement.about === 'tells_apart') return `Whether it tells the ${answer.period ? rowWord(answer.period.row_is, 2) : 'cases'} apart`
  if (statement.about === 'more_than_usual') return `How far to trust the difference, ${gainText(statement.gain, statement.unit)}`
  return 'How far to trust it'
}

function luck(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'luck', name: FIVE_NAMES.luck, strip: null } as const
  if (!s.luck) return { ...base, value: { missing: MISSING_REASON.notCalculated }, says: 'It takes 3 or more cases.' }
  const { counted_in_100: counted, alone_in_100: alone, tries } = s.luck
  const value = { number: inHundred(counted), unit: timesInHundred(counted) }
  const tried = tries > 1 ? ` This try by itself: ${inHundred(alone)}.` : ''
  const inOne = tries > 1 ? `, in one of ${small(tries)} tries` : ', that often'
  const plainly = tries > 1 ? ` in one of ${small(tries)} tries` : ' that often'
  const rivals = answer.against?.list.length ?? 0
  if (s.about === 'link') return { ...base, value, says: `Two things with no link${tries > 1 ? '' : ' at all'} end this far from zero, or farther${inOne}.${tried}` }
  if (s.about === 'tells_apart') return { ...base, value, says: `Chances said without knowing tell them apart this well${plainly}.${tried}` }
  if (s.about === 'closer' && answer.type === 'yes_no' && answer.against) {
    return { ...base, value, says: `“${capital(simpleWord(answer.against.hardest, answer.type))}” is the hardest of ${count(rivals)} simple answers to beat. Chances said without knowing get this close${plainly}.${tried}` }
  }
  if (s.about === 'closer' && answer.against) return { ...base, value, says: `A forecast that knows nothing does this well against ${rival(answer.against.hardest, answer.type)}, the hardest of ${count(rivals)} simple answers to beat${tries > 1 ? `, in one of ${small(tries)} tries` : ''}.${tried}` }
  if (s.about === 'more_than_usual') return { ...base, value, says: `Days picked without knowing end this far from the usual, or farther${inOne}.${tried}` }
  return { ...base, value, says: `Luck gets this far, or farther${inOne}.${tried}` }
}

function range(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'range', name: FIVE_NAMES.range } as const
  if (!s.range) return { ...base, value: { missing: MISSING_REASON.notCalculated }, says: 'It takes 3 or more cases.', strip: null }
  const { low, high } = s.range.counted
  const { alone, right_in_100: right } = s.range
  const tries = s.luck?.tries ?? 1
  const all = tries > 1 ? `, ${tries === 2 ? 'both' : `all ${small(tries)}`} tries counted` : ''
  const byItself = tries > 1 ? ` This try by itself: ${rangeText(alone.low, alone.high, s.unit)}.` : ''
  const end = scaleEnd(low, high, s.unit)
  const endText = (value: number) => (s.unit === 'percent' ? written(value, s.unit, { signed: true, places: end < 1 ? 1 : 0 }) : drawn(value, s.unit, { signed: true, places: end < 1 ? (end < 0.1 ? 2 : 1) : 0 }))
  const strip = { low, high, at: s.gain, end, ends: [endText(-end), endText(end)] as const }
  const value = { number: rangeText(low, high, s.unit), unit: null }
  const same = 'if it was the same all along'
  const tail = `${all}.${byItself} ${RANGE_RIGHT(right)}`
  if (s.about === 'link' || s.about === 'tells_apart') {
    const years = answer.period && tries === 1 && s.about === 'link' ? ` of these ${count(answer.period.years)} years` : ''
    return { ...base, value, strip, says: `Where the link${years} lies, ${same}${tail}` }
  }
  if (s.about === 'closer' && answer.type === 'yes_no' && answer.against) return { ...base, value, strip, says: `Points of chance closer than ${rival(answer.against.hardest, answer.type)}, ${same}${all}. It was ${drawn(s.gain, s.unit)}.${byItself} ${RANGE_RIGHT(right)}` }
  if (s.about === 'closer' && answer.against) {
    const far = (v: number) => `${drawn(Math.abs(v), s.unit)} ${side(v)}`
    return { ...base, value, strip, says: `${capital(s.unit === 'points' || s.unit === 'percent' ? 'points' : s.unit)} closer than ${rival(answer.against.hardest, answer.type)}: from ${far(low)} to ${far(high)}, ${same}${tail}` }
  }
  return { ...base, value, strip, says: `The difference from the usual, ${same}${tail}` }
}

function next(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'next', name: FIVE_NAMES.next, strip: null } as const
  if (s.next.state === 'measured') {
    const held = drawn(s.next.held_in_100, 'in_100')
    const none = drawn(s.next.held_when_nothing_in_100, 'in_100')
    return { ...base, value: { number: `${held} or ${none}`, unit: 'times in 100' }, says: `In ${count(s.next.stretches)} stretches of other real series, a link kept its direction in the years after ${held} times in 100 when there was one, and ${none} when there was none.` }
  }
  const who = answer.type === 'after' ? 'For what happens after' : answer.type === 'money' ? 'For money' : 'For forecasts'
  return { ...base, value: { missing: NOT_MEASURED }, says: `${who} it opens when enough of them have met what came.` }
}

function cases(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'cases', name: FIVE_NAMES.cases, strip: null } as const
  const c = s.cases_missing
  if (c.state === 'no_gain') {
    const missed = answer.against && s.about === 'closer' ? ` It missed by ${written(Math.abs(s.gain), s.unit)} more than ${rival(answer.against.hardest, answer.type)}.` : ''
    return { ...base, value: { missing: MISSING_REASON.notCalculated }, says: `The years it takes are counted for a gain.${missed}` }
  }
  if (c.smallest_seen !== null && s.unit === 'link') {
    const more = c.years_more > 100 ? 'more than 100 years more' : `${yearsText(c.years_more)} more`
    const takes = c.years_more > 0 ? `: it would take ${more}` : ''
    return { ...base, value: { number: `a link of ${drawn(c.smallest_seen, 'link')}`, unit: null }, says: `The smallest that ${count(c.years_seen)} years show, ${often(c.shown_in_100)}. This one is ${drawn(s.gain, 'link')}${takes}.` }
  }
  return { ...base, value: { number: yearsText(c.years_more), unit: null }, says: `More than the ${count(c.years_seen)} it has, to show a ${s.about === 'more_than_usual' ? 'difference' : 'gain'} of this size ${often(c.shown_in_100)}.` }
}

function oneCase(s: Statement, answer: Answer): FiveNumber {
  const rowIs = answer.period?.row_is ?? 'day'
  const one = rowWord(rowIs, 1)
  const base = { id: 'one-case', name: `Without its best ${one}`, strip: null } as const
  if (!s.one_case) return { ...base, value: { missing: MISSING_REASON.notCalculated }, says: 'It takes 4 or more cases.' }
  const best = rowDay(s.one_case.best, rowIs)
  const without = s.one_case.without_it
  if (s.about === 'link' || s.about === 'tells_apart') return { ...base, value: { number: gainText(without, s.unit), unit: null }, says: `The link without ${best}, the ${one} that gives most of it.` }
  if (s.about === 'closer' && answer.against) {
    const value = { number: drawn(Math.abs(without), s.unit), unit: side(without) }
    return { ...base, value, says: answer.type === 'yes_no' ? `Points of chance, on average, without ${best}, its best ${one}.` : `On average, against ${rival(answer.against.hardest, answer.type)}, without ${best}, its best ${one}.` }
  }
  return { ...base, value: { number: gainText(without, s.unit), unit: null }, says: `The difference from the usual without ${best}, the ${one} that gives most of it.` }
}

/** The five numbers of one statement, in their fixed order: the doubt always as a number, or as the name of what is missing. */
export function fiveNumbers(statement: Statement, answer: Answer): FiveNumbers {
  return { title: fiveTitle(statement, answer), numbers: [luck, range, next, cases, oneCase].map((make) => make(statement, answer)) }
}
/** While the earlier tries are being counted no number stands. */
export function fiveCounting(answer: Answer): FiveNumbers {
  const names = [FIVE_NAMES.luck, FIVE_NAMES.range, FIVE_NAMES.next, FIVE_NAMES.cases, `Without its best ${rowWord(answer.period?.row_is ?? 'day', 1)}`]
  const ids = ['luck', 'range', 'next', 'cases', 'one-case'] as const
  return { title: 'How far to trust it', numbers: ids.map((id, i) => ({ id, name: names[i], value: { missing: COUNTING }, says: i === 0 ? 'Counting your earlier tries.' : '', strip: null })) }
}

/* ---------- technical numbers ---------- */

export type TechnicalGroup = 'miss' | 'close' | 'apart' | 'learned' | 'relation' | 'after' | 'luck' | 'order' | 'worth'
export const TECHNICAL_GROUPS: Readonly<Record<TechnicalGroup, string>> = {
  miss: 'The miss', close: 'How close its chances were', apart: 'Whether it tells the cases apart', learned: 'How it learned', relation: 'The relation', after: 'What came after', luck: 'The luck', order: 'The order and the side', worth: 'What the cases are worth',
}
type Technical = Readonly<{ name: string; group: TechnicalGroup | Partial<Record<AnswerType, TechnicalGroup>>; unit: WrittenUnit | 'own' | null; signed?: true; says: string; of: readonly AnswerType[] }>
const ALL = ['link', 'after', 'number', 'yes_no'] as const
/** The exact name of each technical number, what it means in one sentence, and the kinds of answer that have it. */
export const TECHNICAL_WORDS: Readonly<Record<TechnicalKey, Technical>> = {
  spearman: { name: 'Spearman', group: { link: 'relation', number: 'order', yes_no: 'apart' }, unit: 'probability', signed: true, says: 'The link by order, not by size. From −1 to +1.', of: ['link', 'number', 'yes_no'] },
  pearson: { name: 'Pearson', group: 'relation', unit: 'probability', signed: true, says: 'The link by size. A few large moves can make most of it.', of: ['link'] },
  r2: { name: 'R²', group: 'relation', unit: 'probability', says: 'The share of the swings of one that a straight line from the other covers.', of: ['link'] },
  kendall: { name: 'Kendall', group: 'relation', unit: 'probability', signed: true, says: 'Pairs in the same order minus pairs in the opposite order, as a share.', of: ['link'] },
  groups: { name: 'Groups', group: 'relation', unit: 'count', says: 'Things in each period that were set side by side.', of: ['link'] },
  ten_steps: { name: 'Ten steps', group: 'relation', unit: 'ratio', signed: true, says: 'The average of one in ten groups of the other, from its lowest to its highest.', of: ['link'] },
  events: { name: 'Events', group: 'after', unit: 'count', says: 'Times it happened and what came after is known.', of: ['after'] },
  bunches: { name: 'Separate events', group: 'after', unit: 'count', says: 'Events so near that they share days count as one.', of: ['after'] },
  other_times: { name: 'Other days', group: 'after', unit: 'count', says: 'Days without the event, which give the usual.', of: ['after'] },
  without_an_outcome_yet: { name: 'Not known yet', group: 'after', unit: 'count', says: 'Events whose time after has not ended.', of: ['after'] },
  median: { name: 'Median', group: 'after', unit: 'own', signed: true, says: 'Half of the events had more after them, half had less.', of: ['after'] },
  usual_median: { name: 'Usual median', group: 'after', unit: 'own', signed: true, says: 'The same for the other days.', of: ['after'] },
  above_usual: { name: 'Share above the usual', group: 'after', unit: 'probability', says: 'Share of the events that had more after them than the usual.', of: ['after'] },
  mae: { name: 'MAE', group: 'miss', unit: 'probability', says: 'Mean absolute error: the average miss.', of: ['number'] },
  rmse: { name: 'RMSE', group: 'miss', unit: 'probability', says: 'The same, with large misses weighing more.', of: ['number'] },
  out_of_sample_r2: { name: 'Out-of-sample R²', group: 'miss', unit: 'ratio', signed: true, says: 'Against “no change”. Below 0: its squared misses were larger.', of: ['number'] },
  mean_error: { name: 'Mean error', group: 'miss', unit: 'probability', signed: true, says: 'Said minus came. Above 0: it said too high.', of: ['number'] },
  mincer_zarnowitz_start: { name: 'Mincer-Zarnowitz, start', group: 'miss', unit: 'ratio', signed: true, says: 'What came, drawn against what was said. 0 is a forecast with no steady miss.', of: ['number'] },
  mincer_zarnowitz_slope: { name: 'Mincer-Zarnowitz, slope', group: 'miss', unit: 'ratio', signed: true, says: '1 is a forecast that neither exaggerates nor falls short.', of: ['number'] },
  learner: { name: 'Way of learning', group: 'learned', unit: null, says: 'What turns the values it reads into an answer.', of: ['number', 'yes_no'] },
  alpha: { name: 'Alpha', group: 'learned', unit: 'count', says: 'How small the weights are kept. A higher number keeps them smaller.', of: ['number', 'yes_no'] },
  folds: { name: 'Folds', group: 'learned', unit: 'count', says: 'Times it learned again. Each one answered only the time after it.', of: ['number', 'yes_no'] },
  training_window: { name: 'Training window', group: 'learned', unit: null, says: 'What it learned from before its first answer. With + it grows.', of: ['number', 'yes_no'] },
  purge: { name: 'Purge', group: 'learned', unit: null, says: 'Cases whose answer was not known yet are not learned from.', of: ['number'] },
  embargo: { name: 'Embargo', group: 'learned', unit: null, says: 'Wait between learning and judging.', of: ['number'] },
  rows_that_one_answer_spans: { name: 'Overlap', group: { number: 'luck', yes_no: 'worth' }, unit: 'count', says: 'Cases that one answer spans.', of: ['number', 'yes_no'] },
  hit_rows: { name: 'Hit rate', group: 'order', unit: 'count', says: 'Cases in which it said the right side, up or down.', of: ['number'] },
  closer_rows: { name: 'Closer cases', group: 'order', unit: 'count', says: 'Cases in which it missed by less than the simple answer.', of: ['number'] },
  within: { name: 'Within', group: 'order', unit: 'count', says: 'Cases in which it missed by this much or less.', of: ['number'] },
  largest_miss: { name: 'Largest miss', group: 'order', unit: 'own', says: 'The answer that was the furthest off, and when it was said.', of: ['number'] },
  rows: { name: 'Cases', group: 'order', unit: 'count', says: 'Answers that were judged.', of: ['number'] },
  spearman_p_value: { name: 'p-value of that link, one side', group: 'apart', unit: 'probability', says: 'How often chances said without knowing give a link this far from zero. From 0 to 1.', of: ['yes_no'] },
  spearman_interval_low: { name: '95% interval of that link, low', group: 'apart', unit: 'ratio', signed: true, says: 'If it was the same all along.', of: ['yes_no'] },
  spearman_interval_high: { name: '95% interval of that link, high', group: 'apart', unit: 'ratio', signed: true, says: 'If it was the same all along.', of: ['yes_no'] },
  brier_score: { name: 'Brier score', group: 'close', unit: 'probability', says: 'The average squared miss, from 0 to 1.', of: ['yes_no'] },
  brier_score_usual: { name: 'Brier score of the usual share', group: 'close', unit: 'probability', says: 'The same for the usual share.', of: ['yes_no'] },
  brier_skill: { name: 'Brier skill', group: 'close', unit: 'ratio', signed: true, says: 'Against the usual share. 0 is the same, 1 is no miss.', of: ['yes_no'] },
  root_brier_score: { name: 'Root of the Brier score', group: 'close', unit: 'points of chance', says: 'The number used above, in points of chance.', of: ['yes_no'] },
  log_loss: { name: 'Log loss', group: 'close', unit: 'probability', says: 'Punishes a wrong answer said with a chance near 0 or 100.', of: ['yes_no'] },
  roc_auc: { name: 'ROC AUC', group: 'apart', unit: 'ratio', says: 'How often a case where it came was given a higher chance than one where it did not. 0.50 is chance alone.', of: ['yes_no'] },
  accuracy: { name: 'Accuracy at 50', group: 'apart', unit: 'probability', says: 'Share of right answers if 50 or more is a yes.', of: ['yes_no'] },
  accuracy_always_no: { name: 'Accuracy of “always no”', group: 'apart', unit: 'probability', says: 'The same for an answer that is always no.', of: ['yes_no'] },
  calibration_gap: { name: 'Calibration gap', group: 'worth', unit: 'probability', signed: true, says: 'Average chance said minus the share that came, from 0 to 1.', of: ['yes_no'] },
  p_value: { name: 'p-value', group: 'luck', unit: 'probability', says: 'Number 1 above, from 0 to 1, with every try counted.', of: ALL },
  p_value_alone: { name: 'p-value, this try by itself', group: 'luck', unit: 'probability', says: 'The same without the other tries.', of: ALL },
  interval_low: { name: '95% interval, low', group: 'luck', unit: 'own', signed: true, says: 'Number 2 above, with every try counted.', of: ALL },
  interval_high: { name: '95% interval, high', group: 'luck', unit: 'own', signed: true, says: 'Number 2 above, with every try counted.', of: ALL },
  interval_alone_low: { name: '95% interval, low, this try by itself', group: 'luck', unit: 'own', signed: true, says: 'The same without the other tries.', of: ALL },
  interval_alone_high: { name: '95% interval, high, this try by itself', group: 'luck', unit: 'own', signed: true, says: 'The same without the other tries.', of: ALL },
  effective_n: { name: 'Effective n', group: { link: 'luck', after: 'luck', number: 'luck', yes_no: 'worth' }, unit: 'index', says: 'What the cases are worth, because neighbours repeat each other.', of: ALL },
  trials: { name: 'Trials', group: { link: 'luck', after: 'luck', number: 'luck', yes_no: 'worth' }, unit: 'count', says: 'Tries that the p-value counts.', of: ALL },
}
export const technicalGroup = (key: TechnicalKey, type: AnswerType): TechnicalGroup => {
  const { group } = TECHNICAL_WORDS[key]
  return typeof group === 'string' ? group : group[type] ?? 'luck'
}
/** A way of learning, by the engine's own name. */
export const LEARNER_WORDS: Readonly<Record<string, string>> = { ridge: 'Ridge regression', logit: 'Logistic regression', gbm: 'Gradient boosting', forest: 'Random forest', svm: 'Support vector machine', knn: 'k-nearest neighbours' }

/* ---------- stops, refusals, failures ---------- */

export const STOP_TITLES: Codes<typeof read.STOP_KINDS> = { not_held: 'We do not have the data', no_right: 'We may not use it', cannot_be_calculated: 'It cannot be calculated' }
const fact = (stop: Stop, key: string): number | null => (typeof stop.facts[key] === 'number' ? (stop.facts[key] as number) : null)
const dayFact = (stop: Stop, key: string): string | null => (typeof stop.facts[key] === 'string' ? rowDay(stop.facts[key] as string, 'day') : null)
const haveNeed = (stop: Stop, what: string): string => {
  const have = fact(stop, 'have')
  const need = fact(stop, 'need')
  return have !== null && need !== null ? `${what}: ${count(have)}. Needed: ${count(need)}.` : `${what}: not enough.`
}
/** One sentence for each code of a stop, with the counts of its cause. */
export const STOP_WORDS: Readonly<Record<(typeof read.STOP_CODES)[number], (stop: Stop) => string>> = {
  no_such_measure: () => 'No measure of it on file. It opens when a source is brought.',
  no_such_thing: () => 'This measure does not cover that thing.',
  no_value_in_time: (s) => { const [a, b] = [dayFact(s, 'first'), dayFact(s, 'last')]; return a && b ? `No value in the time asked for. On file: ${a} to ${b}.` : 'No value in the time asked for.' },
  no_rate_of_exchange: () => 'No exchange rate to that currency on file.',
  no_tie: () => 'Nothing on file says which of these belong together.',
  level_not_held: () => 'Only its changes are on file, not its level.',
  no_right_to_model: () => 'Its source lets us show it, not calculate with it.',
  no_right_to_show: () => 'Its source does not let us show it.',
  too_few_cases: (s) => haveNeed(s, 'Cases'),
  does_not_vary: () => 'One of the two is the same in every case.',
  no_case_with: () => 'It never happened in this time.',
  no_case_without: () => 'It happened in every case, so there is nothing to compare with.',
  nothing_to_learn_from: (s) => haveNeed(s, 'Cases to learn from'),
  nothing_left_to_judge: (s) => haveNeed(s, 'Cases to judge'),
  nothing_to_order: (s) => haveNeed(s, 'Things to put in order'),
  not_bought_or_sold: () => 'It cannot be bought or sold.',
  does_not_fit: () => 'It needs more memory than one run may use.',
}
export const REFUSAL_WORDS: Codes<typeof read.REFUSALS> = {
  not_a_question: 'That change does not make a question. The question stays as it was.', looks_ahead: 'That change would read a value before it was out. The question stays as it was.',
  out_of_range: 'That value is outside its limits. The question stays as it was.', too_deep: 'That makes the question too long. The question stays as it was.', too_large: 'The question is too large. It stays as it was.',
}
export const FAILURE_WORDS: Codes<typeof read.FAILURES> = { question_memory_limit: 'It needed more memory than one run may use.', question_time_limit: 'The time ended before the answer.', question_refused: 'The engine could not read the question.' }
export const failureWord = (code: string): string => (FAILURE_WORDS as Readonly<Record<string, string>>)[code] ?? 'The run stopped before the answer.'
export const UNAVAILABLE_WORDS: Codes<typeof read.UNAVAILABLE> = {
  stopped: 'It did not run', open_a_version: 'Open one try', counting: COUNTING, files_expired: 'Files removed', no_new_value: 'No recent value', source_withdrawn: 'Source withdrawn', old_run: MISSING_REASON.notRecorded,
  of_the_owner: 'Only its owner sees it', fewer_than_9_rows: 'Under 9 cases', too_few_for_luck: 'Too few cases', not_calculated: MISSING_REASON.notCalculated,
}
export const unavailableWord = (answer: Pick<Answer, 'unavailable'>, field: string): string => {
  const code = answer.unavailable[field] ?? answer.unavailable[field.split('.')[0]]
  return code ? UNAVAILABLE_WORDS[code] : MISSING_REASON.notCalculated
}
export const COUNT_WORDS: Codes<typeof read.COUNT_WHY> = { counting_is_down: 'The count is not answering. You can run it without it.', too_long: 'It takes too long to count before a run. You can run it without it.', reader: 'Your role reads and does not count. An earlier count would show here.' }
export const LEFT_BEHIND_WORDS: Codes<typeof read.LEFT_BEHIND> = { only_shares: 'Only shares can be bought there', chosen_on_the_form: 'You choose it again there', not_in_this_form: 'Not part of that page' }
export const FILE_WORDS: Readonly<Record<string, string>> = { 'question.json': 'The question as it ran', 'answer.json': 'The answer', 'cases.ndjson': 'Every case', 'series.ndjson': 'The series' }
export const RUN_STATE_WORDS: Codes<typeof read.ROW_STATES> = { queued: 'Waiting', running: 'Running', finished: 'Finished', stopped: 'Stopped', failed: 'Failed', cancelled: 'Cancelled' }
export const STEP_WORDS = { year: 'years', version: 'tries', measure: 'measures' } as const
export const ORDER_WORDS: Codes<typeof read.ORDERS> = { as_asked: 'As asked', luck: 'Least luck first', value: 'Furthest from zero' }
export const FINAL_TEST_WORDS: Readonly<Record<FinalTestRead['state'], string>> = { none_kept: 'None run', not_run: 'Not run yet', running: 'Running', finished: 'Run', stopped: 'Stopped', failed: 'Failed' }

/** What went wrong when a run or a final test was asked for, by the server's code. */
export const ASK_ERRORS: Readonly<Record<string, string>> = {
  quota_exhausted: 'You do not have enough coins.', internal_cap_exhausted: 'The team’s coins for this period are used.', storage_held_by_runs: 'Your other runs hold all of your space. Wait for one to end.', storage_quota_exhausted: 'Your space is full. Delete a run first.',
  run_exceeds_storage: 'This run is larger than your space.', price_not_confirmed: 'The price changed. Look at the new one and press Run again.', key_used_for_another: 'This was already sent with another question. Press Run again.', question_time_limit: 'There are too many tries to check in one run. Ask for fewer.',
  no_frozen_data: 'The data is not ready. Try again later.', already_running: 'It is already running.', not_finished: 'The run has not finished.', none_kept: 'No months were kept apart.', stopped: 'It cannot run as it is.', research_plan_required: 'Your plan does not have the Model Lab.', read_only_role: 'Your role reads and does not run.',
  ...REFUSAL_WORDS,
}

export const priceText = (price: Pick<Price, 'amount' | 'unit'>): string => `${written(price.amount, 'ratio', { places: Number.isInteger(price.amount) ? 0 : 1 })} ${price.amount === 1 ? price.unit.one : price.unit.many}`
export const timeText = (seconds: number): string => (seconds <= 60 ? 'under 1 minute' : `up to ${count(Math.ceil(seconds / 60))} minutes`)
export const kindOf = (type: AnswerType): Kind => ({ link: 'together', after: 'after', number: 'forecast', yes_no: 'forecast', order: 'forecast', money: 'money' } as const)[type]

/* ---------- the page to ask (part of the Ask side) ---------- */

export const ASK = {
  again: 'Test again', result: 'Its answer', changeOrRun: 'Change something, or run the same again.', startOver: 'Start over', title: 'Ask', coins: 'You have',
  inQuestion: 'In your question', foundInIt: 'Found in it', notFound: 'Not found', fromExample: 'From the example. Change them.', kinds: 'What you want to know', pickKind: 'Pick a kind of question to see what will run.', answerIs: 'The answer is',
  anotherMeasure: 'Another measure of', anotherThing: 'Another thing', remove: 'Remove', inThisQuestion: 'in this question', closeList: 'Close the list',
  undo: 'Undo the change', leftOut: 'Left out', notInIt: 'What was not found is not in it. The rest stays as you wrote it.', dataChanged: 'The data changed since that run',
  separate: 'Separate periods of', events: 'Events', separateEvents: 'separate', yourTry: 'This will be your try', onThis: 'on this question', triesCounted: 'Tries the luck will count', triesInRun: 'Tries in this run', finalLater: 'Final test, later',
  time: 'Time', price: 'Price', examplePrice: 'Price, an example', anExamplePrice: 'An example price.', estimated: 'Days of publication estimated', cases: 'Cases', notCounted: 'Not counted',
  yourTries: 'Your tries on this question', tryNumber: 'Try', link: 'Link', resultColumn: 'Result', luckColumn: 'Luck, in 100',
  chosen: 'Chosen by us', seeAll: 'See all', closeAll: 'Close all', close: 'Close', severalTries: 'Try several', oneValue: 'Use one', otherLength: 'Another length', set: 'Set', noEnd: 'No limit', numbers: 'Two or more, with commas, are tries.',
  finalStep: 'The final test is a step of its own, after you see the result. Run it when you want, as often as you want. Each look is counted.',
  asked: 'Asked', askedOn: 'You asked for it on', source: 'Source', retry: 'Try again', waiting: 'Working', starting: 'Starting the run',
  money: 'Where money runs', moneyWhy: 'Money still runs on its own page and only takes shares.', moneyAgain: 'Choose these again there', moneyShares: 'Shares', moneyDays: 'Days', moneyBehind: 'What stays behind', openMoney: 'Open money page',
  allRuns: 'All runs', judged: 'judged', opening: 'Opening your question',
  enterAsks: 'Enter asks what you wrote', nothingFound: 'Nothing with that name', searching: 'Looking', addPlaceholder: 'Add a thing: a price, a rate, a country, a company', anything: 'Anything can stand beside anything.', found: 'found', toPick: 'What there is', more: 'Show more',
} as const
/** The rows of "Known before it runs" that count the cases. A question that learns judges some and learns from others. */
export const judgedWord = (rowIs: RowIs, learns: boolean): string => `${capital(rowWord(rowIs, 2))}${learns ? ' judged' : ''}`
export const learnWord = (rowIs: RowIs): string => `${capital(rowWord(rowIs, 2))} only to learn from`
export const apartWord = (rowIs: RowIs): string => `${capital(rowWord(rowIs, 2))} kept apart`
export const daysText = (first: string, last: string, rowIs: RowIs): string => (first === last ? rowDay(first, rowIs) : `${rowDay(first, rowIs)} to ${rowDay(last, rowIs)}`)
export const secondsText = (seconds: number): string => capital(timeText(seconds))

/** What the months kept apart do to the run, in the counts of the server. */
export function apartSays(facts: Pick<Facts, 'apart' | 'judged'>): readonly string[] {
  const { apart, judged } = facts
  if (!apart) return []
  const rowIs = judged?.row_is ?? 'month'
  const says = [`The newest ${rowsText(apart.rows, rowIs)} stay out of the run, from ${rowDay(apart.from, 'day')}.`]
  if (judged) says.push(`The run judges ${rowsText(judged.rows, rowIs)}, to ${rowDay(judged.last, rowIs)}.`)
  if (apart.can_be_judged !== undefined) says.push(`The final test can judge ${count(apart.can_be_judged)} today.`)
  if (apart.in_neither && apart.in_neither_first && apart.in_neither_last) says.push(`${rowsText(apart.in_neither, rowIs)}, ${daysText(apart.in_neither_first, apart.in_neither_last, rowIs)}, ${apart.in_neither === 1 ? 'is' : 'are'} in neither: the answer came after the cut.`)
  return says
}
/** With one more try, luck has one more chance. */
export const triesSay = (tries: number): string => `With ${small(tries)} tries, luck has ${small(tries)} chances to land this far. The luck number of this try counts ${tries === 2 ? 'both' : `all ${small(tries)}`}.`
/** The cause of a stop, with what it is about first when that is one word that was not found. */
export function stopSays(stop: Stop): string {
  const says = STOP_WORDS[stop.code](stop)
  const about = stop.text && stop.kind === 'not_held' ? `${capital(stop.text)}: ${says.charAt(0).toLowerCase()}${says.slice(1)}` : says
  return stop.source ? `${about} ${ASK.source}: ${stop.source.name}.` : about
}
/** The luck of a try in a table: with every try counted when that is known. */
export const inHundredOf = (luck: Readonly<{ alone_in_100: number; counted_in_100: number | null }>): string => inHundred(luck.counted_in_100 ?? luck.alone_in_100)

/* ---------- the drawings ---------- */

export const DRAWING_WORDS = {
  same: 'Same way', opposite: 'Opposite ways', miss: 'Its average miss', apart: 'Kept apart', waits: 'Not judged yet', said: 'What it said', came: 'What came', notYet: 'Not known yet',
  changeSaid: 'Change it said', changeCame: 'Change that came', average: 'The average after it', usual: 'The usual', eachTime: 'Each time', against: 'Against the simple answers', yes: 'Yes', no: 'No', alreadySo: 'Already so', saidOnAverage: 'Said on average', cases: 'Cases', group: 'Group',
} as const
export const oneDot = (rowIs: RowIs): string => `One dot, one ${rowWord(rowIs, 1)}`
export const lastYears = (shown: number, all: number): string => `The last ${count(shown)} years of ${count(all)}`
export const allYears = (all: number): string => `All ${count(all)} years`
export const missOf = (unit: Unit, rows: number, rowIs: RowIs): string => `Average miss, in ${unit === 'percent' ? '%' : unit}, ${rowsText(rows, rowIs)}`
export const chanceBin = (from: number, to: number): string => (to >= 100 ? `${drawn(from, 'in_100')} or more` : `${drawn(from, 'in_100')} to ${drawn(to, 'in_100')}`)

/* ---------- the days we estimated ---------- */

export const ESTIMATED_WORDS = {
  title: 'Days of publication we estimated', estimated: 'Day of publication estimated', known: 'Day known', which: 'Which ones, and the day we use', left: 'Left without them', keep: 'Keep', leaveOut: 'Leave out', isOut: 'Left out', notCounted: 'Not counted', measure: 'Measure', choice: 'Your choice',
} as const
export const estimatedIntro = (longestSeen: boolean): string => `The values are real. For these we do not know the day they came out, so we use a later one${longestSeen ? ': the longest wait we have seen in the same report' : ''}.`
export const waitText = (days: number, after: string | null): string => `${count(days)} working ${plural(days, 'day')} after${after ? ` the ${after}` : ''}`
export const measuresText = (n: number): string => `${count(n)} ${plural(n, 'measure')}.`
export const leaveOutText = (lines: number, all: number, rows: string): string => `Leave ${lines === all ? (all === 1 ? 'it' : 'all of them') : `${count(lines)} of them`} out and ${rows} stay.`

/* ---------- the technical numbers: what stands on one line ---------- */

export const TECHNICAL_LINES = {
  mincer: 'Mincer-Zarnowitz', interval: '95% interval', intervalAlone: '95% interval, this try by itself', intervalLink: '95% interval of that link', start: 'start', slope: 'slope', alpha: 'alpha', of: 'of', to: 'to', others: 'See them',
} as const
export const withinName = (points: number): string => `Within ${drawn(points, 'points', { places: Number.isInteger(points * 10) ? 1 : 2 })} points`
export const otherNames = (n: number): string => `${count(n)} other ${plural(n, 'name')} ${n === 1 ? 'belongs' : 'belong'} to other kinds of answer.`
