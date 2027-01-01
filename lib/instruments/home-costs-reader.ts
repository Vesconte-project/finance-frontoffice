import 'server-only'
import { breaksOf, count, day, each, flag, headOf, maybe, number, object, oneOf, orNull, periodOf, refuse, sourcesIn, words, type Every, type Raw } from './contract'
import { averageRentWords, averageWords, BUYING_KEYS, HOMES_LET, INVESTMENTS, KINDS, LETTING_KEYS, LOANS_OF, MAY_BE_EMPTY, NO_HISTORY, NO_LOAN_RATE, publishedWords, type Bought, type HomeCosts, type HomeInput, type Investment, type KindOfHome, type LoanKind, type PastHomes, type PriceChange } from './home-costs'
import type { InstrumentDate } from './view'

/** The one file that knows how the backend speaks of buying, renting and letting: `/home-costs` of a country. An answer of another shape is refused whole. */

/** What each published figure is of, in the row that starts with it. */
const FIGURES = { average_home_price: 'average price', new_home_loan_rate: 'home loans', earlier_home_loan_rate: 'home loans', ten_year_yield: 'ten-year government bonds' } as const
const TODAY = { average_home_price: 'average price', average_rent: 'average rent', new_home_loan_rate: 'loan rate', earlier_home_loan_rate: 'loan rate', ten_year_yield: 'government bonds', home_price_changes: 'changes in home prices' }
const FIRST = { average_home_price: TODAY.average_home_price, new_home_loan_rate: TODAY.new_home_loan_rate, earlier_home_loan_rate: TODAY.earlier_home_loan_rate, ten_year_yield: TODAY.ten_year_yield }
const PAST = { home_history: 'past years', inflation_runs: 'inflation', home_inflation: 'inflation' }
/** All that a past year rests on is one figure of the answer, so its name says nothing of a source that the source does not. One that gives inflation too is not named for that alone. */
const pastSources = (sources: unknown, names: Partial<typeof PAST>) => sourcesIn(sources, names).map((source) => ({ ...source, figures: source.figures.includes(PAST.home_history) ? [] : source.figures }))
/** What is counted in another way, by the line that is. */
const BROKEN = { new_home_loan_rate: 'loans', earlier_home_loan_rate: 'loans', rent_index: 'rents', house_price_index: 'prices', ten_year_yield: 'bonds' } as const
const LOAN = oneOf(...(Object.keys(LOANS_OF) as LoanKind[]))
const EVERY = oneOf<Every>('day', 'month', 'quarter', 'half_year', 'year')
const units = oneOf('percent', 'money', 'years', 'months', 'rooms', 'yes_no'), groups = oneOf('home', 'growth', 'costs', 'letting', 'tax')
const year = (value: unknown, where: string) => { const read = count(value, where); return read > 1000 && read < 3000 ? read : refuse(where) }
const positive = (value: unknown, where: string) => { const read = number(value, where); return read > 0 ? read : refuse(where) }

/** Who published a figure, as short as its line begins: "BIS" of "Source: BIS, residential property prices." Null where that is long. */
function shortName(sources: unknown, figure: string): string | null {
  const source = each(object)(sources, 'sources').find((one, at) => each(words)(one.figures, `sources[${at}].figures`).includes(figure))
  const name = source && words(source.attribution, 'sources.attribution').replace(/^Source:\s*/, '').split(/[,.(;]/)[0].trim()
  return name && name.length <= 24 ? name : null
}

function inputsOf(value: unknown, where: string, keys: readonly string[], sources: unknown): HomeInput[] {
  const sent = new Map(each((item, at): [string, HomeInput] => {
    const raw = object(item, at), key = words(raw.key, `${at}.key`), origin = oneOf('figure', 'assumption', 'none')(raw.origin, `${at}.origin`), start = orNull(number)(raw.value, `${at}.value`)
    if ((start === null) !== (origin === 'none') || (start === null && !MAY_BE_EMPTY.has(key))) refuse(`${at}.value`)
    let published: string | null = null
    if (origin === 'figure') {
      const figure = oneOf(...(Object.keys(FIGURES) as (keyof typeof FIGURES)[]))(raw.figure, `${at}.figure`)
      published = publishedWords(shortName(sources, figure), raw.loanKind === undefined ? FIGURES[figure] : LOANS_OF[LOAN(raw.loanKind, `${at}.loanKind`)], periodOf(day(raw.date, `${at}.date`), EVERY(raw.every, `${at}.every`), `${at}.date`))
    }
    return [key, { key, group: groups(raw.group, `${at}.group`), unit: units(raw.unit, `${at}.unit`), value: start, low: orNull(number)(raw.low, `${at}.low`), high: orNull(number)(raw.high, `${at}.high`), step: positive(raw.step, `${at}.step`), published }]
  })(value, where))
  return keys.map((key) => sent.get(key) ?? refuse(`${where}.${key}`))
}

function pricesOf(value: unknown, sources: unknown): HomeCosts['prices'] {
  const raw = object(value, 'homePrices')
  if (maybe(oneOf('no_source'))(raw.missing, 'homePrices.missing')) return null
  const every = EVERY(raw.every, 'homePrices.every'), dated = (sent: unknown, where: string) => periodOf(day(sent, where), every, where)
  const one = (sent: unknown, where: string): PriceChange => { const read = object(sent, where); return { change: number(read.change, `${where}.change`), from: dated(read.from, `${where}.from`), to: dated(read.to, `${where}.to`) } }
  const changes = each((item, where) => {
    const read = object(item, where), worst = one(read.worst, `${where}.worst`), best = one(read.best, `${where}.best`)
    if (worst.change > best.change) refuse(where)
    return { years: positive(count(read.years, `${where}.years`), `${where}.years`), separate: positive(count(read.separate, `${where}.separate`), `${where}.separate`), worst, best, latest: one(read.latest, `${where}.latest`) }
  })(raw.changes, 'homePrices.changes')
  if (changes.some(({ years }, at) => at > 0 && years <= changes[at - 1].years)) refuse('homePrices.changes')
  return { from: dated(raw.from, 'homePrices.from'), by: shortName(sources, 'home_price_changes'), changes }
}

function pastOf(value: unknown): PastHomes {
  const raw = object(value, 'history'), missing = maybe(oneOf(...NO_HISTORY))(raw.missing, 'history.missing')
  if (missing) return { missing }
  const rate = (sent: unknown, where: string) => { const read = orNull(number)(sent, where); return read === null ? null : read / 100 }
  const withLoan = flag(raw.withLoan, 'history.withLoan'), loans = each((item, where) => { const one = object(item, where); return { kind: LOAN(one.kind, `${where}.kind`), from: year(one.from, `${where}.from`), to: year(one.to, `${where}.to`) } })(raw.loans, 'history.loans')
  oneOf('people_who_already_rent')(raw.rentsOf, 'history.rentsOf')
  if (withLoan !== loans.length > 0) refuse('history.loans')
  const years = each((item, where) => {
    const one = object(item, where), bond = rate(one.bondYield, `${where}.bondYield`)
    return { year: year(one.year, `${where}.year`), price: positive(one.price, `${where}.price`), rent: positive(one.rent, `${where}.rent`), loanRate: rate(one.loanRate, `${where}.loanRate`), bondYield: bond, highInflation: orNull(flag)(one.highInflation, `${where}.highInflation`), noLoanRate: maybe(oneOf(...NO_LOAN_RATE))(one.noLoanRate, `${where}.noLoanRate`) }
  })(raw.years, 'history.years'), known = new Map(years.map((one) => [one.year, one]))
  const newest = object(raw.now, 'history.now'), newestOf = (key: string) => periodOf(day(newest[`${key}Date`], `history.now.${key}Date`), EVERY(newest[`${key}Every`], `history.now.${key}Every`), `history.now.${key}Date`)
  const now = { price: positive(newest.price, 'history.now.price'), rent: positive(newest.rent, 'history.now.rent'), priceDate: newestOf('price'), rentDate: newestOf('rent') }
  const boughtIn = (item: Raw, where: string, held: number, loan: boolean): Bought => {
    const bought = each(year)(item.bought, `${where}.bought`)
    // Each of them has every year until the home is sold, and the rates that it is worked out with.
    for (const first of bought) {
      for (let after = 0; after <= held; after++) if (!known.has(first + after)) refuse(`${where}.bought`)
      for (let after = 0; after < held; after += 10) if (known.get(first + after)!.bondYield === null) refuse(`${where}.bought`)
      if (loan && known.get(first)!.loanRate === null) refuse(`${where}.bought`)
    }
    // `separate` is said beside the years, so there is one where they are.
    return { separate: bought.length ? positive(count(item.separate, `${where}.separate`), `${where}.separate`) : 0, bought }
  }
  // The rates of both lines of loans are one thing to the reader. Sent only where there is one.
  const breaks: Record<(typeof BROKEN)[keyof typeof BROKEN], InstrumentDate[]> = { loans: [], rents: [], prices: [], bonds: [] }
  for (const { line, from } of each((item, where) => {
    const one = object(item, where)
    return { line: BROKEN[oneOf(...(Object.keys(BROKEN) as (keyof typeof BROKEN)[]))(one.figure, `${where}.figure`)], from: breaksOf(one, where, 'month').breaks ?? refuse(`${where}.breaks`) }
  })(raw.breaks ?? [], 'history.breaks')) breaks[line] = [...new Set([...breaks[line], ...from])].sort()
  const holds = each((item, where) => {
    const one = object(item, where), held = positive(count(one.years, `${where}.years`), `${where}.years`), inFull = boughtIn(object(one.inFull, `${where}.inFull`), `${where}.inFull`, held, false)
    return inFull.bought.length ? { years: held, ...boughtIn(one, where, held, withLoan), inFull } : refuse(`${where}.inFull`)
  })(raw.holds, 'history.holds')
  if (!holds.length) refuse('history.holds')
  // A year without a yield starts no home and no second bond, as was just seen.
  return { withLoan, loans, breaks, now, holds, years: years.map((one) => ({ ...one, bondYield: one.bondYield ?? 0 })) }
}

/** Null where the country has no home prices: neither chapter has then anything to stand on. */
export function readHomeCosts(payload: unknown, id: string): HomeCosts | null {
  const { raw, name } = headOf(payload, id, 'country')
  if (maybe(oneOf('no_home_prices'))(raw.missing, 'missing')) return null
  const { sources } = raw, buying = inputsOf(raw.buying, 'buying', BUYING_KEYS, sources), currency = orNull(words)(raw.currency, 'currency'), byRoom = object(raw.byRoom, 'byRoom')
  const price = buying.find(({ key }) => key === 'price')!
  if (price.value !== null && price.value <= 0) refuse('buying.price')
  const average = maybe(object)(raw.averagePrice, 'averagePrice'), rent = maybe(object)(raw.averageRent, 'averageRent'), latest = maybe(object)(object(raw.inflation, 'inflation').latest, 'inflation.latest'), kind = oneOf(...(Object.keys(KINDS) as KindOfHome[])), invested = oneOf(...(Object.keys(INVESTMENTS) as Investment[]))
  return {
    name, currency, buying, letting: inputsOf(raw.letting, 'letting', LETTING_KEYS, sources), byRoom: { emptyMonths: number(byRoom.emptyMonths, 'byRoom.emptyMonths'), upkeep: number(byRoom.upkeep, 'byRoom.upkeep') },
    investments: each((item, where) => { const one = object(item, where); return { key: invested(one.key, `${where}.key`), value: orNull(number)(one.value, `${where}.value`) } })(raw.investments, 'investments'),
    kinds: each((item, where) => { const one = object(item, where); return { key: kind(one.key, `${where}.key`), price: positive(one.price, `${where}.price`), rent: positive(one.rent, `${where}.rent`) } })(raw.kinds, 'kinds'),
    average: price.value === null && average ? averageOf(average) : null, averageRent: rent && rentOf(rent), inflation: latest && { year: year(latest.year, 'inflation.latest.year'), value: number(latest.value, 'inflation.latest.value') }, prices: pricesOf(raw.homePrices, sources), past: pastOf(raw.history), sources: { today: sourcesIn(sources, TODAY), past: pastSources(sources, PAST), first: sourcesIn(sources, FIRST), letPast: pastSources(sources, { home_history: PAST.home_history }) },
  }
}

/** An average that is not the price of a home, or is too old to be the one of now. */
function averageOf(one: Raw): string {
  const at = 'averagePrice'
  return averageWords(positive(one.value, `${at}.value`), words(one.currency, `${at}.currency`), oneOf('home', 'square metre')(one.per, `${at}.per`), periodOf(day(one.date, `${at}.date`), EVERY(one.every, `${at}.every`), `${at}.date`))
}

/** What a month of rent costs, of the homes that the source counts. */
function rentOf(one: Raw): string {
  const at = 'averageRent', homes = oneOf(...(Object.keys(HOMES_LET) as (keyof typeof HOMES_LET)[]))(one.homes, `${at}.homes`)
  return averageRentWords(positive(one.value, `${at}.value`), words(one.currency, `${at}.currency`), oneOf('home', 'square metre')(one.per, `${at}.per`), homes, periodOf(day(one.date, `${at}.date`), EVERY(one.every, `${at}.every`), `${at}.date`))
}
