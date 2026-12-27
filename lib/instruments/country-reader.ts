import 'server-only'
import { breaksOf, day, each, headOf, holesOf, inPeriods, maybe, NOT_PUBLISHED, number, object, oneOf, onlyRecounted, orNull, PERIOD, periodOf, points, refuse, sourcesIn, unitOf, words, type Every, type Raw } from './contract'
import { readCountryMarket } from './country-market-reader'
import { FIGURES, FIGURE_KEYS, figuresOf, isFigure, SECTORS, type CountriesPair, type CountriesTable, type CountryLatest, type CountryLink, type CountryLinks, type CountrySectors, type CountryStudy, type FigureKey, type RealSet, type YieldsByCountry } from './countries'
import type { CountryRow } from './country'
import { asWritten, formatInstrumentDate } from './format'
import { instrumentHref, type PageKind } from './href'
import { INSTRUMENT_KINDS, type InstrumentKind } from './kinds'
import { oneOfMoney } from './money-words'
import { decimalsOf, mainSince, RATE, rateName, TWICE_A_YEAR, YIELD } from './rates-reader'
import type { InstrumentChange, InstrumentDate, InstrumentUnit, RankedRow, SeriesGap, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of countries: `/study` for one figure over time, `/values` for many
 * figures on a few dates or year by year, `/links` for what a country is tied to. It sends codes and figures; the words
 * are written here. Nothing is worked out: a figure the backend does not send is not on the page.
 */

/* ---------- Periods ---------- */

const everyOf = (raw: Raw, where: string): Every => maybe(oneOf('day', 'month', 'quarter', 'year'))(raw.every, `${where}.every`) ?? 'day'

/* ---------- What each figure is called ---------- */

/** How a figure is counted, as the answer says it. The page has no words for another way, and is wrong without them. */
const BASIS = { current_prices: 'US dollars of each year', after_inflation: 'after inflation', ilo_estimate: 'ILO estimate', face_value: 'at face value', market_value: 'at market value', published_mean: 'average of the month', our_mean: 'our average of the month' } as const
const opening = (text: string) => `${text.slice(0, 1).toUpperCase()}${text.slice(1)}`
function countsOf(figure: FigureKey, raw: Raw, where: string): string {
  if (figure === 'policy_rate') return mainSince(rateName(raw.rate, `${where}.rate`))
  const basis = maybe(oneOf(...Object.keys(BASIS) as (keyof typeof BASIS)[]))(raw.basis, `${where}.basis`)
  return opening([FIGURES[figure].counts, ...(basis ? [BASIS[basis]] : [])].filter(Boolean).join(', '))
}
/** A yield we averaged is a page's own daily one, which can count interest twice a year. The backend counts the average once a year, as all the others, and its title is still the daily one's. */
const countedTwice = (raw: Raw) => raw.basis === 'our_mean' && typeof raw.title === 'string' && raw.title.includes(TWICE_A_YEAR)
const BONDS_PAGE = 'The page of its bonds counts interest twice a year, which gives a slightly lower figure for the same bond.'
const NAMES = Object.fromEntries(FIGURE_KEYS.map((key) => [key, FIGURES[key].label]))
function unitIn(figure: FigureKey, value: unknown, where: string): InstrumentUnit {
  const raw = object(value, where)
  if (figure === 'population') return oneOf('count')(raw.kind, `${where}.kind`) && { kind: 'count' }
  const unit = unitOf(raw, where)
  if (unit?.kind !== (figure === 'output' ? 'money-compact' : 'percent')) return refuse(`${where}.kind`)
  return figure === 'policy_rate' ? RATE : figure === 'ten_year_yield' ? YIELD : unit
}

/* ---------- /study ---------- */

function changeOf(value: unknown, where: string, period: (from: string, to: string) => string): InstrumentChange {
  const raw = object(value, where), size = number(raw.value, `${where}.value`), unit = oneOf('points', 'percent')(raw.unit, `${where}.unit`)
  return { value: size, unit, tone: 'neutral', period: period(day(raw.from, `${where}.from`), day(raw.to, `${where}.to`)), ...(unit === 'points' ? { decimals: 1 } : {}) }
}
/** A rate has the decimals its bank sets it with. */
const asRate = (change: InstrumentChange): InstrumentChange => ({ ...change, decimals: decimalsOf(change.value) })
/** Past this many times its first value, a line on an even scale is flat for most of its years. */
const MANY_TIMES = 10

const MARKET = 'market'
/** Lines that are no figure of the economy here: the stock market has a chapter of its own, and homes have none on the site. */
const NOT_FIGURES: ReadonlySet<string> = new Set([MARKET, 'house_price_index', 'house_price_index_real', 'new_home_loan_rate', 'home_loan_rate', 'new_home_loans', 'price_to_income'])
export function readCountryStudy(payload: unknown, id: string): CountryStudy | null {
  const { raw, name } = headOf(payload, id, 'country')
  const lines = each((item, where) => words(object(item, where).key, `${where}.key`))(raw.lines, 'lines')
  for (const line of lines) if (!isFigure(line) && !NOT_FIGURES.has(line)) console.error('[country]', `A figure without words here is left out: ${line}`)
  const known = lines.filter(isFigure), opens = raw.line === MARKET ? readCountryMarket(payload, id, null) : null
  if (opens) return { name, lines: known, figure: null, title: 'Economy', line: [opens.follows?.name, opens.basis].filter(Boolean).join(', ') || INSTRUMENT_KINDS.country.label, counts: '', note: null, value: opens.value, change: opens.change, view: null, sources: [], opens }
  const asked = maybe(oneOf(...FIGURE_KEYS))(raw.line, 'line'), drawn = each(object)(raw.series, 'series')
  if (!drawn.length) {
    const only = asked && onlyRecounted(raw, everyOf(raw, 'answer'))
    if (!only) oneOf('no_source')(raw.missing, 'missing')
    return { name, lines: known, figure: asked, title: asked ? titleOf(asked) : 'Economy', line: INSTRUMENT_KINDS.country.label, counts: '', note: null, value: null, change: null, view: null, sources: [], opens: null, ...only }
  }
  if (!asked || drawn.length > 1) return refuse('series')
  const [one] = drawn, said = object(raw.value, 'value'), every = everyOf(raw, 'answer'), rate = asked === 'policy_rate', unit = unitIn(asked, raw.unit, 'unit')
  if (words(said.says, 'value.says') !== asked) refuse('value.says')
  if (rate !== (every === 'day')) refuse('every')
  const written = (date: string, where: string) => formatInstrumentDate(periodOf(date, every, where)), key = words(one.key, 'series[0].key')
  // A change of a yield has the two decimals that yields are written with.
  const ofRate = (change: InstrumentChange) => (rate ? asRate(change) : asked === 'ten_year_yield' ? { ...change, decimals: 2 } : change)
  const list = inPeriods(points(one.points, 'series[0].points'), every, 'series[0].points')
  const ranges = each((item, where): SeriesRange => {
    const range = object(item, where), length = words(range.key, `${where}.key`), from = periodOf(day(range.from, `${where}.from`), every, `${where}.from`)
    const period = (since: string) => (Object.hasOwn(PERIOD, length) ? PERIOD[length as keyof typeof PERIOD] : `since ${written(since, where)}`)
    const start = list.find((point) => point.date >= from)
    return {
      key: length, from, changes: each((change, at) => ({ ...ofRate(changeOf(change, at, period)), series: words(object(change, at).series, `${at}.series`) }))(range.changes, `${where}.changes`),
      ...(asked === 'output' && start && start.value > 0 && list[list.length - 1].value / start.value >= MANY_TIMES ? { log: true } : {}),
    }
  })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  const gaps = holesOf(one.holes, 'series[0].holes', every)
  const counts = countsOf(asked, raw, 'answer')
  return {
    name, lines: known, figure: asked, title: titleOf(asked), line: FIGURES[asked].brief ?? counts, counts, note: asked === 'ten_year_yield' && countedTwice(raw) ? BONDS_PAGE : null,
    value: { value: number(said.value, 'value.value'), unit, lead: FIGURES[asked].label, dateLabel: rate ? 'As of' : 'Latest', date: periodOf(day(said.date, 'value.date'), every, 'value.date') },
    change: orNull((sent, where) => ofRate(changeOf(sent, where, (from, to) => (rate ? `on ${formatInstrumentDate(to)}` : `since ${written(from, where)}`))))(raw.change, 'change'),
    view: { series: [{ key, label: FIGURES[asked].label, points: list, ...breaksOf(one, 'series[0]', every), ...(maybe(oneOf('steps'))(one.draw, 'series[0].draw') ? { draw: 'steps' as const } : {}) }], unit, ranges, measures: [], gaps },
    sources: sourcesIn(raw.sources, NAMES), opens: null,
  }
}
const titleOf = (figure: FigureKey) => FIGURES[figure].title ?? FIGURES[figure].label

/* ---------- /values ---------- */

type Row = { country: string; figure: FigureKey; every: Every; unit: InstrumentUnit; values: readonly (number | null)[]; newest: { of: InstrumentDate; value: number } | null; breaks?: readonly InstrumentDate[]; counts: string }
type Values = { dates: readonly string[]; names: ReadonlyMap<string, string>; rows: readonly Row[]; raw: Raw }

function valuesOf(payload: unknown): Values {
  const raw = object(payload, 'answer'), dates = each(day)(raw.dates, 'dates')
  const names = new Map(each((item, where) => { const one = object(item, where); oneOf('country')(one.kind, `${where}.kind`); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments'))
  const rows = each((item, where): Row[] => {
    const one = object(item, where), figure = oneOf(...FIGURE_KEYS)(one.figure, `${where}.figure`), every = everyOf(one, where), values = each(orNull(number))(one.values, `${where}.values`), country = words(one.instrument, `${where}.instrument`)
    if (values.length !== dates.length || !names.has(country)) refuse(where)
    // One counted in a way without words here would be read wrong: it is left out, and the others stay.
    if (typeof one.basis === 'string' && !Object.hasOwn(BASIS, one.basis)) { console.error('[country]', `A way of counting without words here is left out: ${country} ${figure} ${one.basis}`); return [] }
    return [{
      country, figure, every, values, unit: unitIn(figure, one.unit, `${where}.unit`), counts: countsOf(figure, one, where),
      newest: orNull((sent, at) => { const read = object(sent, at); return { of: periodOf(day(read.date, `${at}.date`), every, `${at}.date`), value: number(read.value, `${at}.value`) } })(one.newest, `${where}.newest`), ...breaksOf(one, where, every),
    }]
  })(raw.rows, 'rows').flat()
  return { dates, names, rows, raw }
}
const yearsOf = (dates: readonly string[]) => dates.map((date) => periodOf(date, 'year', 'dates'))

/** The newest of every figure, each with its own period: a late one is still the newest there is. */
export function readCountryLatest(payload: unknown): CountryLatest {
  const { rows, raw } = valuesOf(payload)
  return {
    rows: FIGURE_KEYS.flatMap((key) => (SECTORS.includes(key) ? [] : rows.filter((row) => row.figure === key).flatMap(({ newest, unit, counts }) => (newest ? [{ key, label: FIGURES[key].label, value: newest.value, unit, of: newest.of, counts }] : [])))),
    sources: sourcesIn(raw.sources, NAMES),
  }
}

/** What manufacturing and services are of the output, year by year. Null for a country with neither. */
export function readCountrySectors(payload: unknown): CountrySectors | null {
  const { rows, dates, raw } = valuesOf(payload), years = yearsOf(dates), gaps: SeriesGap[] = []
  const series = SECTORS.flatMap((figure) => rows.filter((row) => row.figure === figure).flatMap(({ values, breaks }) => {
    const list = values.flatMap((value, at) => (value === null ? [] : [{ date: years[at], value }])), from = years.indexOf(list[0]?.date), to = years.indexOf(list[list.length - 1]?.date)
    for (let at = from; at < to; at += 1) if (values[at] === null && values[at - 1] !== null) { const end = values.findIndex((value, index) => index > at && value !== null) - 1; gaps.push({ from: years[at], to: years[end], reason: NOT_PUBLISHED, series: figure }) }
    return list.length ? [{ key: figure, label: FIGURES[figure].label, points: list, ...(breaks ? { breaks } : {}) }] : []
  }))
  return series.length ? { series, gaps, sources: sourcesIn(raw.sources, NAMES) } : null
}

const NO_SOURCE = 'No source'
const small = (text: string) => `${text[0].toLowerCase()}${text.slice(1)}`
/** How a figure is counted, for all the countries at once: "Growth: change in a year, after inflation". */
function countedAs(figure: FigureKey, rows: readonly Row[]): string {
  const own = `${FIGURES[figure].counts}, `, counts = [...new Set(rows.filter((row) => row.figure === figure).map((row) => row.counts))]
  // What they share is said once, and "our average" is an average too.
  const said = counts.filter((one) => !counts.some((other) => other !== one && one === other.replace(own, `${own}our `))).map((one, at) => (at > 0 && counts[0].startsWith(own) && one.startsWith(own) ? one.slice(own.length) : /^US|^ILO/.test(one) ? one : small(one)))
  return `${FIGURES[figure].label}: ${figure === 'policy_rate' ? 'as each central bank sets it' : said.join(' or ')}`
}
const slugOf = (id: string) => id.split(':')[1] ?? refuse('rows.instrument')
const mostOf = (list: readonly string[]) => [...new Set(list)].sort().reverse().reduce((best, one) => { const count = (of: string) => list.filter((item) => item === of).length; return count(one) > count(best) ? one : best })

/** Every country on one set of figures: the newest of each, and one a year behind it. Null when none has any. The answer leaves out a country with none of them; `listed` is every one there is, so that it stays and says so. */
export function readCountriesTable(payload: unknown, set: RealSet, listed: readonly { id: string; name: string }[] = []): CountriesTable | null {
  const { rows, names, dates, raw } = valuesOf(payload), years = yearsOf(dates), shown = figuresOf(set).filter((figure) => rows.some((row) => row.figure === figure && row.newest))
  if (!shown.length) return null
  const of = (figure: FigureKey) => rows.filter((row) => row.figure === figure)
  // Every day has a rate, so a column of them is of a month.
  const columnOf = ({ every }: Row, date: InstrumentDate) => (every === 'day' ? date.slice(0, 7) : date)
  const heads = Object.fromEntries(shown.map((figure) => [figure, mostOf(of(figure).flatMap((row) => (row.newest ? [columnOf(row, row.newest.of)] : [])))]))
  // The running year of a yearly figure is of nobody yet.
  const length = (figure: FigureKey) => { const list = of(figure); let last = years.length; while (last > 0 && list.every((row) => row.values[last - 1] === null)) last -= 1; return last }
  const lengths = Object.fromEntries(shown.map((figure) => [figure, length(figure)]))
  const measures = shown.map((key) => { const { label, set: own } = FIGURES[key]; return { key, label, short: label, head: `${label}, ${formatInstrumentDate(heads[key])}`, set: own, unit: of(key)[0].unit, date: heads[key] } })
  return {
    set, years, measures, sources: sourcesIn(raw.sources, NAMES),
    counts: shown.map((key) => countedAs(key, rows)),
    rows: [...new Map([...listed.map(({ id, name }) => [id, name] as const), ...names])].map(([id, name]): CountryRow => {
      const own = shown.flatMap((figure) => of(figure).filter((row) => row.country === id)), blank = (figure: FigureKey) => years.slice(0, lengths[figure]).map(() => null)
      const found = (figure: FigureKey) => own.find((row) => row.figure === figure)
      return {
        key: slugOf(id), name, href: instrumentHref('country', slugOf(id)), missing: NO_SOURCE,
        values: Object.fromEntries(shown.map((figure) => [figure, found(figure)?.newest?.value ?? null])),
        dates: Object.fromEntries(own.flatMap((row) => (row.newest && columnOf(row, row.newest.of) !== heads[row.figure] ? [[row.figure, row.newest.of]] : []))),
        history: Object.fromEntries(shown.map((figure) => [figure, found(figure)?.values.slice(0, lengths[figure]) ?? blank(figure)])),
        ...(own.some(({ breaks }) => breaks) ? { recounted: Object.fromEntries(own.flatMap(({ figure, breaks }) => (breaks ? [[figure, breaks]] : []))) } : {}),
      }
    }),
  }
}

/** One country is no ranking. */
const RANKED = 2
/** What the government of each country pays for ten years, the highest first, in the month most of them have. A country without that month has its own, after them. `own` is the country of the page, whose bonds they are. */
export function readYieldsByCountry(payload: unknown, own: string | null): YieldsByCountry | null {
  const { rows, names, dates, raw } = valuesOf(payload), sent = rows.flatMap((row) => (row.newest ? [{ ...row, newest: row.newest }] : []))
  if (sent.length < RANKED) return null
  const months = dates.map((date) => periodOf(date, 'month', 'dates')), date = mostOf(sent.map(({ newest }) => newest.of))
  const read = sent.map(({ country, values, newest }) => ({ value: newest.of === date ? newest.value : values[months.indexOf(date)] ?? null, newest, key: slugOf(country), name: names.get(country)!, href: instrumentHref('country', slugOf(country)) }))
  // Two written alike are in no order but that of their names.
  const byName = (one: { name: string }, other: { name: string }) => one.name.localeCompare(other.name), seen = (value: number) => asWritten(value, 2)
  const inMonth = read.flatMap(({ key, name, href, value }) => (value === null ? [] : [{ key, name, href, value }])).sort((one, other) => seen(other.value) - seen(one.value) || byName(one, other))
  const late = read.filter(({ value }) => value === null).sort(byName).map(({ newest, ...row }): RankedRow => ({ ...row, value: newest.value, rest: true, basis: formatInstrumentDate(newest.of) }))
  return { date, rows: [...inMonth, ...late], own: own !== null && names.has(own) ? slugOf(own) : null, unit: YIELD, sources: sourcesIn(raw.sources, { ten_year_yield: 'Yields by country' }) }
}

/** Why a country has no dot: the measure it lacks, by its name. "No inflation" alone would be a claim about its prices. */
const lacked = (figures: readonly FigureKey[]) => (figures.length > 1 ? NO_SOURCE : figures.length ? `No ${small(FIGURES[figures[0]].label)} figure` : 'No year with both')
/** A year has one dot, so of a figure that comes more often it has one too. */
const ofYear = (rows: readonly Row[]) => [
  ...(rows.some(({ every }) => every === 'month' || every === 'quarter') ? ['A monthly or quarterly figure is the last one of that year.'] : []),
  ...(rows.some(({ every }) => every === 'day') ? ['A policy rate is the last one of that year.'] : []),
]
/** Years behind the one a dot stands on. */
const TRAIL = 5
/** Two figures of each country in one year: the last that has both, and the years before it. Null when no country has both. */
export function readCountriesPair(payload: unknown, x: FigureKey, y: FigureKey): CountriesPair | null {
  const { rows, names, dates, raw } = valuesOf(payload), years = yearsOf(dates), axis = (figure: FigureKey) => ({ label: FIGURES[figure].label, unit: rows.find((row) => row.figure === figure)!.unit })
  const items = [...names].map(([id, name]) => {
    const own = [x, y].map((figure) => rows.find((row) => row.country === id && row.figure === figure)), [across, up] = own.map((row) => row?.values), head = { key: slugOf(id), name, href: instrumentHref('country', slugOf(id)) }
    const both = years.flatMap((date, at) => { const one = across?.[at] ?? null, other = up?.[at] ?? null; return one === null || other === null ? [] : [{ date, x: one, y: other }] }), now = both[both.length - 1]
    // The way to a dot is of figures counted as its own are.
    const since = own.flatMap((row) => row?.breaks ?? []).map((date) => date.slice(0, 4)).filter((year) => now && year <= now.date).sort().at(-1) ?? ''
    return now ? { ...head, ...now, trail: both.slice(0, -1).filter(({ date }) => Number(now.date) - Number(date) <= TRAIL && date >= since) } : { ...head, x: null, y: null, missing: lacked([x, y].filter((_, at) => !own[at]?.newest)) }
  })
  const placed = items.filter((item): item is typeof item & { x: number; y: number } => item.x !== null)
  if (!placed.length) return null
  // Named at rest: the two highest and the lowest of each measure.
  const far = new Set((['x', 'y'] as const).flatMap((way) => { const order = [...placed].sort((a, b) => b[way] - a[way]); return [order[0], order[1], order[order.length - 1]].flatMap((item) => (item ? [item.key] : [])) }))
  return { x: axis(x), y: axis(y), items: items.map((item) => (far.has(item.key) ? { ...item, standsOut: true } : item)), notes: [...[y, x].map((figure) => `${countedAs(figure, rows)}.`), 'Each dot is the last year with both figures.', ...ofYear(rows)], sources: sourcesIn(raw.sources, NAMES) }
}

/* ---------- /links ---------- */

/** What a tie rests on, where what is tied has no words of its own. */
const TIES = { same_series: 'Same published figures', same_place: 'Figures of the country', same_currency: 'Same money' } as const
/** What a country is to an indicator of it. */
const BACK = 'The country of these figures'
/** Read from any side: of a country, or of an instrument tied to one. */
export function readCountryLinks(payload: unknown, id: string): CountryLinks {
  const { raw } = headOf(payload, id, oneOf(...Object.keys(INSTRUMENT_KINDS) as InstrumentKind[])(id.split(':')[0], 'id'))
  return { links: each((item, where): CountryLink => {
    const link = object(item, where), relation = words(link.relation, `${where}.relation`), basis = oneOf('same_series', 'same_place', 'same_currency')(link.basis, `${where}.basis`), since = orNull(day)(link.date, `${where}.date`), code = maybe(words)(link.currency, `${where}.currency`)
    const reason = relation === 'central_bank_policy_rate' ? 'Sets the policy rate' : relation === 'currency' ? 'Money of the country' : relation === 'government_bond_yield' ? 'Bonds of the country' : relation === 'unemployment_rate' ? 'Has its monthly unemployment rate' : relation === 'share_index' ? 'Its stock market' : TIES[basis]
    const dated = since ? `${reason}, since ${formatInstrumentDate(since)}` : reason
    if (link.instrument === null) return { key: code ?? refuse(where), kind: INSTRUMENT_KINDS.currency.label, name: opening(oneOfMoney(code ?? refuse(where))), href: null, reason: dated }
    const head = object(link.instrument, `${where}.instrument`), key = words(head.id, `${where}.instrument.id`), kind = oneOf(...Object.keys(INSTRUMENT_KINDS).filter((one) => one !== 'company') as PageKind[])(head.kind, `${where}.instrument.kind`)
    return { key, kind: INSTRUMENT_KINDS[kind].label, name: words(head.name, `${where}.instrument.name`), href: instrumentHref(kind, slugOf(key)), reason: kind === 'country' ? BACK : relation === 'currency' && code ? `${dated}, ${code}` : dated }
  })(raw.links, 'links') }
}
