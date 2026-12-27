import 'server-only'
import { ready } from './answer'
import type { BondRisk, ImpliedDay, YieldMonth } from './bonds'
import type { CurveLine, CurveTerm, HeatCell, OverlayLine } from './charts-time'
import { apart, breaksOf, day, each, headOf, holesOf, inPeriods, lateStart, maybe, month, number, object, oneOf, orNull, overPeriod, periodGaps, periodOf, points, readingOf, refuse, rhythmOf, sinceDay, sourcesIn, usualWords, words, type Raw } from './contract'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import { instrumentHref } from './href'
import { DIVIDENDS } from './markets'
import type { BankMoves, BankRates, BankStudy, CurveHistory, CurveNow, Turn, WorldShares, YieldStudy } from './rates'
import type { StudyMeasure } from './study'
import type { InstrumentChange, InstrumentDate, InstrumentSeries, InstrumentUnit, SeriesPoint, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of government bonds and central banks: `/study` for one line over
 * time, `/values` for many lines on a few dates. It sends codes and figures; the words are written here. The only
 * arithmetic is what those answers leave to the page: the difference between two published figures.
 */

export const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const POINTS: InstrumentUnit = { kind: 'points' }
/** Two decimals, or as many as the bank's own rate has. */
export const RATE: InstrumentUnit = { kind: 'percent', decimals: 2, most: 4 }, MONTHLY: InstrumentUnit = { kind: 'percent', decimals: 1 }
const round = (value: number, digits = 2) => { const read = Number(value.toFixed(digits)); return read === 0 ? 0 : read }
const less = (one: number | null | undefined, other: number | null | undefined) => (one === null || one === undefined || other === null || other === undefined ? null : round(one - other))
export const decimalsOf = (value: number) => Math.min(4, Math.max(2, (String(Math.abs(value)).split('.')[1] ?? '').length))

/* ---------- What each thing is called ---------- */

/** Whose bonds a line is of, from the title of its series: "Par yield of euro area central governments rated AAA, 10y, …". One that names no owner says itself. */
const whoseOf = (value: unknown, where: string) => words(value, where).split(', ')[0].replace(/^(?:\S+ )*?yields? of /i, '')
const opening = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
/** The Federal Reserve sets a range since a day, and its line is the middle of it. */
const MIDDLE = 'middle of its target range', IN_MIDDLE: Readonly<Record<string, InstrumentDate>> = { 'Federal Reserve': '2008-12-16' }
const middleSince = (bank: string | null) => (bank !== null && Object.hasOwn(IN_MIDDLE, bank) ? IN_MIDDLE[bank] : null)
/** What the bank's main rate was until this one became it. */
const BEFORE: Readonly<Record<string, string>> = { 'ECB deposit facility rate': 'main refinancing rate' }
const MIDDLE_OF = 'The middle of the range it sets.'
const BANKS_RATE = 'Policy rate of the central bank: '

type RateName = { /** On its own page. */ label: string; /** Beside other figures. */ full: string; bank: string | null; mainFrom: InstrumentDate | null }
export function rateName(value: unknown, where: string): RateName {
  const raw = object(value, where), name = words(raw.name, `${where}.name`), mainFrom = orNull(day)(raw.mainFrom, `${where}.mainFrom`)
  const bank = name.startsWith(BANKS_RATE) ? name.slice(BANKS_RATE.length) : null
  if (bank) return { label: 'Policy rate', full: `${bank} policy rate${middleSince(bank) ? `, ${MIDDLE}` : ''}`, bank, mainFrom }
  return { label: name, full: name, bank: null, mainFrom }
}
/** A rate that became the bank's main one: what it was before, too. */
export const mainSince = ({ full, mainFrom }: RateName) => (mainFrom ? `${full}, its main rate since ${formatInstrumentDate(mainFrom)}` : full)

/** The owner of the bonds alone, and how the title of the series says a year is counted: "compounded twice a year". */
const bondsOf = (title: unknown, where: string) => ({ of: opening(whoseOf(title, where).replace(/ par yield\b.*$/i, '')), counted: words(title, where).split(', ')[2] ?? null })

/** How the markets of some countries quote a yield: interest counted once a year comes a few hundredths higher. */
export const TWICE_A_YEAR = 'compounded twice a year'

type Words = { label: string; name: string; unit: InstrumentUnit }
const LINE = (line: string) => `${Number.parseInt(line)}-${line.endsWith('m') ? 'month' : 'year'}`
/** The readings a page has words for. `over_euro_area` has a chart of its own. */
function wordsOf(key: string, one: Raw, where: string, line: string | null): Words | null {
  switch (key) {
    case 'real_yield': return { label: 'After inflation', name: 'Yield above inflation, on bonds that follow prices', unit: YIELD }
    case 'priced_in': return { label: 'Inflation priced in', name: 'Yearly inflation at which both kinds of bond pay the same', unit: YIELD }
    case 'slope': return { label: 'Slope', name: `${LINE(line!)} yield less the ${LINE(words(one.against, `${where}.against`))}`, unit: POINTS }
    case 'policy_rate': return { label: 'Policy rate', name: mainSince(rateName(one.rate, `${where}.rate`)), unit: RATE }
    case 'ten_year_yield': return { label: '10-year yield', name: `10-year government bonds: ${whoseOf(one.title, `${where}.title`)}`, unit: YIELD }
    case 'inflation_12m': return { label: 'Inflation', name: 'Change in consumer prices over 12 months', unit: MONTHLY }
    case 'less_inflation': return { label: 'Less inflation', name: `${line ? `${LINE(line)} yield` : 'Rate'} less inflation of the last 12 months`, unit: MONTHLY }
    default: return null
  }
}
const YIELD_FIGURES = { yield: 'Yields', implied_1y: 'Implied 1-year rates', real_yield: 'After inflation', priced_in: 'Inflation priced in', slope: 'Slope', policy_rate: 'Policy rate', less_inflation: 'Less inflation', over_euro_area: 'Gap to the euro area', price_if_up_0_5: 'Bond price change', price_if_up_1: 'Bond price change', price_if_up_2: 'Bond price change', rise_to_zero_1y: 'Break-even yield rise', rise_to_zero_3y: 'Break-even yield rise', interest_on_1000: 'Interest' }
const BANK_FIGURES = { policy_rate: 'Policy rate', ten_year_yield: '10-year yield', inflation_12m: 'Inflation', less_inflation: 'Less inflation', world_shares: 'World shares' }
const ALL_BANKS = { policy_rate: 'Rates by bank' }

/* ---------- /study ---------- */

function changeOf(value: unknown, where: string, period: (from: InstrumentDate, to: InstrumentDate) => string): InstrumentChange {
  const raw = object(value, where), size = round(number(raw.value, `${where}.value`), 4), from = day(raw.from, `${where}.from`), to = day(raw.to, `${where}.to`)
  oneOf('points')(raw.unit, `${where}.unit`)
  return { value: size, unit: 'points', decimals: decimalsOf(size), tone: 'neutral', period: period(from, to) }
}

/** What both kinds share of the first chapter. Null when no figure of it is held. */
function studyOf(raw: Raw, line: string | null, unit: InstrumentUnit) {
  const lines = each(object)(raw.series, 'series')
  if (!lines.length) return null
  if (lines.length > 1) refuse('series')
  const [one] = lines, said = object(raw.value, 'value'), key = words(one.key, 'series[0].key')
  oneOf('percent')(object(raw.unit, 'unit').kind, 'unit.kind')
  const series = { key, label: line ? 'Yield' : 'Rate', points: points(one.points, 'series[0].points'), ...breaksOf(one, 'series[0]'), ...(maybe(oneOf('steps'))(one.draw, 'series[0].draw') ? { draw: 'steps' as const } : {}) }
  const ranges = each((item, where): SeriesRange => {
    const range = object(item, where), name = words(range.key, `${where}.key`)
    return { key: name, from: day(range.from, `${where}.from`), changes: each((change, at) => ({ ...changeOf(change, at, (from, to) => overPeriod(name, from, to)), series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`) }
  })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  const now = day(said.date, 'value.date'), ranged: { label: string; years: number }[] = [], left = new Set<string>()
  const read = each((item, where) => {
    const measure = object(item, where), name = words(measure.key, `${where}.key`), every = rhythmOf(measure, name, where, 'rates')
    if (!every) { left.add(name); return [] }
    const { points: held, place, usual, draw, of, years: over } = readingOf(measure, where)
    return [{ key: name, raw: measure, where, points: inPeriods(held, every, `${where}.points`), gaps: every === 'day' ? holesOf(measure.holes, `${where}.holes`) : periodGaps(measure.gaps, `${where}.gaps`, every), ...breaksOf(measure, where, every), place, usual, draw, of: periodOf(of, every, `${where}.place.date`), over }]
  })(raw.measures, 'measures').flat()
  const measures = read.flatMap(({ key: name, raw: measure, where, usual, of, over, ...reading }): StudyMeasure[] => {
    const said = wordsOf(name, measure, where, line)
    if (!said) {
      // The backend can have a reading before the page has words for it.
      if (name !== 'over_euro_area') console.error('[rates]', `A reading without words here is left out: ${name}`)
      return []
    }
    if (usual) ranged.push({ label: said.label, years: over })
    return [{ key: name, ...said, ...(of === now ? {} : { of }), ...reading, ...(usual ? { usual } : {}) }]
  })
  return {
    now, value: { value: number(said.value, 'value.value'), unit }, read,
    /** The names of the figures a source is said of: not those of a reading that is left out. */
    named: (names: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(names).filter(([key]) => !left.has(key))),
    view: { series: [series], unit, ranges, measures, gaps: holesOf(one.holes, 'series[0].holes'), ...(ranged.length ? { usualLabel: usualWords(ranged) } : {}) },
  }
}

/** Two days in a row on a working week are at most this far apart; a line of older days is held by the week. */
const IN_A_ROW = 5
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** Day by day, each month the line has whole: its first day follows the last one of the month before, and all of them are counted as that one is. */
function monthsOf(line: string, { points: held, breaks = [] }: Pick<InstrumentSeries, 'points' | 'breaks'>, policy: { points: readonly SeriesPoint[] } | undefined): YieldMonth[] {
  const from = held.reduce((found, point, index) => (index > 0 && daysBetween(held[index - 1].date, point.date) > IN_A_ROW ? index : found), 0), whole = held.slice(from)
  const alike = (key: string) => { const first = whole.findIndex((point) => point.date.startsWith(key)), before = whole[first - 1].date; return !breaks.some((date) => date > before && date.slice(0, 7) <= key) }
  const months = [...new Set(whole.slice(1).map((point) => point.date.slice(0, 7)))].filter((key) => whole[0].date.slice(0, 7) < key && alike(key))
  const moves = (policy?.points ?? []).filter((point, index, all) => index > 0 && point.value !== all[index - 1].value)
  return months.map((key) => {
    const first = whole.findIndex((point) => point.date.startsWith(key)), days = whole.filter((point) => point.date.startsWith(key)), before = whole[first - 1].value
    return {
      key, label: formatInstrumentDate(key), days: days.map((point) => point.date),
      changes: { [line]: days.map((point, index) => round(point.value - whole[first + index - 1].value)) }, total: { [line]: round(days[days.length - 1].value - before) },
      events: moves.flatMap(({ date, value }) => { const on = days.find((point) => point.date >= date); return date.startsWith(key) && on ? [{ key: date, date: on.date, kind: 'decision' as const, name: `Policy rate of ${formatInstrumentValue(value, RATE)} in force` }] : [] }),
    }
  })
}

export function readYieldStudy(payload: unknown, id: string): YieldStudy | null {
  const { raw, name } = headOf(payload, id, 'yields'), line = raw.line === undefined ? refuse('line') : words(raw.line, 'line')
  const study = studyOf(raw, line, YIELD)
  if (!study) return null
  oneOf('yield')(object(raw.value, 'value').says, 'value.says')
  const { now, value, view, read } = study, change = orNull((sent, where) => changeOf(sent, where, sinceDay))(raw.change, 'change')
  const over = read.find(({ key }) => key === 'over_euro_area'), first = over?.points[0].date ?? ''
  return {
    name, line: opening(whoseOf(raw.title, 'title')), twice: bondsOf(raw.title, 'title').counted === TWICE_A_YEAR, value: { ...value, lead: LINE(line), dateLabel: 'Daily yield', date: now }, change, view,
    lines: each((item, where) => words(object(item, where).key, `${where}.key`))(raw.lines, 'lines'),
    days: { last: now, before: orNull((sent, where) => day(object(sent, where).from, `${where}.from`))(raw.change, 'change'), ranges: Object.fromEntries(view.ranges.map(({ key, from }) => [key, from])) },
    gap: over ? { series: { key: 'gap', label: 'Gap', points: over.points, ...(over.breaks ? { breaks: over.breaks } : {}) }, ranges: view.ranges.filter(({ key, from }) => key === 'All' || from >= first).map(({ key, from }) => ({ key, from: from > first ? from : first, changes: [] })), gaps: over.gaps, against: bondsOf(over.raw.title, `${over.where}.title`).of, note: `Against ${whoseOf(over.raw.title, `${over.where}.title`)}. Both yields are counted the same way, so this is not the difference of the two as published.` } : null,
    months: monthsOf(line, view.series[0], read.find(({ key }) => key === 'policy_rate')), sources: sourcesIn(raw.sources, study.named(YIELD_FIGURES)),
  }
}

/** Lines a reader can still tell apart. A rate that once moved every day has hundreds of rounds, and the newest are drawn. */
const ROUNDS = 12
/** A figure for each month of a round. One without a figure is no point, and the line starts again after it. */
const pathOf = (value: unknown, where: string): OverlayLine['path'] => each(orNull(number))(value, where).flatMap((sent, step, all) => (sent === null ? [] : [{ step, value: sent, ...(step && all[step - 1] === null ? { opens: true as const } : {}) }]))

type Round = { raw: Raw; where: string; line: OverlayLine }
/** World shares over the months of the rounds that are drawn. Null where the backend has no index to say it of. */
function sharesOf(value: unknown, rounds: Readonly<Record<Turn, readonly Round[]>>): WorldShares | null {
  const about = maybe(object)(value, 'cycles.shares')
  if (!about) return null
  const basis = maybe(words)(about.basis, 'cycles.shares.basis'), known = basis !== null && Object.hasOwn(DIVIDENDS, basis)
  if (basis !== null && !known) console.error('[rates]', `A way of counting without words here is left out: ${basis}`)
  const lines = (kind: Turn) => rounds[kind].flatMap(({ raw, where, line }) => {
    const path = maybe(pathOf)(raw.shares, `${where}.shares`) ?? []
    if (raw.shares && (raw.shares as unknown[]).length !== (raw.path as unknown[]).length) refuse(`${where}.shares`)
    return path.length ? [{ ...line, path }] : []
  })
  return {
    name: words(object(about.instrument, 'cycles.shares.instrument').name, 'cycles.shares.instrument.name'), currency: words(about.currency, 'cycles.shares.currency'),
    basis: known ? DIVIDENDS[basis] : null, lines: { cuts: lines('cuts'), rises: lines('rises') },
  }
}

export function readBankStudy(payload: unknown, id: string): BankStudy | null {
  const { raw, name } = headOf(payload, id, 'central-bank'), study = studyOf(raw, null, RATE)
  if (!study) return null
  oneOf('policy_rate')(object(raw.value, 'value').says, 'value.says')
  const rate = rateName(raw.rate, 'rate'), { now, value, view } = study, middle = middleSince(rate.bank)
  const ten = study.read.find(({ key }) => key === 'ten_year_yield')
  const cycles = object(raw.cycles, 'cycles'), turns = each((item, where) => { const turn = object(item, where); return { raw: turn, where, kind: oneOf('cuts', 'rises')(turn.kind, `${where}.kind`), from: day(turn.from, `${where}.from`) } })(cycles.turns, 'cycles.turns')
  /** The rounds of one side that are drawn: no more of them is read. Two that start in one month are told apart by their day. */
  const roundsOf = (side: Turn): Round[] => turns.filter(({ kind }) => kind === side).slice(-ROUNDS).map(({ raw: turn, where, from }, _, list): Round => {
    const path = pathOf(turn.path, `${where}.path`), alone = list.filter((other) => other.from.slice(0, 7) === from.slice(0, 7)).length === 1
    if (!path.length) refuse(`${where}.path`)
    return { raw: turn, where, line: { key: from, label: formatInstrumentDate(alone ? from.slice(0, 7) : from), path, ...(turn.newest === true ? { current: true } : {}) } }
  })
  const rounds = { cuts: roundsOf('cuts'), rises: roundsOf('rises') }, drawn = { cuts: rounds.cuts.map(({ line }) => line), rises: rounds.rises.map(({ line }) => line) }
  // Another number would make the words of the chapter untrue.
  if (number(cycles.least, 'cycles.least') !== 1) refuse('cycles.least')
  const note = rate.mainFrom ? `Its main rate since ${formatInstrumentDate(rate.mainFrom)}.${Object.hasOwn(BEFORE, rate.full) ? ` Until then that was the ${BEFORE[rate.full]}.` : ''}` : middle ? MIDDLE_OF : null
  /** What a round's rate is: of a bank that took to a range, only where the round has a month with one. */
  const noteOf = ({ key, path }: OverlayLine): string | null => {
    if (!middle || rate.mainFrom) return note
    const end = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) + path[path.length - 1].step, 0)).toISOString().slice(0, 10)
    return key >= middle ? note : end >= middle ? `From ${formatInstrumentDate(middle)}, ${MIDDLE_OF[0].toLowerCase()}${MIDDLE_OF.slice(1)}` : null
  }
  return {
    name, label: rate.label, full: rate.full, main: rate.mainFrom ? `${mainSince(rate)}.` : null, bonds: ten ? bondsOf(ten.raw.title, `${ten.where}.title`) : null, line: middle ? `Policy rate, ${MIDDLE}` : rate.label,
    note, roundNotes: Object.fromEntries([...drawn.cuts, ...drawn.rises].flatMap((line) => { const said = noteOf(line); return said ? [[line.key, said]] : [] })),
    value: { ...value, dateLabel: 'As of', date: now }, change: orNull((sent, where) => changeOf(sent, where, (_, to) => `in force since ${formatInstrumentDate(to)}`))(raw.change, 'change'),
    view, cycles: drawn, shares: apart('rates', () => sharesOf(cycles.shares, rounds)), rounds: { cuts: turns.filter(({ kind }) => kind === 'cuts').length, rises: turns.filter(({ kind }) => kind === 'rises').length }, newest: turns.find(({ raw: turn }) => turn.newest === true)?.kind ?? null, from: orNull(day)(raw.knownFrom, 'knownFrom'), sources: sourcesIn(raw.sources, study.named(BANK_FIGURES)),
  }
}

/* ---------- /values ---------- */

/** What 1,000 of a money is paid in a year. */
const INTEREST = 'interest_on_1000'
/** The one-year rate for the years that end with a maturity. */
const IMPLIED = 'implied_1y'
/** What a backend may not know yet, the newest last. */
export const CURVE_NEWER = [INTEREST, IMPLIED] as const
type Row = { instrument: string; line: string | null; figure: string; values: readonly (number | null)[]; days: readonly (InstrumentDate | null)[] | null; newest: { date: InstrumentDate; value: number } | null; rate: RateName | null; /** Of a figure that is money, still as it was sent. */ unit: unknown; /** Of an implied rate, as sent: where its years begin, and why a date has none. */ fromYear: unknown; noValue: unknown }
type Values = { dates: readonly InstrumentDate[]; names: ReadonlyMap<string, string>; rows: readonly Row[]; raw: Raw }

function valuesOf(payload: unknown): Values {
  const raw = object(payload, 'answer'), dates = each(day)(raw.dates, 'dates')
  const names = new Map(each((item, where) => { const one = object(item, where); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments'))
  const rows = each((item, where): Row => {
    const one = object(item, where), values = each(orNull(number))(one.values, `${where}.values`), days = orNull(each(orNull(day)))(one.days, `${where}.days`), figure = words(one.figure, `${where}.figure`)
    if (figure !== INTEREST) oneOf(figure.startsWith('rise_') ? 'points' : 'percent')(object(one.unit, `${where}.unit`).kind, `${where}.unit.kind`)
    if (values.length !== dates.length || (days && days.length !== dates.length)) refuse(`${where}.values`)
    return {
      instrument: words(one.instrument, `${where}.instrument`), line: orNull(words)(one.line, `${where}.line`), figure, values, days,
      newest: orNull((sent, at) => { const read = object(sent, at); return { date: day(read.date, `${at}.date`), value: number(read.value, `${at}.value`) } })(one.newest, `${where}.newest`),
      rate: one.rate === undefined ? null : orNull(rateName)(one.rate, `${where}.rate`), unit: one.unit, fromYear: one.fromYear, noValue: one.noValue,
    }
  })(raw.rows, 'rows')
  return { dates, names, rows, raw }
}

const LENGTH = /^([1-9]\d?)([my])$/
function termOf(line: string, where = 'rows.line'): CurveTerm {
  const [, count, unit] = line.match(LENGTH) ?? refuse(where), size = Number(count), word = unit === 'm' ? 'month' : 'year'
  return { key: line, label: line.toUpperCase(), name: `${size} ${word}${size === 1 ? '' : 's'}`, at: unit === 'm' ? size / 12 : size }
}
const termsOf = (rows: readonly Row[]) => rows.map((row) => termOf(row.line ?? refuse('rows.line'))).sort((a, b) => a.at - b.at)

/** The dates a curve is asked for, in the order of `PAST` after the last day and the one before it. */
const PAST = [['1W', 'A week ago'], ['1M', 'A month ago'], ['1Y', 'A year ago'], ['5Y', '5 years ago'], ['10Y', '10 years ago']] as const
export const PRICE_KEYS = ['0.5', '1', '2'] as const, HELD_KEYS = ['1', '3'] as const
const priceFigure = (size: string) => `price_if_up_${size.replace('.', '_')}`, heldFigure = (years: string) => `rise_to_zero_${years}y`

/** What to ask `/values` for the curve of today and before. A backend refuses all of a question that names a figure it does not know. */
export function curveQuery(days: YieldStudy['days'], newer: readonly string[] = CURVE_NEWER): string {
  const dates = [...new Set([days.last, ...(days.before ? [days.before] : []), ...PAST.flatMap(([key]) => (Object.hasOwn(days.ranges, key) ? [days.ranges[key]] : []))])]
  return `dates=${dates.join(',')}&figures=${['yield', 'real_yield', ...PRICE_KEYS.map(priceFigure), ...HELD_KEYS.map(heldFigure), ...newer].join(',')}`
}

/** One money for all of them, or the block waits: the rest of the answer does not hang on it. */
const interestOf = (held: readonly Row[], place: number): CurveNow['interest'] => (held.every((row) => row.values[place] === null) ? ready(null) : apart('rates', () => {
  const [currency, ...others] = new Set(held.map(({ unit }, index) => { const at = `${INTEREST}[${index}].unit`, sent = object(unit, at); oneOf('money')(sent.kind, `${at}.kind`); return words(sent.currency, `${at}.currency`) }))
  if (others.length) refuse(`${INTEREST}.unit.currency`)
  return { currency, items: termsOf(held).map(({ key, label, name }) => ({ key, label, name, value: held.find(({ line }) => line === key)!.values[place] })) }
}))

const WHY_NONE: Readonly<Record<string, string>> = { maturity_missing: 'a maturity has no yield that day', no_such_rate: 'the yields of that day imply no possible rate' }
/** Why a day has no rate for some of the years, or for any. Null where it has them all. */
function whyNone(held: readonly Row[], place: number): string | null {
  if (held.every((row) => row.values[place] !== null)) return null
  const reason = held.map((row, index) => maybe(each(orNull(words)))(row.noValue, `${IMPLIED}[${index}].noValue`)?.[place]).find(Boolean)
  if (!reason) return 'there are no yields of that day'
  if (Object.hasOwn(WHY_NONE, reason)) return WHY_NONE[reason]
  console.error('[rates]', `A reason for no implied rates without words here: ${reason}`)
  return 'the reason is not known'
}
/** A step for each stretch between two maturities: each begins where the one before it ends, the first one today. */
const impliedOf = (held: readonly Row[], lineOf: (key: string, label: string, place: number) => CurveLine, last: number, past: readonly { key: string; label: string; place: number }[]): CurveNow['implied'] => (!held.length ? ready(null) : apart('rates', () => {
  let end = 0
  const terms = termsOf(held).map(({ key, at: to }): CurveTerm => {
    const from = number(held.find(({ line }) => line === key)!.fromYear, `${IMPLIED}.fromYear`)
    if (from !== end + 1 || to < from) refuse(`${IMPLIED}.fromYear`)
    end = to
    return { key, label: from === to ? `${to}` : `${from}–${to}`, name: from === to ? `Year ${to}` : `Years ${from} to ${to}`, at: from - 1, to }
  })
  held.forEach(({ noValue, values }, index) => { if (noValue !== undefined && noValue !== null && each(orNull(words))(noValue, `${IMPLIED}[${index}].noValue`).length !== values.length) refuse(`${IMPLIED}[${index}].noValue`) })
  const dayOf = (key: string, label: string, place: number): ImpliedDay => { const why = whyNone(held, place); return { ...lineOf(key, label, place), ...(why ? { why } : {}) } }
  return { terms, now: dayOf('now', 'Last close', last), past: past.map(({ key, label, place }) => dayOf(key, label, place)) }
}))

export function readCurveNow(payload: unknown, days: YieldStudy['days']): CurveNow {
  const { dates, rows, raw } = valuesOf(payload), of = (figure: string) => rows.filter((row) => row.figure === figure)
  const at = (date: InstrumentDate | null | undefined) => (date ? dates.indexOf(date) : -1), last = at(days.last)
  if (last < 0 || !of('yield').length) refuse('rows')
  const lineOn = (held: readonly Row[], key: string, label: string, place: number): CurveLine => ({
    key, label, date: held.find((row) => row.values[place] !== null)?.days?.[place] ?? dates[place], values: Object.fromEntries(held.map((row) => [row.line!, row.values[place]])),
  })
  const past = PAST.flatMap(([key, label]) => (at(days.ranges[key]) >= 0 ? [{ key, label, place: at(days.ranges[key]) }] : []))
  const kind = (key: 'nominal' | 'real', label: string, held: readonly Row[]) => ({
    key, label, terms: termsOf(held), now: lineOn(held, 'now', 'Last close', last),
    past: past.map((item) => lineOn(held, item.key, item.label, item.place)).filter((line) => Object.values(line.values).some((value) => value !== null)),
  })
  const nominal = of('yield'), linked = of('real_yield').filter((row) => row.values[last] !== null), byLine = new Map(nominal.map((row) => [row.line!, row]))
  const valueOn = (line: string, date: InstrumentDate | null | undefined) => (at(date) < 0 ? null : byLine.get(line)!.values[at(date)])
  const since = (line: string, date: InstrumentDate | null | undefined) => less(valueOn(line, days.last), valueOn(line, date))
  const late = (period: string, from: InstrumentDate | null | undefined) => (from ? lateStart(period, from, days.last) : null)
  const terms = termsOf(nominal), risks = (figure: string): BondRisk[] => { const held = of(figure); return termsOf(held).flatMap((term) => { const value = held.find((row) => row.line === term.key)!.values[last]; return value === null ? [] : [{ term: term.label, name: term.name, value }] }) }
  const fall = Object.fromEntries(PRICE_KEYS.map((size) => [size, risks(priceFigure(size)).map((item) => ({ ...item, value: round(item.value, 1) }))])), cushion = Object.fromEntries(HELD_KEYS.map((years) => [years, risks(heldFigure(years)).map((item) => ({ ...item, value: round(item.value) }))]))
  // The backend works out a price only where a yield is the interest of a bond sold at its face value.
  const atFace = Object.values(fall).every((list) => list.length > 0)
  return {
    kinds: [kind('nominal', 'Before inflation', nominal), ...(linked.length ? [kind('real', 'After inflation', linked)] : [])],
    pay: terms.map(({ key, label, name }) => ({ key, label, name, week: since(key, days.ranges['1W']), month: since(key, days.ranges['1M']) })), interest: interestOf(of(INTEREST), last),
    implied: impliedOf(of(IMPLIED), (key, label, place) => lineOn(of(IMPLIED), key, label, place), last, past),
    rows: terms.map(({ key, name }) => ({ key, name, yield: valueOn(key, days.last), day: since(key, days.before), month: since(key, days.ranges['1M']), year: since(key, days.ranges['1Y']) })),
    late: { day: late('1D', days.before), week: late('1W', days.ranges['1W']), month: late('1M', days.ranges['1M']), year: late('1Y', days.ranges['1Y']) },
    fall: atFace ? fall : null, cushion: Object.values(cushion).every((list) => list.length > 0) ? cushion : null, sources: sourcesIn(raw.sources, YIELD_FIGURES),
  }
}

/** Every month's curve, from the two answers of `every=month`: before and after inflation have months of their own. */
export function readCurveHistory(payload: unknown): CurveHistory {
  const { dates, rows } = valuesOf(payload)
  const first = Math.max(0, dates.findIndex((_, at) => rows.some((row) => row.values[at] !== null))), months = dates.slice(first).map((date) => month(date, 'dates'))
  const terms = termsOf(rows), values = Object.fromEntries(rows.map((row) => [row.line!, row.values.slice(first)]))
  // The running month is read on its last day.
  const newest = rows.reduce((late, row) => (row.newest && row.newest.date > late ? row.newest.date : late), '')
  const quarters = months.flatMap((key, at) => (at === months.length - 1 || Number(key.slice(5)) % 3 === 0 ? [at] : [])), down = [...terms].reverse(), ten = values['10y']
  const shade = (read: (line: string, at: number) => number | null) => down.map(({ key }) => quarters.map((at) => read(key, at)))
  return {
    terms, months, values,
    field: {
      terms: down, dates: quarters.map((at) => (at === months.length - 1 && newest.startsWith(months[at]) ? newest : months[at])),
      measures: [
        { key: 'yield', label: 'Yield', unit: YIELD, signed: false, rows: shade((line, at) => values[line][at]) },
        ...(ten ? [{ key: 'gap', label: 'Gap to the 10-year', unit: POINTS, signed: true, rows: shade((line, at) => less(values[line][at], ten[at])) }] : []),
      ],
    },
  }
}

const bankHref = (id: string) => instrumentHref('central-bank', id.split(':')[1] ?? refuse('rows.instrument'))
/** The bank of the page first, then the others as they were sent. */
const ownFirst = (rows: readonly Row[], own: string) => [...rows].sort((a, b) => Number(b.instrument === own) - Number(a.instrument === own))
const nameOf = ({ names }: Values, id: string) => names.get(id) ?? refuse('instruments')

export function readBankMoves(payload: unknown, own: string): BankMoves {
  const answer = valuesOf(payload), months = answer.dates.map((date) => month(date, 'dates')), held = ownFirst(answer.rows, own)
  if (months.length < 2) refuse('dates')
  const cell = (row: Row, at: number): HeatCell => {
    const by = less(row.values[at], row.values[at - 1]), now = row.values[at]
    if (now === null) return { missing: !row.newest || row.newest.date.slice(0, 7) < months[at] ? 'Not published yet' : 'Not published' }
    if (by === null) return { missing: 'Not published' }
    return by === 0 ? { state: 'hold' } : { state: by > 0 ? 'raise' : 'cut', strength: Math.min(1, 0.35 + Math.abs(by) * 0.65), note: `By ${formatInstrumentValue(Math.abs(by), POINTS)}, to ${formatInstrumentValue(now, RATE)}` }
  }
  return {
    // Each January is named by its year, and so is the first month when it stands clear of the next.
    months: months.slice(1).map((key, at, shown) => ({ key, label: key.endsWith('-01') || (at === 0 && !shown.slice(1, 5).some((next) => next.endsWith('-01'))) ? key.slice(0, 4) : '', date: key })),
    banks: held.map((row) => ({ key: row.instrument, label: nameOf(answer, row.instrument), href: bankHref(row.instrument), cells: months.slice(1).map((_, at) => cell(row, at + 1)), end: row.newest ? formatInstrumentValue(row.newest.value, RATE) : undefined,
      // Its source stopped before the last month here.
      ...(row.newest && row.values[months.length - 1] === null ? { endOf: row.newest.date } : {}),
      ...(row.rate?.mainFrom ? { note: `${nameOf(answer, row.instrument)}: ${mainSince({ ...row.rate, full: row.rate.label })}.` } : {}),
    })),
    sources: sourcesIn(answer.raw.sources, ALL_BANKS),
  }
}

/** Each bank's rate, and how far it is from a year before. The first date is today's, the second a year earlier. */
export function readBankRates(payload: unknown, own: string): BankRates {
  const answer = valuesOf(payload)
  if (answer.dates.length !== 2) refuse('dates')
  return { sources: sourcesIn(answer.raw.sources, ALL_BANKS), rows: ownFirst(answer.rows, own).flatMap((row) => (row.newest ? [{
    key: row.instrument, name: nameOf(answer, row.instrument), href: bankHref(row.instrument), rate: row.newest.value, year: less(row.values[0], row.values[1]), late: lateStart('1Y', row.days?.[1] ?? answer.dates[1], row.days?.[0] ?? answer.dates[0]), of: row.values[0] === null ? row.newest.date : null,
  }] : [])) }
}
