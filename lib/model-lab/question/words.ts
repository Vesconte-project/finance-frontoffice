import { MISSING_REASON } from '../../missing-value'
import { coinsAmount, count, drawn, inHundred, rowDay, scaleEnd, timesInHundred, written, type WrittenUnit } from './numbers'
import type * as read from './read'
import type { Answer, AnswerType, Ask, Compared, Facts, Files, FinalTestRead, FiveNumber, FiveNumbers, Kind, Piece, Price, QuestionRun, RowIs, SimpleAnswer, Starter, Statement, Stop, TechnicalKey, Unit } from './types'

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
  day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], quarter: ['quarter', 'quarters'], year: ['year', 'years'], event: ['event', 'events'], bunch_of_events: ['group of events', 'groups of events'], other: ['case', 'cases'],
}
export const rowWord = (rowIs: RowIs, n: number): string => ROW_WORDS[rowIs][n === 1 ? 0 : 1]
/** `332 months`. */
export const rowsText = (n: number, rowIs: RowIs): string => `${count(n)} ${rowWord(rowIs, n)}`
/** How long one row is, for rows that have no name of their own: `5 trading days`. */
export const rowLength = (of: Readonly<{ row_length?: string | null }> | null): string | null => (of?.row_length ? `One case every ${of.row_length.replace('sessions', 'trading days')}` : null)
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

/** A simple answer, by the type of question it is set against. */
const SIMPLE: Readonly<Record<SimpleAnswer, string>> = {
  compared_line: 'the line you compared it with', no_link: 'two things with no link', no_change: 'no change', usual: 'the usual change so far', halfway: 'half way between no change and the usual', again: 'the same change as last time', always_no: 'always no',
}
/** `called` is the name of a line that the person put there. No name: which one is the hardest is not counted yet. */
export function simpleWord(name: SimpleAnswer | null, type: AnswerType, called: string | null = null): string {
  if (name === null) return 'the simple answers'
  if (name === 'compared_line') return called ?? SIMPLE.compared_line
  if (name === 'usual') return type === 'yes_no' ? 'the usual share' : type === 'after' ? 'the usual' : SIMPLE.usual
  if (name === 'again') return type === 'yes_no' ? 'the same as last time' : SIMPLE.again
  return SIMPLE[name]
}
const rival = (name: SimpleAnswer | null, type: AnswerType, called: string | null = null): string => (name === 'no_change' || name === 'halfway' || name === 'always_no' ? `“${simpleWord(name, type)}”` : simpleWord(name, type, called))
export const againstWords = rival
type Against = Pick<NonNullable<Answer['against']>, 'hardest' | 'hardest_line' | 'list'>
type SimpleRow = Against['list'][number]
/** The row of the hardest simple answer. Two lines of the person have one code, so the line says which. */
export const hardestRow = (against: Readonly<{ hardest?: SimpleAnswer | null; hardest_line?: string | null; list?: Against['list'] }>): SimpleRow | null =>
  against.list?.find((one) => one.name === against.hardest && (one.line ?? null) === (against.hardest_line ?? null)) ?? null
/** The hardest simple answer in a sentence. */
export const hardestWords = (against: Against, type: AnswerType): string => rival(against.hardest, type, hardestRow(against)?.called)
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
export function rangeText(low: number, high: number, unit: Unit | null): string {
  const options = { signed: true, places: unit === 'points of chance' ? 0 : unit === 'percent' ? 1 : undefined }
  const end = (value: number) => (unit === 'percent' ? written(value, unit, options) : drawn(value, unit, options))
  return `${end(low)} to ${end(high)}`
}
/** The number of a statement with its sign: `+0.02`, `+0.05%`. */
export const gainText = (value: number, unit: Unit | null): string => (unit === 'percent' ? written(value, unit, { signed: true }) : drawn(value, unit, { signed: true }))

const RANGE_RIGHT = (n: number) => `Of 100 ranges made like this, ${drawn(n, 'in_100')} are right.`

export function fiveTitle(statement: Statement, answer: Answer): string {
  if (statement.about === 'link') return `How far to trust the link, ${gainText(statement.gain, statement.unit)}`
  if (statement.about === 'closer' && answer.against) return `How far to trust it, against ${hardestWords(answer.against, answer.type)}`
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
    return { ...base, value, says: `“${capital(simpleWord(answer.against.hardest, answer.type, hardestRow(answer.against)?.called))}” is the hardest of ${count(rivals)} simple answers to beat. Chances said without knowing get this close${plainly}.${tried}` }
  }
  if (s.about === 'closer' && answer.against) return { ...base, value, says: `A forecast that knows nothing does this well against ${hardestWords(answer.against, answer.type)}, the hardest of ${count(rivals)} simple answers to beat${tries > 1 ? `, in one of ${small(tries)} tries` : ''}.${tried}` }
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
  if (s.about === 'closer' && answer.type === 'yes_no' && answer.against) return { ...base, value, strip, says: `Points of chance closer than ${hardestWords(answer.against, answer.type)}, ${same}${all}. It was ${drawn(s.gain, s.unit)}.${byItself} ${RANGE_RIGHT(right)}` }
  if (s.about === 'closer' && answer.against) {
    const far = (v: number) => `${drawn(Math.abs(v), s.unit)} ${side(v)}`
    return { ...base, value, strip, says: `${s.unit === null ? 'Closer' : `${capital(s.unit === 'points' || s.unit === 'percent' ? 'points' : s.unit)} closer`} than ${hardestWords(answer.against, answer.type)}: from ${far(low)} to ${far(high)}, ${same}${tail}` }
  }
  return { ...base, value, strip, says: `The difference from the usual, ${same}${tail}` }
}

function next(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'next', name: FIVE_NAMES.next, strip: null } as const
  // With too few events it was not measured, and the rest of the answer stands.
  if (s.next?.state === 'measured') {
    const held = drawn(s.next.held_in_100, 'in_100')
    // For a strong link nobody measured how often there was nothing.
    if (s.next.held_when_nothing_in_100 === null) return { ...base, value: { number: held, unit: 'times in 100' }, says: `In ${count(s.next.stretches)} stretches of other real series, a link as strong as this kept its direction in the years after ${held} times in 100.` }
    const none = drawn(s.next.held_when_nothing_in_100, 'in_100')
    return { ...base, value: { number: `${held} or ${none}`, unit: 'times in 100' }, says: `In ${count(s.next.stretches)} stretches of other real series, a link kept its direction in the years after ${held} times in 100 when there was one, and ${none} when there was none.` }
  }
  const who = answer.type === 'after' ? 'For what happens after' : answer.type === 'money' ? 'For money' : 'For forecasts'
  return { ...base, value: { missing: NOT_MEASURED }, says: `${who} it opens when enough of them have met what came.` }
}

function cases(s: Statement, answer: Answer): FiveNumber {
  const base = { id: 'cases', name: FIVE_NAMES.cases, strip: null } as const
  const c = s.cases_missing
  if (!c) return { ...base, value: { missing: MISSING_REASON.notCalculated }, says: 'It takes more cases.' }
  if (c.state === 'no_gain') {
    const missed = answer.against && s.about === 'closer' ? ` It missed by ${written(Math.abs(s.gain), s.unit)} more than ${hardestWords(answer.against, answer.type)}.` : ''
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
    return { ...base, value, says: answer.type === 'yes_no' ? `Points of chance, on average, without ${best}, its best ${one}.` : `On average, against ${hardestWords(answer.against, answer.type)}, without ${best}, its best ${one}.` }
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
  out_of_sample_r2: { name: 'Out-of-sample R²', group: 'miss', unit: 'ratio', signed: true, says: 'Against the simple answer that is the hardest to beat. Below 0: its squared misses were larger.', of: ['number'] },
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
/** The server sends at most a hundred of them. */
export const eachBelow = (sent: number, of: number): string => (sent < of ? `The first ${count(sent)} are below.` : 'Each has its own line below.')
export const NOW_HEAD = { thing: 'Thing', says: 'It says', change: 'Change', until: 'For', none: 'The same day' } as const
export const LEARNER_WORDS: Readonly<Record<string, string>> = { ridge: 'Ridge regression', logit: 'Logistic regression', gbm: 'Gradient boosting', forest: 'Random forest', svm: 'Support vector machine', knn: 'k-nearest neighbours' }

/* ---------- stops, refusals, failures ---------- */

export const STOP_TITLES: Codes<typeof read.STOP_KINDS> = { not_held: 'No data for this', no_right: 'No right to use it', cannot_be_calculated: 'It cannot be calculated' }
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
export const failureWord = (code: string | null): string => (FAILURE_WORDS as Readonly<Record<string, string>>)[code ?? ''] ?? 'The run stopped before the answer.'
export const UNAVAILABLE_WORDS: Codes<typeof read.UNAVAILABLE> = {
  stopped: 'It did not run', open_a_version: 'Open one try', counting: COUNTING, files_expired: 'Files removed', no_new_value: 'No recent value', hidden_until_the_final_test: 'Hidden until the final test', source_withdrawn: 'Source withdrawn', old_run: MISSING_REASON.notRecorded,
  of_the_owner: 'Only its owner sees it', fewer_than_9_rows: 'Under 9 cases', too_few_for_luck: 'Too few cases', not_calculated: MISSING_REASON.notCalculated,
}
export const unavailableWord = (answer: Pick<Answer, 'unavailable'>, field: string): string => {
  const code = answer.unavailable[field] ?? answer.unavailable[field.split('.')[0]]
  return code ? UNAVAILABLE_WORDS[code] : MISSING_REASON.notCalculated
}
export const COUNT_WORDS: Codes<typeof read.COUNT_WHY> = { counting_is_down: 'The count is not answering. You can run it without it.', too_long: 'It takes too long to count before a run. You can run it without it.', reader: 'Your role reads and does not count. An earlier count would show here.' }
export const LEFT_BEHIND_WORDS: Codes<typeof read.LEFT_BEHIND> = { only_shares: 'Only shares can be bought there', chosen_on_the_form: 'You choose it again there', not_in_this_form: 'Not part of that page' }
/** Why some things gave nothing to an answer. */
export const UNUSED_WORDS: Codes<typeof read.UNUSED> = {
  no_case: 'No case in this time', no_value: 'No value in time', never_together: 'Never two values at the same time', one_case: 'Too few cases', does_not_vary: 'Always the same value', already_so: 'It was so already', not_held: 'Not on file', no_rate_of_exchange: 'No exchange rate on file',
}
export const FILE_WORDS: Readonly<Record<string, string>> = { 'things.ndjson': 'The things not used', 'question.json': 'The question as it ran', 'answer.json': 'The answer', 'cases.ndjson': 'Every case', 'series.ndjson': 'The series' }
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

/** The names of the lines in the small drawing. A drawing of one line is of the thing that the question looks at, which is named last. */
export const drawnNames = ({ names = [], drawing }: Starter) => (drawing && !drawing.b ? names.slice(-1) : names)

export const priceText = (price: Pick<Price, 'amount' | 'unit'>): string => `${coinsAmount(price.amount)} ${price.amount === 1 ? price.unit.one : price.unit.many}`
/** What a run with several tries costs, when it is made of more than one: `3 tries x 2 coins`. */
export const priceSum = ({ sum, versions, unit }: Pick<Price, 'sum' | 'versions' | 'unit'>): string | null =>
  sum && versions > 1 ? sum.map((row) => `${count(row.versions)} ${plural(row.versions, 'try', 'tries')} x ${priceText({ amount: row.each, unit })}`).join(' + ') : null
const minutes = (seconds: number): string => { const n = Math.max(1, Math.round(seconds / 60)); return `${count(n)} ${plural(n, 'minute')}` }
/** The warning beside Run. It is a guess, so it stops nobody. */
export function overText({ expected_seconds: expected, limit_seconds: limit, in_time: others }: NonNullable<Ask['time']>['over'] & object): string {
  const names = others.flatMap((name) => (Object.hasOwn(LEARNER_WORDS, name) ? [LEARNER_WORDS[name]] : []))
  return `It may not end in time: about ${minutes(expected)} are expected, and the limit is ${minutes(limit)}.${names.length ? ` Expected to end in time: ${names.join(', ')}.` : ''}`
}
export const timeText = (seconds: number): string => (seconds <= 60 ? 'under 1 minute' : `up to ${count(Math.ceil(seconds / 60))} minutes`)
export const kindOf = (type: AnswerType): Kind => ({ link: 'together', after: 'after', number: 'forecast', yes_no: 'forecast', order: 'forecast', money: 'money' } as const)[type]

/* ---------- the page of a result ---------- */

export const RESULT = {
  changeAlone: 'The change alone: the level it starts from is not told yet.',
  luckNotYet: 'The luck is not there yet.',
  readAgain: 'Read again',
  compare: 'Compare', keep: 'Keep', kept: 'Kept', more: 'More', share: 'Share with admins', unshare: 'Stop sharing', download: 'Download', rename: 'Rename', delete: 'Delete', seeDays: 'See the days', seeMeasures: 'See each measure', forecastSays: 'This forecast says',
  keptSaid: 'Kept.', notKept: 'No longer kept.', keepFailed: 'It was not changed. Press again.', sharedSaid: 'The other admins see it now.', unsharedSaid: 'Only you see it now.', renamed: 'Renamed.',
  link: 'The link, from −1, always opposite, to +1, always together.', wentSame: 'They went the same way.',
  usualAfter: 'The usual, after all other days.', aboveUsual: 'Had more after them than the usual.',
  shared: 'Shared by another admin. Its other tries and its final test stay with its owner.',
  liveReadsAll: 'What it says now has also learned from the months kept apart. Its record has not.',
  secondWay: 'It is measured in a second way:', secondFive: 'See its five numbers', luckAsWell: 'Luck alone does as well',
  drawing: 'The drawing', trust: 'How far to trust it',
  askedData: 'Asked for.', notATry: 'It is not counted as a try, and your coins came back.',
 
  restStays: 'The numbers of the answer stay.',
  tryAgain: 'Try again', cancel: 'Cancel', close: 'Close', save: 'Save', newName: 'Name of the question', renameTitle: 'Rename the question', renameFailed: 'The name was not saved. Press Save again.',
  filesTitle: 'Download the files', filesReading: 'Reading the files.', filesFailed: 'The files did not load.',
} as const

/** `Mar 1990 to Nov 2022`. */
export const spanText = (first: string, last: string, rowIs: RowIs): string => `${rowDay(first, rowIs)} to ${rowDay(last, rowIs)}`

/** The line under the title. */
export function underText(answer: Answer): string {
  const { period, now, changed, under, final_test: apart } = answer
  const before = changed ? `Try ${answer.try.number}. Changed: ${changed.says}. ` : answer.try.number > 1 ? `Try ${answer.try.number}. ` : ''
  if (under) return before + under
  if (!period) return before.trim()
  const rows = rowsText(period.rows, period.row_is)
  const span = spanText(period.first, period.last, period.row_is)
  if (answer.type !== 'number' && answer.type !== 'yes_no') return `${before}${capital(rows)}, ${span}.`
  const said = now && 'usual' in now ? `Said on ${rowDay(now.said, 'day')}. ${now.next && answer.type === 'number' ? `The next one comes on ${rowDay(now.next, 'day')}. ` : ''}` : ''
  const came = period.times === undefined ? '' : ` It came ${count(period.times)} ${plural(period.times, 'time')}.`
  const waits = period.waiting ? ` The last ${count(period.waiting)} wait for their answer.` : ''
  const kept = apart?.rows && apart.state !== 'none_kept' ? ` The newest ${rowsText(apart.rows, period.row_is)} are kept apart.` : ''
  return `${before}${said}${count(period.rows)} earlier answers judged, ${span}.${came}${waits}${kept}`
}

/** The big number of a chance is followed by "in 100", which the sentence of the server begins with. */
export function afterBig(says: readonly Piece[]): Readonly<{ unit: string | null; rest: readonly Piece[] }> {
  const [first, ...rest] = says
  return first && 'text' in first && first.text.startsWith('in 100 ') ? { unit: 'in 100', rest: [{ text: first.text.slice(7) }, ...rest] } : { unit: null, rest: says }
}
export const farOff = (rows: number, rowIs: RowIs): string => `How far off it was before, on average, in ${rowsText(rows, rowIs)}.`
export const farOffRival = (against: Against, type: AnswerType, rowIs: RowIs): string => `How far off ${hardestWords(against, type)} was, in the same ${rowWord(rowIs, 2)}.`
export const linkThen = (number: number, value: number, unit: Unit | null): string => `The link, from −1 to +1. In try ${number} it was ${gainText(value, unit)}.`
export const medianText = (usual: number | null, unit: Unit | null): string => `The middle one: half had more after them.${usual === null ? '' : ` Usual: ${gainText(usual, unit)}.`}`
/** The first line about the estimated days; null when no answer read one. */
export const seeThings = (of: number): string => `See all ${count(of)}`
export const estimatedText = (rows: number, of: number): string | null => (rows === 0 ? null : `${rows === of ? `All ${count(of)}` : `${count(rows)} of ${count(of)}`} answers use a day of publication we estimated.`)
export const apartQuestion = (rowIs: RowIs): string => `does it tell the ${rowWord(rowIs, 2)} apart?`
/** `under 1 time in 100`. */
export const timesUnder = (in100: number): string => `${inHundred(in100)} ${timesInHundred(in100)}`
export const dataTo = (day: string): string => `Data to ${rowDay(day, 'day')}`
export const newerData = (day: string): string => `Newer data is here, to ${rowDay(day, 'day')}.`
export const removedText = (moment: string): string => `They were removed on ${rowDay(moment, 'day')}. The numbers of the answer stay.`
export const withdrawnText = (source: string, day: string | null, values: number): string => `${source}${day ? `, ${rowDay(day, 'day')}` : ''}. This result stays. ${count(values)} values can no longer be shown or read again.`
export const stopSource = (source: NonNullable<Stop['source']>): string =>
  `${source.name}${source.values === null ? '' : `: ${count(source.values)} values`}${source.since ? ` since ${rowDay(source.since, 'day')}` : ''}.`
export const sizeText = (bytes: number): string => (bytes < 1000 ? `${count(bytes)} bytes` : bytes < 1_000_000 ? `${count(bytes / 1000)} KB` : `${drawn(bytes / 1_000_000, 'index')} MB`)

/** How much there is in a file: its size, or its lines where only all of it would tell the size. */
export const fileText = ({ bytes, rows }: Files['items'][number]): string | null => (bytes !== null ? sizeText(bytes) : rows !== null ? `${count(rows)} ${plural(rows, 'line')}` : null)

/* ---------- behind this answer ---------- */

export const PARTS = ['compared-with', 'final-test', 'periods', 'luck', 'cases', 'assumed', 'not-looked-at', 'technical', 'question'] as const
export type PartId = (typeof PARTS)[number]
export const PART_WORDS: Readonly<Record<PartId, string>> = {
  'compared-with': 'Compared with', 'final-test': 'Final test (hold-out)', periods: 'Period by period', luck: 'How the luck was counted', cases: 'Every case', assumed: 'What was assumed', 'not-looked-at': 'Not looked at', technical: 'All technical numbers', question: 'The question as it ran',
}
export const PART_TEXT = {
  count: `${PARTS.length} parts`, fewer: 'Fewer parts', moreHint: 'compared with, every case, all technical numbers', back: 'Back', nothing: 'Nothing to say',
  hardestFirst: 'The first is the hardest to beat: luck does as well as this answer against it most often.', luckIn100: 'Luck, in 100', range: 'The range', miss: 'How far off', closer: 'Closer by', usual: 'The usual', difference: 'Difference', link: 'Link', value: 'Value', period: 'Period', cases: 'Cases', sameWay: 'Same way', came: 'Came',
  luckSays: 'Neighbours repeat each other, so they are worth fewer separate cases.', bothWays: 'Both directions count, because the question did not say which one.', oneWay: 'One direction counts: closer.', yourTries: 'Your tries on this question', allTries: 'This question and its tries', 
   casesReading: 'Reading the cases.', newest: 'The newest first.', earlier: 'Older', later: 'Newer', none: 'None', faults: 'Faults found', separate: 'Separate cases', judged: 'Cases judged', tries: 'Tries counted', luckAll: 'Luck, every try counted', luckAlone: 'Luck, this try by itself', yes: 'Yes', no: 'No',
  simple: 'Simple answer', choices: 'The choices', settings: 'Settings', whole: 'The whole question, as text', made: 'Made', name: 'Its mark', definition: 'Definition', engine: 'Calculation', trust: 'Count of the luck', data: 'Data',
} as const

export const moreParts = (n: number): string => `${count(n)} more ${plural(n, 'part')}`
export const ownMiss = (miss: number, unit: Unit | null, type: AnswerType, rows: string): string => `${ownWord(type)} was ${missText(miss, unit)}, on average, in ${rows}.`
const NAMED_FIRST: Partial<Record<AnswerType, string>> = { link: 'Spearman, Pearson, p-value', after: 'Median, events, p-value', number: 'MAE, RMSE, folds', yes_no: 'Brier, ROC AUC, folds' }
const triesText = (n: number): string => `${count(n)} ${n === 1 ? 'try' : 'tries'}`
export const luckHint = (cases: number, tries: number): string => `${count(cases)} separate cases, ${triesText(tries)}`
const missText = (value: number, unit: Unit | null): string => (unit === 'points of chance' ? `${drawn(value, unit)} points off` : `${written(value, unit)} off`)
/** "All seen" says how many answers there are, and how many of them can be read here. */
export const casesWord = (answer: Answer, n: number): string => (answer.period && answer.type !== 'after' ? rowsText(n, answer.period.row_is) : `${count(n)} ${plural(n, 'case')}`)

/** What a closed part says in its row: its main number, or what is in it. */
export function partHint(id: PartId, answer: Answer): string {
  const { against, parts, trust, cases, final_test: final, question, technical, type } = answer
  switch (id) {
    case 'compared-with': {
      if (!against) return unavailableWord(answer, 'against')
      const first = hardestRow(against) ?? against.list[0]
      if (type === 'link') return `${capital(simpleWord(against.hardest, type))}: 0`
      if (type === 'after') return first?.value == null ? capital(simpleWord(against.hardest, type)) : `${capital(simpleWord(first.name, type, first.called))}: ${gainText(first.value, against.unit)}`
      const many = `${count(against.list.length)} simple ${plural(against.list.length, 'answer')}`
      return type === 'yes_no' && first?.miss != null ? `${many}, ${simpleWord(first.name, type, first.called)} ${missText(first.miss, against.unit)}` : many
    }
    case 'final-test': {
      if (!final) return unavailableWord(answer, 'final_test')
      if (final.state === 'not_run' && final.length) return `${final.length} kept apart, not opened`
      return FINAL_TEST_WORDS[final.state]
    }
    case 'periods':
      if (!parts) return unavailableWord(answer, 'parts')
      if (parts.closer_in !== null && against) return `Closer than ${hardestWords(against, type)} in ${count(parts.closer_in)} of ${count(parts.of)} stretches`
      return `${parts.list.map((p) => p.value === null ? MISSING_REASON.notCalculated.toLowerCase() : gainText(p.value, answer.shown ? answer.shown.unit : 'link')).join(', ')} in ${small(parts.list.length)} stretches`
    case 'luck': {
      const luck = trust?.statements[0]?.luck
      return luck ? luckHint(luck.cases, luck.tries) : trust?.state === 'counting' ? COUNTING : unavailableWord(answer, 'trust')
    }
    case 'cases':
      return cases ? `${casesWord(answer, cases.rows)}${type === 'number' || type === 'yes_no' ? ', said and came' : ''}` : unavailableWord(answer, 'cases')
    case 'assumed':
      return answer.assumed.map((x) => x.says).join(', ') || (answer.unavailable.estimated ? unavailableWord(answer, 'estimated') : PART_TEXT.nothing)
    case 'not-looked-at':
      return answer.not_looked_at.map((x) => x.says).join(', ') || (answer.unavailable.question ? unavailableWord(answer, 'question') : PART_TEXT.nothing)
    case 'technical': {
      if (!technical) return unavailableWord(answer, 'technical')
      const more = Object.values(technical).filter((v) => v !== null).length - 3
      return more > 0 ? `${NAMED_FIRST[type] ?? ''} and ${count(more)} more` : 'Spearman'
    }
    case 'question':
      return question?.choices ? `${count(question.choices.count)} choices by us, ${count(question.choices.settings)} settings` : question ? 'In full' : unavailableWord(answer, 'question')
  }
}
export const stretchesText = (closer: number, of: number, against: Against, type: AnswerType): string => `Closer than ${hardestWords(against, type)} in ${count(closer)} of ${count(of)} stretches of equal years.`
export const casesRead = (from: number, to: number, of: number): string => `${count(from)} to ${count(to)} of ${count(of)}`
export const casesWritten = (written: number, rows: number): string => `The newest ${count(written)} of ${count(rows)} can be read here.`
export const COUNTED_WORDS = {
  left_out: 'Left out: a value was missing', left_out_by_choice: 'Left out by your choice', in_neither_part: 'In neither part', estimated: 'With an estimated day', list_of_today: 'From a list of today', values: 'values',
} as const

/* ---------- a run on its way ---------- */

export const RUN_TITLES: Readonly<Record<QuestionRun['state'], string>> = { queued: 'Waiting to start', running: 'Running', completed: 'The answer is being saved', failed: 'The run failed', cancelled: 'The run ended early' }
export const RUN_TEXT = {
  inPart: 'It ended in part', stop: 'Stop', stopping: 'Stopping', stopFailed: 'It did not stop. Press Stop again.', price: 'Price', charged: 'Charged', cameBack: 'All of it came back.', partBack: 'The rest came back.',
  canClose: 'You can close this page. The answer will be in Runs.', noAnswer: 'No answer was saved.', byYou: 'It was stopped before the answer.', starts: 'It starts in', stages: 'Steps of the run', stalled: 'The last read did not arrive. It is read again by itself.', ended: 'Your session ended. Sign in to follow it.', backToAnswer: 'Back to the answer', finalTest: 'Final test (hold-out)', next: 'next', nextSays: 'It is the next one to start.',
} as const
export const STAGE_STATE = { done: 'Done', now: 'Now', later: 'Not started', failed: 'Stopped here', stopped: 'Not run', skipped: 'Reused' } as const
export const runsBefore = (n: number): string => (n === 1 ? 'run before yours' : 'runs before yours')
export const versionsText = (versions: Readonly<{ ran: number; stopped: number; not_run: number }>): string =>
  [`${count(versions.ran)} ${plural(versions.ran, 'try', 'tries')} ran.`, versions.stopped ? `${count(versions.stopped)} stopped.` : '', versions.not_run ? `${count(versions.not_run)} did not run.` : ''].filter(Boolean).join(' ')

/* ---------- tries, side by side ---------- */

/** The head of the column with what a try gave. */
export const missWord = (unit: Unit | null): string => (unit === 'link' ? 'Link' : unit === 'percent' ? 'Difference, in %' : unit === 'points of chance' ? 'Miss, in points of chance' : unit === 'points' ? 'Miss, in points' : 'Result')
/** `tries` is how many the luck counts, by the server. It can be another number than the lines of the table: null then, and no number is written. */
export const countedHead = (tries: number | null): string => (tries === null ? 'Luck, every try counted' : `Luck, ${tries === 2 ? 'both' : `all ${count(tries)}`} counted`)
export const triesNote = (unit: Unit | null, tries: number | null): string => {
  const what = unit === 'link' ? 'how often two things with no link end at least this far from zero' : 'how often luck alone does at least as well'
  const many = tries === null || tries > 1
  return `Luck, in 100: ${what}, in one try${many ? (tries === null ? ', and with every try counted' : `, and in the best of ${small(tries)}`) : ''}.${many ? ' Each earlier try is counted again too.' : ''}`
}
/** What stands beside the number furthest from zero in one run with several tries. */
export const furthestText = (says: string, unit: Unit | null): string => (unit === 'link' ? `is the link furthest from zero, ${says}.` : `is the result furthest from zero, ${says}.`)
export const furthestLuck = (tries: number, in100: number, unit: Unit | null): string =>
  unit === 'link' ? `Among ${count(tries)} tries with no link at all, the furthest is this far or farther ${inHundred(in100)} ${timesInHundred(in100)}.` : `Among ${count(tries)} tries that know nothing, the furthest is this far or farther ${inHundred(in100)} ${timesInHundred(in100)}.`
/** How many of a long list luck gives by itself. */
export const underOneText = (list: NonNullable<Answer['list']>): string | null => {
  const { under_one: u, ran } = list
  if (!u) return null
  return `Luck alone gives 1 time in 100 or less to ${count(u.seen)} of the ${count(ran)}, each by itself. In a list like this with nothing true in it, luck gives ${count(u.by_luck_low)} to ${count(u.by_luck_high)}, 90 times in 100.`
}
export const furthestByLuckText = (list: NonNullable<Answer['list']>): string | null => {
  const f = list.furthest_by_luck
  return f ? `With nothing true in it, the furthest usually lands ${drawn(f.usual, f.unit)} from zero, and ${drawn(f.one_in_twenty, f.unit)} or farther 1 time in 20.` : null
}
/* ---------- the page to ask (part of the Ask side) ---------- */

export const ASK = {
  again: 'Test again', result: 'Its answer', changeOrRun: 'Change something, or run the same again.', startOver: 'Start over', title: 'Ask', coins: 'You have',
  inQuestion: 'In your question', foundInIt: 'Found in it', notFound: 'Not found', fromExample: 'From the example. Change them.', kinds: 'What you want to know', pickKind: 'Pick a kind of question to see what will run.', answerIs: 'The answer is',
  anotherMeasure: 'Another measure of', anotherThing: 'Another thing', remove: 'Remove', inThisQuestion: 'in this question', closeList: 'Close the list',
  undo: 'Undo the change', leftOut: 'Left out', notInIt: 'What was not found is not in it. The rest stays as you wrote it.', dataChanged: 'The data changed since that run',
  separate: 'Separate periods of', events: 'Events', separateEvents: 'separate', yourTry: 'This will be your try', onThis: 'on this question', triesCounted: 'Tries the luck will count', triesInRun: 'Tries in this run', finalLater: 'Final test, later',
  time: 'Time', price: 'Price', examplePrice: 'Price, an example', example: 'an example price', anExamplePrice: 'An example price.', estimated: 'Days of publication estimated', cases: 'Cases', notCounted: 'Not counted',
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

/** What the months kept apart do to the run, in the counts of the server. */
export function apartSays(facts: Pick<Facts, 'apart' | 'judged'>): readonly string[] {
  const { apart, judged } = facts
  if (!apart) return []
  const rowIs = judged?.row_is ?? 'month'
  const says = [`The newest ${apart.rows === null ? apart.length : rowsText(apart.rows, rowIs)} stay out of the run${apart.from ? `, from ${rowDay(apart.from, 'day')}` : ''}.`]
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
  noLevel: 'The level on each day is not known, so there is no line to draw. Each case is in “Every case”.', manyThings: 'This answer is about more than one thing, so one line cannot show it. Each case is in “Every case”.', until: 'For', ownDay: 'The same day',
  noCurrency: 'Money whose currency is not known, or in more than one.',
} as const
export const oneDot = (rowIs: RowIs): string => `One dot, one ${rowWord(rowIs, 1)}`
export const lastYears = (shown: number, all: number): string => `The last ${count(shown)} years of ${count(all)}`
export const allYears = (all: number): string => `All ${count(all)} years`
export const missOf = (unit: Unit | null, rows: number, rowIs: RowIs): string => `Average miss, ${unit === null ? '' : `in ${unit === 'percent' ? '%' : unit}, `}${rowsText(rows, rowIs)}`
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

/* ---------- two answers side by side ---------- */

export const COMPARE = {
  title: 'The difference', reading: 'Reading the difference.', counting: 'It is being counted, with every try on both.', failed: 'The difference did not load.', oneTry: 'A run here has several tries. Open one of them, and compare that one.',
  notThere: 'There is no difference to show: one of the two is the answer of somebody else, or a run of the older form.', almostSame: 'Both forecasts missed by almost the same, on average.',
  luck: 'Luck, every try counted', range: 'The range', same: 'Both forecasts missed by the same, on average.',
} as const
export const NO_DIFFERENCE_WORDS: Codes<typeof read.NO_DIFFERENCE> = {
  another_kind: 'They are two kinds of answer, so there is no difference between them.', kind_without_difference: 'This kind of answer has no one number to set apart.', another_outcome: 'The two are not about the same thing in the same unit, so there is no difference.',
  no_day_in_common: 'They have no day in common, so there is no difference.', cannot_be_worked_out: 'The difference cannot be calculated on the days that both have.',
}
/** What stands in the place of a difference that did not come: why there is none, or that it can be read again. */
export function noDifferenceText(error: Readonly<{ code: string; reason: string | null }>): string {
  if (error.reason !== null && Object.hasOwn(UNAVAILABLE_WORDS, error.reason)) return `There is no difference with an answer that is not whole: ${UNAVAILABLE_WORDS[error.reason as keyof typeof UNAVAILABLE_WORDS].toLowerCase()}.`
  return error.code === 'invalid' ? COMPARE.oneTry : error.code === 'not-found' ? COMPARE.notThere : COMPARE.failed
}
/** An amount of the difference. Two misses in % are apart by points. */
const apartText = (value: number, unit: Unit | null, signed = false): string => {
  const as = unit === 'percent' ? 'points' : unit
  return signed ? gainText(value, as) : written(Math.abs(value), as)
}
/** The difference in one sentence, with the names of the sides, and the days that both have. */
export function comparedText({ common, difference }: Compared, [first, second]: readonly [string, string], rowIs: RowIs): Readonly<{ says: string; on: string | null }> | null {
  if (!difference) return null
  const { value, unit, closer } = difference
  const on = common && common.first && common.last ? `On the ${rowsText(common.rows, rowIs)} that both have, ${rowDay(common.first, rowIs)} to ${rowDay(common.last, rowIs)}.` : null
  if (unit === 'link') return { says: `The link of “${first}” less the link of “${second}” is ${gainText(value, unit)}.`, on }
  if (!closer) return { says: COMPARE.same, on }
  const much = apartText(value, unit)
  // What is written as zero names nobody as the closer one.
  if (!/[1-9]/.test(much)) return { says: COMPARE.almostSame, on }
  const [better, worse] = closer === 'one' ? [first, second] : [second, first]
  return { says: `“${better}” missed by ${much} less than “${worse}”, on average.`, on }
}
export const comparedLuck = ({ luck }: NonNullable<Compared['statement']>): string | null =>
  luck && `Two answers with nothing between them end this far apart, or farther, ${timesUnder(luck.counted_in_100)}. ${capital(triesText(luck.tries))} on both ${luck.tries === 1 ? 'is' : 'are'} counted.`
/** The range says itself what is taken from what: the sentence above it can name the sides in the other order. */
export const comparedRange = ({ range, unit }: NonNullable<Compared['statement']>, [first, second]: readonly [string, string]): string | null => {
  if (!range) return null
  const of = unit === 'link' ? 'link' : 'miss'
  return `The ${of} of “${first}” less the ${of} of “${second}”: ${apartText(range.counted.low, unit, true)} to ${apartText(range.counted.high, unit, true)}. ${RANGE_RIGHT(range.right_in_100)}`
}
