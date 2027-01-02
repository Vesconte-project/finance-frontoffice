import { bool, day, either, kept, list, mapOf, moment, nothing, num, obj, oneOf, orNull, pair, record, refuse, str, uuid, type Of, type Read } from './shape'

/** The closed codes of the contract. `words.ts` has the words of each one. */
export const KINDS = ['together', 'first', 'after', 'forecast', 'money'] as const
export const TYPES = ['link', 'after', 'number', 'yes_no', 'order', 'money'] as const
export const ANSWERS_AS = ['number', 'yes_no', 'order'] as const
export const ROLES = ['about', 'reads', 'only_when', 'compared_with', 'groups'] as const
export const ROWS = ['day', 'week', 'month', 'quarter', 'year', 'event', 'bunch_of_events', 'other'] as const
/** A currency is any code of three capital letters: the data has more of them than a list here could follow. */
export type Currency = Uppercase<string>
const currency: Read<Currency> = (v, at) => (typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? (v as Currency) : refuse(at, 'not a currency'))
export const UNITS = ['percent', 'points', 'points of chance', 'in_100', 'link', 'index'] as const
export const SENTENCE_UNITS = [...UNITS, 'month', 'times', 'working days'] as const
export const COLUMN_UNITS = [...UNITS, 'day', 'month', 'text', 'yes_no'] as const
/** `compared_line` is a line that the person put there: its `called` is its name. */
export const SIMPLE_ANSWERS = ['compared_line', 'no_link', 'no_change', 'usual', 'halfway', 'again', 'always_no'] as const
export const ABOUT = ['link', 'more_than_usual', 'closer', 'tells_apart', 'in_order', 'earns_more'] as const
/** Why two answers have no difference. */
export const NO_DIFFERENCE = ['another_kind', 'kind_without_difference', 'another_outcome', 'no_day_in_common', 'cannot_be_worked_out'] as const
export const STOP_KINDS = ['not_held', 'no_right', 'cannot_be_calculated'] as const
export const STOP_CODES = [
  'no_such_measure', 'no_such_thing', 'no_value_in_time', 'no_rate_of_exchange', 'no_tie', 'level_not_held',
  'no_right_to_model', 'no_right_to_show',
  'too_few_cases', 'does_not_vary', 'no_case_with', 'no_case_without', 'nothing_to_learn_from', 'nothing_left_to_judge', 'nothing_to_order', 'not_bought_or_sold', 'does_not_fit',
] as const
export const REFUSALS = ['not_a_question', 'looks_ahead', 'out_of_range', 'too_deep', 'too_large'] as const
export const UNAVAILABLE = ['stopped', 'open_a_version', 'counting', 'files_expired', 'no_new_value', 'hidden_until_the_final_test', 'source_withdrawn', 'old_run', 'of_the_owner', 'fewer_than_9_rows', 'too_few_for_luck', 'not_calculated'] as const
export const FAILURES = ['question_memory_limit', 'question_time_limit', 'question_refused'] as const
export const CAN = ['keep', 'test_again', 'download', 'rename', 'delete', 'share', 'final_test'] as const
export const ASSUMED = ['estimated_days', 'later_corrections', 'dividends_counted_in', 'ties_of_today'] as const
export const NOT_LOOKED_AT = ['what_causes_what', 'what_causes_it', 'other_things_of_the_kind', 'news_of_the_day', 'other_countries'] as const
export const ASK_NEXT = ['does_one_move_first', 'the_other_first', 'do_they_move_together', 'what_happens_after', 'forecast_it', 'buy_and_sell_by_it', 'use_it_inside', 'another_thing'] as const
export const CHOICES = ['judged_against', 'cases', 'values', 'reads', 'learns_from', 'learner', 'apart', 'expects', 'money'] as const
export const COUNT_WHY = ['counting_is_down', 'too_long', 'reader'] as const
export const LEFT_BEHIND = ['only_shares', 'chosen_on_the_form', 'not_in_this_form'] as const
export const EXTRAS = ['without_estimated_values', 'estimated_day_moved', 'without_rows_already_so'] as const
export const EXTRA_STATES = ['counted', 'no_row_stays', 'same_whatever_the_day', 'not_calculated'] as const
export const ROW_STATES = ['queued', 'running', 'finished', 'stopped', 'failed', 'cancelled'] as const
export const ORDERS = ['as_asked', 'luck', 'value'] as const
export const MOVES = {
  starter: ['starter', 'concept', 'thing', 'detail'], add: ['concept', 'thing', 'detail', 'role'], remove: ['line'], role: ['line', 'role'],
  measure: ['line', 'concept', 'thing', 'detail'], other_thing: ['line', 'thing'], kind: ['kind', 'first', 'steps', 'event', 'of'], answer: ['as'],
  set: ['path', 'value'], leave_out: ['line'], keep_in: ['line'], said: ['text'], drop_text: ['text'], swap: [], use_inside: [],
} as const

/** A change that the server makes. The site sends it back as it came. */
export type Move = Readonly<{ do: keyof typeof MOVES } & Record<string, unknown>>
export const move: Read<Move> = (v, at) => {
  const from = record(v, at)
  const fields: readonly string[] = MOVES[from.do as keyof typeof MOVES] ?? refuse(at, `not a known move: ${String(from.do)}`)
  for (const key of Object.keys(from)) if (key !== 'do' && !fields.includes(key)) refuse(`${at}.${key}`, 'not in the contract')
  return from as Move
}
const moves = list(move)
/** Null: money whose currency is not known, or in more than one. */
const unit = orNull(either(currency, oneOf(UNITS)))
const columnUnit = orNull(either(currency, oneOf(COLUMN_UNITS)))
const detail = mapOf(str)
const data = obj({ name: str, to: day })
const priceUnit = obj({ one: str, many: str })
/** `each` is null when the tries cost different amounts: `sum` has one row for each amount. */
const price = obj(
  { amount: num, each: orNull(num), versions: num, unit: priceUnit, fixed: bool, pricing_version: str, provisional: bool },
  { sum: orNull(list(obj({ versions: num, up_to_things: orNull(num), price: num, heavy: orNull(num), mixes: orNull(num), months_kept_apart: orNull(num), final_test: orNull(num), each: num, amount: num }))) }
)
/** `over` is there when it is expected to need more time than there is. It is a guess: it warns, and never blocks. */
const time = obj({ at_most_seconds: num, measured: bool }, { over: orNull(obj({ expected_seconds: num, limit_seconds: num, in_time: list(str) })) })
/** Null: the engine while a run goes on or after its files went, and all of it for a run of before. */
const made = obj({ definition: orNull(str), engine: orNull(str), trust: orNull(str) })
const from = either(obj({ starter: str }), obj({ test_id: uuid, version: num }, { short_name: orNull(str) }))
const lowHigh = obj({ low: num, high: num })

/** A sentence with a name in it. The site writes its numbers and its days (`numbers.ts`). */
const piece = either(obj({ text: str }), either(obj({ number: num, unit: either(currency, oneOf(SENTENCE_UNITS)) }), obj({ day })))
export const sentence = list(piece)

export const stop = obj({
  kind: oneOf(STOP_KINDS), code: oneOf(STOP_CODES), found_by: oneOf(['words', 'facts', 'count', 'run']), line: orNull(str), text: orNull(str),
  names: mapOf(str), facts: mapOf(kept), source: orNull(obj({ name: str, covers: oneOf(['showing_only', 'nothing_here']), since: orNull(day), values: orNull(num) })),
  asked_for: orNull(day), offers: list(obj({ do: oneOf(['ask_for_data', 'run_without', 'change']), says: str, moves })),
})

const measuresEstimated = list(obj({
  line: str, name: str, values: num, estimated: num, last_estimated: orNull(day),
  wait: obj({ working_days: orNull(num), after: oneOf(['value_day', 'period_end']), longest_seen: bool }, { period: orNull(str) }),
  rows_left_without: orNull(num), kept: bool, years: list(obj({ year: num, estimated: num, known: num })),
}))
const several = orNull(obj({ lines: list(str), rows_left_without: num }))
const estimatedBefore = obj({ measures: measuresEstimated, several, note: orNull(str), corrected: orNull(str) }, { rows_with: orNull(num) })
const estimatedAfter = obj({ rows_with: num, of: num, measures: measuresEstimated, several, note: orNull(str), corrected: orNull(str) })
/** `row_length` is there for `other` alone: how long one row is, `5 sessions`. */
const rowIs = oneOf(ROWS)
const ROW_LENGTH = { row_length: orNull(str) }
const seenBefore = obj({ rows: num, of: num })

const FACTS = {
  state: oneOf(['counting', 'counted', 'not_counted']), why: orNull(oneOf(COUNT_WHY)), count_id: orNull(uuid),
  judged: orNull(obj({ rows: num, row_is: rowIs, first: day, last: day }, ROW_LENGTH)), to_learn: orNull(obj({ rows: num, first: day, last: day }, { row_is: rowIs, ...ROW_LENGTH })),
  separate: orNull(obj({ count: num, each: str })), events: orNull(obj({ count: num, separate: num })),
  apart: orNull(obj({ length: str, rows: orNull(num), from: orNull(day), price, time }, { can_be_judged: num, in_neither: num, in_neither_first: orNull(day), in_neither_last: orNull(day), seen_before: seenBefore })),
  estimated: estimatedBefore,
}
export const readFacts = obj(FACTS)
/** `GET /counts/{count_id}`. */
export const readCount = obj(FACTS, { stop: orNull(stop) })

const luckShort = obj({ alone_in_100: num, counted_in_100: orNull(num) })
const main = obj({ value: num, unit })
const triesTable = {
  columns: list(str),
  rows: list(obj({ number: num, test_id: orNull(uuid), run_id: orNull(uuid), version: orNull(num), state: oneOf([...ROW_STATES, 'not_run']), at: orNull(moment), values: list(str), shown: orNull(main), luck: orNull(luckShort) })),
}

const option = obj({ value: kept, says: str })
const setting = obj({ path: str, name: str, kind: oneOf(['one', 'many', 'length', 'day', 'number', 'stretch']), value: kept, options: list(option), suggested: list(option) })
const choices = obj({ count: num, settings: num, list: list(obj({ number: num, key: oneOf(CHOICES), name: str, says: str, note: orNull(str), settings: list(setting) })) })
const says = list(list(obj({ text: str, choice: orNull(num), line: orNull(str), change: orNull(num) })))

/** One row of `GET /questions`. */
const questionRow = obj({
  question_id: uuid, test_id: uuid, run_id: orNull(uuid), title: str, short_name: str, type: oneOf(TYPES), type_says: str, state: oneOf(ROW_STATES), at: moment, tries: num,
  counted: orNull(obj({ rows: num, row_is: rowIs, judged: bool }, ROW_LENGTH)), data_to: orNull(day), kept: bool, shared: bool, shared_by: orNull(str), opens: oneOf(['question', 'money_report']),
})
export const readQuestions = obj({ items: list(questionRow), next_cursor: orNull(str), total: num })

const newest = orNull(obj({ day, value: num, unit }))
const smallDrawing = obj({ kind: oneOf(['pairs', 'line']), day: list(day), newest }, { a: list(num), b: list(num), value: list(num), events: list(day) })
const starter = obj(
  { starter: str, title: str, kind: oneOf(KINDS), moves },
  { names: list(str), first_year: num, last_year: num, drawing: orNull(smallDrawing), counted: orNull(obj({ rows: num, row_is: rowIs, judged: bool, says: str }, ROW_LENGTH)) }
)
/** The kinds that can be asked: one that cannot is not in the list. */
const KINDS_TO_ASK = list(obj({ kind: oneOf(KINDS), opens: oneOf(['here', 'money_form']) }))
/** `GET /ask`: the page before a question. */
export const readAskStart = obj({
  data, kinds: KINDS_TO_ASK, begin_with: list(obj({ name: str, group: str, moves })), starters: list(starter), last: list(questionRow),
})
/** `GET /ask` for one thing: "Explore this". */
export const readExplore = obj({ data, concept: str, measure: str, thing: str, detail, name: str, starters: list(starter) })

/** `POST /ask`. */
export const readAsk = obj({
  kinds: KINDS_TO_ASK, question: orNull(kept), name: orNull(str), title: orNull(str), from: orNull(from), dropped: list(str), kind: orNull(oneOf(KINDS)), answer_as: orNull(oneOf(ANSWERS_AS)),
  answers: list(obj({ as: oneOf(ANSWERS_AS), says: str })),
  parts: list(obj({ line: str, role: oneOf(ROLES), name: str, how: orNull(str), group: orNull(str), from: oneOf(['person', 'example']), settings: list(setting) }, { concept: orNull(str), thing: orNull(str), detail: orNull(detail) })),
  found: list(obj({ text: str, line: orNull(str), others: list(obj({ name: str, moves })) })), not_found: list(obj({ text: str, asked_for: orNull(day) })),
  changes: list(obj({ why: oneOf(['by_you', 'facts_changed']), path: str, name: str, was: str, now: str, undo: moves })),
  says, choices: orNull(choices), facts: orNull(readFacts),
  tries: obj({ this: num, luck_counts: num, ...triesTable }), price: orNull(price), time: orNull(time), stop: orNull(stop),
  refusal: orNull(obj({ code: oneOf(REFUSALS), where: orNull(str), line: orNull(str), by_move: orNull(num) })),
  hand_over: orNull(obj({ opens: oneOf(['money_form']), title: str, symbols: list(str), first_day: orNull(day), last_day: orNull(day), left_behind: list(obj({ line: str, name: str, why: oneOf(LEFT_BEHIND) })) })),
  made, data,
}, { question_id: orNull(uuid) })

/** `GET /measures`. */
export const readMeasures = obj({
  data, total: num, next_cursor: orNull(str),
  items: list(obj({
    concept: str, measure: str, thing: str, detail, group: str, name: str, of: str, every: orNull(str), unit: unit, values: num, told: num, first: day, last: day, estimated: num,
    right: oneOf(['may_be_used', 'not_in_models', 'internal_only']), roles: list(oneOf(ROLES)),
  })),
})

const failure = obj({ stage: orNull(str), message: str, code: orNull(str), reason: orNull(str), unavailable: kept, refunded: bool })
/** `GET /runs/{run_id}` of a question or of its final test. */
export const readRun = obj({
  id: uuid, test_id: uuid, thesis_id: uuid, question_id: uuid, statement: str, kind: oneOf(['question', 'final_test']), state: oneOf(['queued', 'running', 'completed', 'failed', 'cancelled']), progress: num,
  stages: list(obj({ index: num, name: str, owner: str, detail: str, skipped: bool })), current_stage: num, step: orNull(obj({ done: num, of: num, unit: oneOf(['year', 'version', 'measure']) })),
  queue: orNull(obj({ before: num, starts_in_seconds: orNull(num) })), cost: num, unit: priceUnit, reused: bool, is_set: bool, failure: orNull(failure), result_test_id: orNull(uuid),
  receipt: orNull(obj({ total: num, unit: priceUnit, charged: orNull(num), versions: orNull(obj({ ran: num, stopped: num, not_run: num })) })),
})

const statementOf = <A extends string>(about: readonly A[]) => obj({
  about: oneOf(about), gain: num, unit,
  luck: orNull(obj({ alone_in_100: num, counted_in_100: num, tries: num, directions: num, cases: num })),
  range: orNull(obj({ alone: lowHigh, counted: lowHigh, right_in_100: num })),
  // Null with too few events: the rest of the answer stands.
  next: orNull(either(obj({ state: oneOf(['measured']), held_in_100: num, held_when_nothing_in_100: orNull(num), stretches: num }), obj({ state: oneOf(['not_measured_for_this_kind']) }))),
  cases_missing: orNull(either(obj({ state: oneOf(['counted']), rows_more: num, years_more: num, years_seen: num, shown_in_100: num, smallest_seen: orNull(num) }), obj({ state: oneOf(['no_gain']) }))),
  one_case: orNull(obj({ best: day, without_it: num, one_more_like_the_worst: num })),
})
const statement = statementOf(ABOUT)
const simple = oneOf(SIMPLE_ANSWERS)
const simpleList = list(obj({ name: simple, miss: orNull(num), gain: orNull(num), luck_in_100: orNull(num), low: orNull(num), high: orNull(num) }, { value: orNull(num), line: orNull(str), called: orNull(str) }))
const sameSide = obj({ times: num, of: num, if_no_link: orNull(num) })

const judgedApart = obj(
  // Its luck is counted after it ends: until then what counts it is null.
  { rows: num, first: day, last: day, separate: orNull(num), unit },
  { miss: num, against: orNull(num), hardest: orNull(simple), hardest_line: orNull(str), statement: orNull(statement), list: simpleList, value: num, same_side: orNull(sameSide), luck_in_100: orNull(num), low: orNull(num), high: orNull(num) }
)
/** `GET /tests/{test_id}/final-test`, and the same fields in an answer. */
export const readFinalTest = obj(
  { state: oneOf(['none_kept', 'not_run', 'running', 'finished', 'stopped', 'failed']) },
  {
    length: str, from: day, rows: num, can_be_judged: num, in_neither: num, looks: num, seen_before: seenBefore, run_id: orNull(uuid),
    // Null when the data of the run is gone: there is nothing to run again.
    price: orNull(price), time: orNull(time),
    // The result is there, and its luck is not counted yet.
    counting: bool,
    only_apart: orNull(judgedApart), all: orNull(judgedApart),
    change: orNull(obj({ before: num, on_these: num, difference: num, against: simple, unit, luck_in_100: orNull(num), directions: num }, { against_line: orNull(str) })),
    at: orNull(moment), // A try that was erased has no name left, and its look still counts.
    looks_list: list(obj({ number: num, at: moment, test_id: orNull(uuid), part: oneOf(['main', 'apart', 'whole', 'live']), to: orNull(day), rows: orNull(num) })), can_look_again: bool, stop: orNull(stop), failure: orNull(failure),
  }
)

/** Each type has its own main numbers. */
const shownLink = obj({ value: num, unit: oneOf(['link']), same_side: orNull(sameSide), size: orNull(obj({ when: num, when_unit: unit, moves: num, low: orNull(num), high: orNull(num), unit: unit, says: str })), says: sentence })
const shownAfter = obj({ value: num, usual: orNull(num), unit, median: orNull(num), usual_median: orNull(num), above_usual: orNull(obj({ times: num, of: num })), says: sentence })
// Which simple answer is the hardest is known when the tries are counted: until then `against` is null.
const shownNumber = obj({ miss: num, against: orNull(num), unit, rows: num, says: sentence })
const shownYesNo = obj({
  miss: num, against: orNull(num), unit, rows: num, says: sentence, said_when_it_came: orNull(num), said_when_it_did_not: orNull(num), times: list(num), bins_title: str,
  bins: list(obj({ from: num, to: num, rows: num, came: num, already: num, said_on_average: orNull(num) })), over: list(obj({ from: num, rows: num, came: num, already: num, says: sentence })),
})
type Shown = Of<typeof shownYesNo> | Of<typeof shownNumber> | Of<typeof shownAfter> | Of<typeof shownLink>
/** By what only one form has: a fault in one never passes as another with less in it. */
const shown: Read<Shown> = (v, at) => {
  const has = record(v, at)
  return ('bins' in has ? shownYesNo : 'miss' in has ? shownNumber : 'usual' in has ? shownAfter : shownLink)(v, at)
}

const usualOf = orNull(obj({ cases: num, first: day, last: day }))
/** What a forecast says of one thing. `value` is null while the level that a change starts from is not told. `until` is null when it asks of no time to come. */
const SAID_NOW = {
  said: moment, until: orNull(moment), value: orNull(num), change: orNull(num), level: orNull(num), newest: orNull(obj({ day, value: num })), low: orNull(num), high: orNull(num), next: orNull(day), usual: orNull(num),
  reads: list(obj({ line: str, value: orNull(num), unit })),
}
const nowForecast = obj({ ...SAID_NOW, unit, change_unit: unit, says: sentence }, { usual_of: usualOf })
/** The same of more than one thing, at most a hundred of them. A thing can be there twice. */
const nowOfMany = obj({ said: moment, unit, change_unit: unit, how_many: num, says: sentence, things: list(obj({ thing: str, name: str, ...SAID_NOW }, { usual_of: usualOf })) })
const nowAfter = obj({ said: moment, happening: list(str), how_many: num, of: num, says: sentence })
const now: Read<Of<typeof nowOfMany> | Of<typeof nowForecast> | Of<typeof nowAfter>> = (v, at) => {
  const has = record(v, at)
  return ('things' in has ? nowOfMany : 'happening' in has ? nowAfter : nowForecast)(v, at)
}

/** Why a thing gave nothing to the answer. */
export const UNUSED = ['no_case', 'no_value', 'never_together', 'one_case', 'does_not_vary', 'already_so', 'not_held', 'no_rate_of_exchange'] as const
const reasons: Read<Readonly<Record<string, number>>> = (v, at) => {
  const read = mapOf(num)(v, at)
  for (const why of Object.keys(read)) oneOf(UNUSED)(why, at)
  return read
}
const NOT_USED = { count: num, written: num, because: reasons }
const notUsed = obj(NOT_USED)
/** `GET /tests/{test_id}/things-not-used`: their names, a page at a time. */
export const readThingsNotUsed = obj({ ...NOT_USED, items: list(obj({ thing: str, name: str, because: oneOf(UNUSED) })), next_cursor: orNull(str) })

const optionalNum = orNull(num)
const TECHNICAL_FIELDS = {
  spearman: num, pearson: num, r2: num, kendall: num, groups: num, ten_steps: list(num),
  events: num, bunches: num, other_times: num, without_an_outcome_yet: num, median: num, usual_median: num, above_usual: num,
  mae: num, rmse: num, out_of_sample_r2: num, mean_error: num, mincer_zarnowitz_start: num, mincer_zarnowitz_slope: num,
  learner: str, alpha: num, folds: num, training_window: obj({ first: str, grows: bool }), purge: str, embargo: str, rows_that_one_answer_spans: num,
  hit_rows: num, closer_rows: num, within: list(obj({ points: num, rows: num })), largest_miss: obj({ miss: num, day }), rows: num,
  spearman_p_value: num, spearman_interval_low: num, spearman_interval_high: num, brier_score: num, brier_score_usual: num, brier_skill: num, root_brier_score: num,
  log_loss: num, roc_auc: num, accuracy: num, accuracy_always_no: num, calibration_gap: num,
  p_value: num, p_value_alone: num, interval_low: num, interval_high: num, interval_alone_low: num, interval_alone_high: num, effective_n: num, trials: num,
} as const
type TechnicalFields = typeof TECHNICAL_FIELDS
/**
 * Every technical number of the contract, with its reader. `words.ts` has its exact name and its sentence. Any one can be
 * null, the ones beside the hardest simple answer until the tries are counted: its line says so and the answer stands.
 */
export const TECHNICAL = Object.fromEntries(Object.entries(TECHNICAL_FIELDS).map(([key, read]) => [key, orNull(read as Read<unknown>)])) as unknown as { readonly [K in keyof TechnicalFields]: Read<Of<TechnicalFields[K]> | null> }
const technical = obj({}, TECHNICAL)

const extra = obj(
  { extra: oneOf(EXTRAS), state: oneOf(EXTRA_STATES), says: sentence },
  { lines: list(str), rows: optionalNum, value: optionalNum, line: str, to_days: optionalNum, value_low: optionalNum, value_high: optionalNum, taken_out: num, gain: optionalNum, luck_in_100: optionalNum, unit }
)
const axis = obj({ name: str, short: str, unit: columnUnit })

/** `GET /tests/{test_id}/answer`. */
export const readAnswer = obj({
  test_id: uuid, run_id: uuid, question_id: uuid, state: oneOf(['finished', 'stopped', 'running']), at: moment, data: obj({ name: orNull(str), to: orNull(day), newer_to: orNull(day) }), made,
  title: str, short_name: str, under: orNull(str), changed: orNull(obj({ from: uuid, says: str })), kind: oneOf(KINDS), type: oneOf(TYPES),
  version: orNull(obj({ number: num, of: num })), try: obj({ number: num, luck_counts: num }),
  period: orNull(obj({ first: day, last: day, rows: num, row_is: rowIs, separate: optionalNum, years: num, things: num }, { times: num, events: num, waiting: num, ...ROW_LENGTH })),
  now: orNull(now), shown: orNull(shown),
  against: orNull(obj({ hardest: orNull(simple), unit, rows: num, own: optionalNum, list: simpleList }, { hardest_line: orNull(str) })),
  trust: orNull(obj({ state: oneOf(['counted', 'counting']), statements: list(statement) })),
  parts: orNull(obj({ closer_in: optionalNum, of: num, list: list(obj({ first: day, last: day, rows: num, value: optionalNum, against: optionalNum }, { same_side: num, came: num })) })),
  extras: list(extra), estimated: orNull(estimatedAfter),
  counted: orNull(obj(
    { faults: list(kept), left_out: num, in_neither_part: num, things_not_used: notUsed },
    { marks: orNull(mapOf(mapOf(num))), cases_with_marks: mapOf(num), left_out_by_choice: num, cases_written: list(num), names: mapOf(str), left_out_of_split_by_choice: num, cut_short_by_choice: num, split_not_known_yet: num, monies: kept }
  )),
  technical: orNull(technical), final_test: orNull(readFinalTest), tries: orNull(obj(triesTable)),
  list: orNull(obj({
    columns: list(str), order: oneOf(ORDERS), asked: num, ran: num, stopped: list(obj({ code: oneOf(STOP_CODES), count: num })),
    under_one: orNull(obj({ seen: num, by_luck: num, by_luck_low: num, by_luck_high: num })), furthest_by_luck: orNull(obj({ usual: num, one_in_twenty: num, unit })), furthest: orNull(obj({ version: num, says: str })),
    rows: list(obj({ version: num, name: str, values: list(str), state: oneOf(['finished', 'stopped', 'running', 'queued']), shown: orNull(main), luck: orNull(luckShort), low: optionalNum, high: optionalNum, stop: orNull(stop) })), next_cursor: orNull(str),
  })),
  drawing: orNull(obj({ kind: oneOf(['pairs', 'after', 'forecast', 'chances', 'steps']), rows: num, sent: num, title: str, a: orNull(axis), b: orNull(axis), so: orNull(str) })),
  cases: orNull(obj({ rows: num, written: num })), question: orNull(obj({ name: str, says, choices: orNull(choices), whole: kept })),
  withdrawn: list(obj({ name: str, source: str, on: orNull(day), values: num, moves })), files_removed_at: orNull(moment),
  assumed: list(obj({ code: oneOf(ASSUMED), says: str })), not_looked_at: list(obj({ code: oneOf(NOT_LOOKED_AT), says: str })),
  ask_next: list(obj({ code: oneOf(ASK_NEXT), says: str, from: orNull(from), moves })), stop: orNull(stop), kept_at: orNull(moment), shared_at: orNull(moment), can: list(oneOf(CAN)), unavailable: mapOf(oneOf(UNAVAILABLE)),
})

const ends: Read<readonly [number, number]> = (v, at) => (Array.isArray(v) && v.length === 2 ? [num(v[0], at), num(v[1], at)] : refuse(at, 'not two ends'))
const pairs = obj({ kind: oneOf(['pairs']), day: list(day), a: list(num), b: list(num), marked: list(obj({ day, why: oneOf(['best']) })), line: orNull(obj({ a: ends, b: ends })), sent: num, of: num, apart_from: orNull(day) })
const after = obj({ kind: oneOf(['after']), day: list(day), value: list(num), usual: num, unit, sent: num, of: num, apart_from: orNull(day) }, { title: str })
const forecast = obj({
  kind: oneOf(['forecast']), level: orNull(obj({ day: list(day), value: list(num) })),
  said: obj({ on: list(day), value: list(optionalNum), came: list(optionalNum), until: list(orNull(day)), change: list(optionalNum), came_change: list(optionalNum), change_unit: unit }),
  now: orNull(obj({ until: orNull(day), value: num, low: num, high: num })), unit, title: str, title_of_change: orNull(str), sent: num, of: num, apart_from: orNull(day),
})
const chances = obj({ kind: oneOf(['chances']), day: list(day), value: list(num), usual: list(optionalNum), came: list(optionalNum), so: list(pair), sent: num, of: num, apart_from: orNull(day) }, { unit })
const steps = obj({ kind: oneOf(['steps']), steps: list(obj({ from: num, to: num, rows: num, value: num })), day: list(day), gain: list(num), unit_a: unit, unit: unit, title: str, sent: num, of: num, apart_from: orNull(day) }, { gain_unit: unit })
const DRAWINGS = { pairs, after, forecast, chances, steps } as const
/** `GET /tests/{test_id}/drawing`. The columns of one drawing have the same length. */
export const readDrawing: Read<Of<typeof pairs> | Of<typeof after> | Of<typeof forecast> | Of<typeof chances> | Of<typeof steps>> = (v, at) => {
  const read = DRAWINGS[record(v, at).kind as keyof typeof DRAWINGS] ?? refuse(`${at}.kind`, 'not a known drawing')
  const drawing = read(v, at)
  const columns = 'said' in drawing ? [drawing.said.on, drawing.said.value, drawing.said.came, drawing.said.change, drawing.said.came_change, drawing.said.until]
    : drawing.kind === 'pairs' ? [drawing.day, drawing.a, drawing.b]
    : drawing.kind === 'after' ? [drawing.day, drawing.value]
    : drawing.kind === 'chances' ? [drawing.day, drawing.value, drawing.usual, drawing.came]
    : [drawing.day, drawing.gain]
  if (columns.some((c) => c.length !== columns[0].length)) refuse(at, 'columns of different length')
  if ('level' in drawing && drawing.level && drawing.level.day.length !== drawing.level.value.length) refuse(`${at}.level`, 'columns of different length')
  return drawing
}

const cases = obj({ columns: list(obj({ key: str, name: str, unit: columnUnit })), rows: list(mapOf(orNull(either(str, num)))), order: oneOf(['newest_first']), next_cursor: orNull(str), of: num, written: num })
/** `GET /tests/{test_id}/cases`. */
export const readCases: typeof cases = (v, at) => {
  const read = cases(v, at)
  const keys = new Set(read.columns.map((c) => c.key))
  for (const row of read.rows) for (const key of Object.keys(row)) if (!keys.has(key)) refuse(`${at}.rows.${key}`, 'has no column')
  return read
}
/** `GET /answers/compare`: how far apart two answers are on the days that both have. Less than zero: the first is the smaller link, or the forecast that missed less. */
export const readCompared = obj({
  state: oneOf(['counted', 'counting', 'no_difference']), why: orNull(oneOf(NO_DIFFERENCE)), common: orNull(obj({ rows: num, first: orNull(day), last: orNull(day) })),
  difference: orNull(obj({ value: num, unit, closer: orNull(oneOf(['one', 'other'])) })), statement: orNull(statementOf(['difference'])),
})
/** `GET /tests/{test_id}/files`. The size and the hash are null where only all of the file would tell them. */
export const readFiles = obj({
  items: list(obj({ name: str, rows: optionalNum, bytes: optionalNum, sha256: orNull(str) })), left_out: list(obj({ name: str, code: oneOf(['source_withdrawn', 'files_expired']) })), expire_at: orNull(moment),
})
/** `GET /questions/{question_id}`. */
export const readQuestion = obj({ id: uuid, title: str, said: str, short_name: str, created_at: moment, shared_at: orNull(moment), kept_at: orNull(moment), can: list(oneOf(CAN)), tries: obj(triesTable) })
export const readRenamed = obj({ id: uuid, title: str, said: str })
export const readShared = obj({ id: uuid, shared_at: orNull(moment) })
export const readKept = obj({ test_id: uuid, version: num, kept_at: orNull(moment) })
export const readAskedData = obj({ text: str, asked_at: moment })
export { nothing }
