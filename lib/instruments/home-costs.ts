import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit } from './view'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue, listed } from './format'
import { aheadFrom, BOND_YEARS, bondsOver, boughtIn, compare, evenHomePrices, evenLetting, evenRent, letHome, loanOf, lostMoney, returnOf, steady, withoutRate, type Home, type Letting, type PastYear, type Spent, type Years } from './home-costs-math'
import { RECOUNTED, recountedNote } from './recounted'

/**
 * Buying and renting, and letting a home: what the backend starts a country with, what the reader changes of it, and every
 * figure and word of the two chapters. The arithmetic is in `home-costs-math.ts`. The same for every country: one without
 * an average price is counted in % of the price, one without a loan rate is bought without a loan.
 */

/* ---------- What a country begins with ---------- */

export type HomeUnit = 'percent' | 'money' | 'years' | 'months' | 'rooms' | 'yes_no'
export type HomeInput = {
  key: string
  group: string
  unit: HomeUnit
  /** Null where nobody publishes it and nothing is assumed: the reader adds it. */
  value: number | null
  low: number | null
  high: number | null
  step: number
  /** Of a published one: who, what of, and when. */
  published: string | null
}
export const BUYING_KEYS = ['rent', 'price', 'years', 'own_money', 'home_prices', 'invested', 'loan_rate', 'rents', 'invests_difference', 'upkeep', 'building_fees', 'cost_of_buying', 'cost_of_selling', 'yearly_tax', 'insurance', 'loan_years', 'tax_on_gains'] as const
export const LETTING_KEYS = ['let_by_room', 'rooms', 'room_rent', 'own_money', 'empty_months', 'management', 'cost_of_buying', 'tax_on_rent', 'loss_off_salary', 'salary_tax', 'tax_on_gain'] as const
export const MAY_BE_EMPTY: ReadonlySet<string> = new Set(['rent', 'price', 'loan_rate'])
export const INVESTMENTS = { government_bonds: 'Government bonds', shares: 'Shares', savings: 'Savings' } as const
export type Investment = keyof typeof INVESTMENTS
export const KINDS = { house: { name: 'House', note: 'The home above' }, flat: { name: 'Flat', note: 'Assumption' }, room: { name: 'Room', note: 'Price of a studio' } } as const
export type KindOfHome = keyof typeof KINDS
/** In % a year. The dates are the quarter bought and the same one so many years later. */
export type PriceChange = { change: number; from: InstrumentDate; to: InstrumentDate }
export type PriceChanges = { years: number; /** How many of them fit one after the other. */ separate: number; worst: PriceChange; best: PriceChange; latest: PriceChange }
export const NO_HISTORY = ['no_home_prices', 'no_rents', 'no_yields', 'prices_too_old', 'rents_too_old', 'prices_counted_anew', 'rents_counted_anew', 'too_short'] as const
/** Why a year has no loan rate: it is counted in another way from a month inside it, or nobody published all of it. */
export const NO_LOAN_RATE = ['counted_anew', 'not_published'] as const
/** What a rate of home loans is of. */
export const LOANS_OF = {
  new_and_renegotiated: 'new and renegotiated home loans', new_with_commissions: 'new home loans, commissions included', new_from_mortgage_institutions: 'new loans from mortgage institutions',
  existing: 'home loans still being paid, older ones too', homes_and_other_property: 'all mortgages, on homes and on other property, average of the year',
} as const
export type LoanKind = keyof typeof LOANS_OF
/** Which homes an average rent is of. */
export const HOMES_LET = { recent_tenancies: 'homes let this year or last', all_let: 'all homes let, under old and new contracts', new_contracts: 'new contracts' } as const
export type Bought = { /** How many of them fit one after the other. */ separate: number; bought: readonly number[] }
export type PastHomes = { missing: typeof NO_HISTORY[number] } | {
  withLoan: boolean
  /** Which loans the rates of those years are of, the oldest first. Two stretches are of different loans. */
  loans: readonly { kind: LoanKind; from: number; to: number }[]
  years: readonly (PastYear & { highInflation: boolean | null; noLoanRate: typeof NO_LOAN_RATE[number] | null })[]
  /** Since when each is counted in another way, by month. Of rents and prices it is why the past begins where it does, and of bonds why a year of buying is not there. */
  breaks: Readonly<Record<'loans' | 'rents' | 'prices' | 'bonds', readonly InstrumentDate[]>>
  /** The newest figure of both indexes. The rent and the price of today are moved back from it. */
  now: { price: number; rent: number; priceDate: InstrumentDate; rentDate: InstrumentDate }
  /** The years of buying by how long the home is kept: with a loan, where the past has loans, and for who pays in full, who needs no loan rate. */
  holds: readonly ({ years: number; inFull: Bought } & Bought)[]
}
export type HomeCosts = {
  name: string
  /** Of the prices of the country. Null where none is known. */
  currency: string | null
  buying: readonly HomeInput[]
  letting: readonly HomeInput[]
  byRoom: { emptyMonths: number; upkeep: number }
  /** What the money of who rents can be in. Null where the reader says what it returns. */
  investments: readonly { key: Investment; value: number | null }[]
  kinds: readonly { key: KindOfHome; price: number; rent: number }[]
  /** The average price where it is not of one home, in words. */
  average: string | null
  /** What a month of rent costs on average, in words: of which homes, per what and when. It starts nothing. */
  averageRent: string | null
  /** Of the last whole year. Null where it is not known, or ended long ago. */
  inflation: { year: number; value: number } | null
  prices: { from: InstrumentDate; by: string | null; changes: readonly PriceChanges[] } | null
  past: PastHomes
  /** By block. */
  sources: { today: IndicatorSources; past: IndicatorSources; /** Of letting, which rests on fewer of them. */ first: IndicatorSources; letPast: IndicatorSources }
}

/* ---------- What the reader changes ---------- */

/** `set`: values by the id of their row, in the units of the answer. `own`: the rows the reader wrote in. */
export type HomeChanges = { set: Readonly<Record<string, number>>; own: readonly string[]; invested: Investment }
export const UNCHANGED: HomeChanges = { set: {}, own: [], invested: 'government_bonds' }
/** The rows of buying are `b:`, those of letting `l:`, and of letting by the room `r:`. A return is of what the money is in. */
const investedId = (invested: Investment) => `i:${invested}`

type Values = { buying: Record<string, number>; price: number | null; loanRate: number | null; letting: Record<string, number>; room: { empty_months: number; upkeep: number } }
export function valuesOf(costs: HomeCosts, { set, invested }: HomeChanges): Values {
  const read = (list: readonly HomeInput[], at: string) => Object.fromEntries(list.flatMap(({ key, value }) => { const now = set[`${at}:${key}`] ?? value; return now === null ? [] : [[key, now]] }))
  const buying = read(costs.buying, 'b'), kept = costs.investments.find(({ key }) => key === invested)?.value
  buying.invested = set[investedId(invested)] ?? kept ?? buying.invested
  return {
    buying, price: buying.price ?? null, loanRate: buying.loan_rate ?? null, letting: read(costs.letting, 'l'),
    room: { empty_months: set['r:empty_months'] ?? costs.byRoom.emptyMonths, upkeep: set['r:upkeep'] ?? costs.byRoom.upkeep },
  }
}

const share = (percent: number) => percent / 100
export const homeOf = ({ buying: b, price, loanRate }: Values): Home => ({
  price: price ?? 100, rent: share(b.rent), own: loanRate === null ? 1 : share(b.own_money), buying: share(b.cost_of_buying), selling: share(b.cost_of_selling), upkeep: share(b.upkeep), insurance: share(b.insurance),
  yearlyTax: share(b.yearly_tax), fees: share(b.building_fees), loanRate: share(loanRate ?? 0), loanYears: b.loan_years, taxOnGains: share(b.tax_on_gains), investsDifference: b.invests_difference === 1,
})
export const lettingOf = ({ buying: b, letting: l, loanRate, room }: Values, byRoom = l.let_by_room === 1): Letting => ({
  own: loanRate === null ? 1 : share(l.own_money), buying: share(l.cost_of_buying), upkeep: share(byRoom ? room.upkeep : b.upkeep), share: byRoom ? l.rooms * share(l.room_rent) : 1, emptyMonths: byRoom ? room.empty_months : l.empty_months,
  management: share(l.management), taxOnRent: share(l.tax_on_rent), lossOff: l.loss_off_salary === 1 ? share(l.salary_tax) : 0, taxOnGain: share(l.tax_on_gain),
})
const pathOf = ({ buying: b }: Values) => steady(share(b.home_prices), share(b.rents), share(b.invested))

/** Rent and fees that are written in money keep their amount when the price changes. */
const IN_MONEY = ['rent', 'building_fees'] as const
/** How far from a value that the reader added the two others are that show how much it moves the result: a part of it, or points. */
const APART: Readonly<Record<string, (value: number) => [number, number]>> = { 'b:rent': (value) => [value * 0.8, value * 1.2], 'b:price': (value) => [value * 0.8, value * 1.2], 'b:loan_rate': (value) => [Math.max(0, value - 1), value + 1] }
/** One value as the reader leaves it. `null` puts back what it began with. */
export function changed(costs: HomeCosts, changes: HomeChanges, id: string, value: number | null): HomeChanges {
  const set = { ...changes.set }, before = valuesOf(costs, changes)
  if (value === null) delete set[id]; else set[id] = value
  const after = valuesOf(costs, { ...changes, set })
  if (id === 'b:price' && before.price !== null && after.price !== null) for (const key of IN_MONEY) if (before.buying[key] !== undefined) set[`b:${key}`] = (before.buying[key] * before.price) / after.price
  // Money is in what has a return: one that is taken back puts it in the bonds again.
  const invested = Object.hasOwn(INVESTMENTS, id.slice(2)) && id.startsWith('i:') && value === null && !costs.investments.some((one) => id === investedId(one.key) && one.value !== null) ? 'government_bonds' : changes.invested
  return { ...changes, invested, set, own: [...changes.own.filter((one) => one !== id), ...(value === null ? [] : [id])] }
}
/** What the money of who rents is in. Null where it needs a return first, which only the reader can say. */
export const investedIn = (costs: HomeCosts, changes: HomeChanges, invested: Investment, value?: number): HomeChanges | null => {
  if (value !== undefined) return { ...changed(costs, changes, investedId(invested), value), invested }
  return changes.set[investedId(invested)] !== undefined || invested === 'government_bonds' || costs.investments.some((one) => one.key === invested && one.value !== null) ? { ...changes, invested } : null
}
/** The ids of each chapter's own rows, seen or hidden by another choice. */
const CHAPTER_ROWS = { buying: /^[bi]:/, letting: /^[lr]:/ } as const
export type HomeChapter = keyof typeof CHAPTER_ROWS
/** Whether anything of a chapter is not as it began, on the page or not. */
export const isChanged = ({ own, invested }: HomeChanges, chapter: HomeChapter) => own.some((id) => CHAPTER_ROWS[chapter].test(id)) || (chapter === 'buying' && invested !== UNCHANGED.invested)
/** Every value of a chapter as it began. What the reader changed in the other one stays. */
export function resetIn({ set, own, invested }: HomeChanges, chapter: HomeChapter): HomeChanges {
  const kept = (id: string) => !CHAPTER_ROWS[chapter].test(id)
  return { set: Object.fromEntries(Object.entries(set).filter(([id]) => kept(id))), own: own.filter(kept), invested: chapter === 'buying' ? UNCHANGED.invested : invested }
}

/* ---------- How figures are written ---------- */

const PERCENT: InstrumentUnit = { kind: 'percent', decimals: 1 }
const A_YEAR = 'a year', OF_PRICE = 'of the price a year'
export const percent = (value: number, decimals = 1) => formatInstrumentValue(value, { kind: 'percent', decimals })
const signed = (value: number) => formatSignedInstrumentValue(value, PERCENT)
/** A price that the reader adds where no money is known is a number alone. */
const moneyUnit = (currency: string | null): InstrumentUnit => (currency ? { kind: 'money', currency, decimals: 0 } : { kind: 'index', decimals: 0 })
const amountUnit = (inMoney: boolean, currency: string | null) => (inMoney ? moneyUnit(currency) : PERCENT)
/** As many decimals as it was given with, and no fewer than its step has. */
const decimalsOf = (value: number) => (String(Number(value.toFixed(2))).split('.')[1] ?? '').length
const trimmed = (value: number) => percent(value, decimalsOf(value))
const precise = (value: number, step: number) => percent(value, Math.min(2, Math.max(decimalsOf(step), decimalsOf(value))))
const yearOf = (date: InstrumentDate) => Number(date.slice(0, 4))
/** "1978–88". */
const formatFullYears = (from: number, to: number) => `${from}\u2013${String(to).slice(2)}`
const upper = (words: string) => words[0].toUpperCase() + words.slice(1)

/** A figure beside a chart. `down`: it is a loss. */
export type HomeStat = { label: string; value: string; note?: string; down?: boolean }
/** What is written in the place of a yearly rate that there is not: in words of their own, and where a number would be. */
const NO_RATE = { all: { said: 'Less than nothing came back', short: 'All lost' }, several: { said: 'No single yearly rate', short: 'No single yearly rate' } } as const
type Rate = { rate: number | null; /** In its place. */ none: typeof NO_RATE[keyof typeof NO_RATE] }
const rateOf = (flows: readonly number[]): Rate => { const rate = returnOf(flows); return { rate: rate === null ? null : rate * 100, none: NO_RATE[withoutRate(flows) ?? 'all'] } }
const rateWords = ({ rate, none }: Rate) => (rate === null ? none.said : `${percent(rate)} ${A_YEAR}`)
/** In the place of a column: of the loan first, whose flows are the ones that can have no rate. */
const noneOf = (loan: Rate | null, without: Rate) => (loan?.rate === null ? loan : without).none.short
const down = (value: string) => (/^−.*[1-9]/.test(value) ? { down: true } : {})

/* ---------- The whole view ---------- */

export type MoverRow = {
  id: string
  label: string
  /** What it is of, and whose figure. */
  small: string
  unit: HomeUnit
  /** As it is written: money a month where the price is known. Null: the reader adds it. */
  value: number | null
  text: string | null
  published: boolean
  step: number
  /** The next value is a whole number of steps. */
  whole: boolean
  least: number
  most: number
  /** From what is written back to the units of the answer. */
  scale: number
  /** The result at the two ends, and what each end is. A null result is one that cannot be said. */
  ends: { result: number | null; text: string }[] | null
  /** In the place of the bar, where one of its ends has no rate: what each end gives. */
  unsaid: string | null
}
export type MoverGroup = { title: string; rows: MoverRow[] }

const GROUPS: Readonly<Record<string, string>> = { home: 'The home', growth: 'Growth and rates, a year', costs: 'Costs', letting: 'Letting', tax: 'Tax' }
/** What each row is called, what it is counted in, and how far it can go. */
const ROWS: Readonly<Record<string, { label: string; basis?: string; within: readonly [number, number] }>> = {
  'b:rent': { label: 'Rent for the same home', basis: '% of the price a year', within: [0, 100] },
  'b:price': { label: 'Home price', within: [1, 1e12] },
  'b:years': { label: 'Years in the home', within: [1, 30] },
  'b:own_money': { label: 'Own money', basis: '% of the price', within: [0, 100] },
  'b:home_prices': { label: 'Home prices', within: [-20, 20] },
  'b:invested': { label: 'Return on money invested', within: [-20, 50] },
  'b:loan_rate': { label: 'Loan rate', within: [0, 50] },
  'b:rents': { label: 'Rents', within: [-20, 20] },
  'b:invests_difference': { label: 'Renter invests the difference', within: [0, 1] },
  'b:upkeep': { label: 'Upkeep', basis: '% of the price a year', within: [0, 20] },
  'b:building_fees': { label: 'Building fees', basis: '% of the price a year', within: [0, 20] },
  'b:cost_of_buying': { label: 'Costs of buying', basis: '% of the price', within: [0, 50] },
  'b:cost_of_selling': { label: 'Costs of selling', basis: '% of the price', within: [0, 50] },
  'b:yearly_tax': { label: 'Yearly tax', basis: '% of the price', within: [0, 20] },
  'b:insurance': { label: 'Insurance', basis: '% of the price a year', within: [0, 20] },
  'b:loan_years': { label: 'Length of the loan', within: [1, 50] },
  'b:tax_on_gains': { label: 'Tax on gains', basis: 'on money invested only', within: [0, 100] },
  'l:let_by_room': { label: 'Homes let', within: [0, 1] },
  'l:rooms': { label: 'Rooms', within: [1, 20] },
  'l:room_rent': { label: 'Rent of a room', basis: '% of the rent of the whole home', within: [0, 500] },
  'l:own_money': { label: 'Own money', basis: '% of the price', within: [0, 100] },
  'l:empty_months': { label: 'Empty months', basis: 'a year', within: [0, 12] },
  'r:empty_months': { label: 'Empty months', basis: 'a year', within: [0, 12] },
  'r:upkeep': { label: 'Upkeep', basis: '% of the price a year', within: [0, 20] },
  'l:management': { label: 'Management', basis: '% of the rent', within: [0, 100] },
  'l:cost_of_buying': { label: 'Costs of buying', basis: '% of the price', within: [0, 50] },
  'l:tax_on_rent': { label: 'Tax on rent', basis: 'after costs', within: [0, 100] },
  'l:loss_off_salary': { label: 'Loss taken off salary', within: [0, 1] },
  'l:salary_tax': { label: 'Tax on the salary', within: [0, 100] },
  'l:tax_on_gain': { label: 'Tax on the gain', basis: 'not counted at 0%', within: [0, 100] },
}
/** 1, 2 or 5 and noughts, the nearest to an amount. */
function roundStep(amount: number): number {
  const size = 10 ** Math.floor(Math.log10(amount)), of = amount / size
  return size * (of < 1.5 ? 1 : of < 3.5 ? 2 : of < 7.5 ? 5 : 10)
}

const withRent = (values: Values, rent: number): Values => ({ ...values, buying: { ...values.buying, rent } })
/** What the rent is called that the page works out until the reader writes one. */
const SAME_RENT = 'rent at which both have the same'

/** Everything the two chapters say with the values as they are now. */
export function homeView(costs: HomeCosts, changes: HomeChanges) {
  const given = valuesOf(costs, changes), worked = given.buying.rent === undefined ? evenRent(homeOf(withRent(given, 0)), pathOf(given), Math.round(given.buying.years)) : null
  /** Where the rent is from: a figure, the one worked out, or nowhere. What is changed one by one is compared at the same rent, which is an amount where the price is known. */
  const rentIs = given.buying.rent !== undefined ? 'given' : worked === null ? 'missing' : 'worked', rented = (of: Values) => (of.buying.rent === undefined ? withRent(of, (worked ?? 0) * 100 * (given.price ?? 1) / (of.price ?? given.price ?? 1)) : of)
  const values = rented(given), atRent = rentIs === 'worked' ? `, at the ${SAME_RENT}` : '', { currency, name } = costs, inMoney = values.price !== null, unit = amountUnit(inMoney, currency)
  const amount = (value: number) => formatInstrumentValue(value, unit), monthly = inMoney ? (value: number) => `${amount(value)} a month` : (value: number) => `${amount(value * 12)} a year`
  const home = homeOf(values), path = pathOf(values), letting = lettingOf(values), years = Math.round(values.buying.years), withLoan = values.loanRate !== null && home.own < 1, letWithLoan = values.loanRate !== null && letting.own < 1
  const bonds = changes.invested === 'government_bonds' && !changes.own.includes('i:government_bonds') && costs.buying.find(({ key }) => key === 'invested')!.published !== null
  /** Who has more, and by how much. */
  const more = (difference: number) => (/[1-9]/.test(amount(difference)) ? `${difference > 0 ? 'the owner' : 'the renter'} has ${amount(Math.abs(difference))} ${inMoney ? '' : 'of the price '}more` : 'both have the same')
  const from = (homes: Home, along: Years) => { const { year, ever } = aheadFrom(homes, along); return { year, ever, headline: year !== null ? `The owner has more from year ${year}` : ever ? 'The renter has more after 30 years' : 'The owner never has more in 30 years' } }

  /* Bought today */
  const last = years > 20 ? 30 : 20, line = compare(home, path, 30), changesOf = costs.prices?.changes ?? [], at = changesOf.find((one) => one.years === years)
  const ownerAt = (change: number, after: number) => compare(home, { ...path, value: (year) => (1 + share(change)) ** year }, after).owner[after]
  const band: { year: number; low: number; high: number }[] = changesOf.length ? [{ year: 0, low: line.owner[0], high: line.owner[0] }] : []
  for (const one of changesOf) if (one.years <= last && one.years === band.length) { const ends = [ownerAt(one.worst.change, one.years), ownerAt(one.best.change, one.years)]; band.push({ year: one.years, low: Math.min(...ends), high: Math.max(...ends) }) }
  const today = from(home, path), growth = costs.buying.find(({ key }) => key === 'home_prices')!, since = costs.prices ? yearOf(costs.prices.from) : null
  const rentEven = evenRent(home, path, years), pricesEven = evenHomePrices(home, path, years, share(values.buying.home_prices)), { amount: borrowed, payment } = loanOf(home), counted = inMoney ? '' : ', % of the price paid'
  const stretch = (kind: string, one: PriceChange) => `${kind} ${years === 1 ? 'year' : `${years} years`}, ${formatFullYears(yearOf(one.from), yearOf(one.to))}, prices ${signed(one.change)} a year: ${more(ownerAt(one.change, years) - line.renter[years])}.`
  const other = (change: number) => {
    const { year, ever } = from(home, { ...path, value: (after) => (1 + share(change)) ** after })
    return year !== null ? { from: true, said: `the owner has more from year ${year}`, after: `from year ${year}` } : ever ? { from: false, said: 'the owner has more for some years, not to the end of 30', after: 'not to the end of 30 years' } : { from: false, said: 'the owner never has more in 30 years', after: 'never in 30 years' }
  }
  /** From when the owner has more at two changes in home prices. The second takes its verb from the first only where that one has a year. */
  const atBoth = (high: number, low: number) => {
    const [one, two] = [high, low].map(other), [up, down] = [high, low].map((change) => percent(change, decimalsOf(change)))
    return !one.from && one.said === two.said ? `At ${up} or ${down} a year, ${one.said}.` : `At ${up} a year, ${one.said}. At ${down}, ${one.from ? two.after : two.said}.`
  }
  const said = [
    ...(rentIs === 'worked' && home.investsDifference ? ['With a lower rent the renter has more, with a higher one the owner.'] : []),
    ...(at ? [stretch('Worst', at.worst), stretch('Best', at.best)] : []),
    ...(growth.high !== null && growth.low !== null ? [atBoth(growth.high, growth.low)] : []),
    ...(at && since !== null ? [overlap(years, at.separate, since)] : []),
  ]
  const start = (key: string) => costs.buying.find((one) => one.key === key)?.value ?? null, far = farFrom(costs, start('home_prices'))
  const boughtToday = {
    about: `What each has left if the home is sold that year${withLoan ? '' : ', bought without a loan'}${inMoney ? '' : ', in % of the price paid'}`,
    headline: rentIs === 'worked' ? `Both have the same in year ${years}, at a rent of ${monthly((home.rent * home.price) / 12).replace(' a year', ' of the price a year')}` : today.headline, years, last, crossing: rentIs !== 'worked' && today.year !== null && today.year <= last ? today.year : null, owner: line.owner.slice(0, last + 1), renter: line.renter.slice(0, last + 1), band, unit, amount,
    legend: { owner: `Owner, home prices ${values.buying.home_prices < 0 ? 'down' : 'up'} ${trimmed(Math.abs(values.buying.home_prices))} a year`, band: band.length > 1 ? `Owner, worst to best price change over as many years, since ${since}` : null, renter: 'Renter who invests' },
    said,
    note: [...(far ? [`${far}. Home prices and rents start at ${trimmed(start('home_prices')!)} a year here, as in every country.`] : []), `${values.buying.tax_on_gains ? 'After' : 'Before'} tax on gains of the money invested. No tax on gains is counted on the owner’s home.${band.length > 1 ? ' Price changes are before inflation.' : ''}`, ...(withLoan ? ['The loan keeps its first rate to the end.'] : []), 'One home can do much better or worse than the average.'].join(' '),
    stats: [
      { label: `Owner, year ${years}`, value: amount(line.owner[years]), note: `Home sold${withLoan ? ', loan repaid' : ''}${counted}`, ...down(amount(line.owner[years])) },
      { label: `Renter, year ${years}`, value: amount(line.renter[years]), note: `${home.investsDifference ? 'Own money and the monthly difference, invested' : 'Own money, invested'}`, ...down(amount(line.renter[years])) },
      ...(rentEven === null ? [] : [{ label: `Rent at which both have the same, year ${years}`, value: monthly((rentEven * home.price) / 12), note: inMoney ? `${percent(rentEven * 100)} ${OF_PRICE}` : 'Of the price paid' }]),
      ...(pricesEven === null ? [] : [{ label: 'Home price change at which both have the same', value: `${percent(pricesEven * 100)} ${A_YEAR}`, note: `Year ${years}` }]),
      ...(withLoan ? [{ label: 'Loan payment', value: monthly(payment), note: `${amount(borrowed)}${inMoney ? '' : ' of the price'} over ${home.loanYears} years` }] : []),
    ] satisfies HomeStat[],
  }

  /* What moves the result, and the return */
  const inputs = new Map<string, HomeInput>([...costs.buying.map((one) => [`b:${one.key}`, one] as [string, HomeInput]), ...costs.letting.map((one) => [`l:${one.key}`, one] as [string, HomeInput])])
  const upkeep = inputs.get('b:upkeep')!, empty = inputs.get('l:empty_months')!
  inputs.set('r:upkeep', { ...upkeep, value: costs.byRoom.upkeep, group: 'letting', published: null })
  inputs.set('r:empty_months', { ...empty, value: costs.byRoom.emptyMonths })
  const lead = (now: HomeChanges) => { const v = rented(valuesOf(costs, now)), after = Math.round(v.buying.years), { owner, renter } = compare(homeOf(v), pathOf(v), after); return owner[after] - renter[after] }
  const returns = (v: Values, one = lettingOf(v)) => rateOf(letHome(homeOf(v), one, pathOf(v), Math.round(v.buying.years)).flows)
  const rowOf = (id: string, result: (now: HomeChanges) => number | Rate): MoverRow => {
    const input = inputs.get(id)!, { label, basis, within } = ROWS[id], key = id.slice(2), own = id === 'b:invested' ? investedId(changes.invested) : id
    const now = id === 'b:invested' ? values.buying.invested : changes.set[id] ?? input.value, [low, high] = now !== null && input.low === null && APART[id] ? APART[id](now) : [input.low, input.high], mine = changes.own.includes(own), money = inMoney && (IN_MONEY as readonly string[]).includes(key) && id.startsWith('b:')
    const scale = money ? 1200 / values.price! : 1, step = money ? roundStep(input.step / scale) : input.step, shares = id === 'b:invested' && changes.invested !== 'government_bonds'
    const write = (value: number) => (id === 'l:let_by_room' ? (value ? 'By room' : 'Whole') : input.unit === 'yes_no' ? (value ? 'Yes' : 'No') : money ? amount(value / scale) : input.unit === 'money' ? formatInstrumentValue(value, moneyUnit(currency)) : input.unit === 'percent' ? precise(value, input.step) : key === 'loan_years' ? `${value} years` : String(Number(value.toFixed(2))))
    const began = input.published && !shares ? input.published : null
    const whose = id === 'b:rent' && now === null ? 'Your rent' : mine || input.value === null ? 'Your figure' : began ?? 'Assumption'
    const counted = [whose, money ? 'a month' : basis, shares ? INVESTMENTS[changes.invested].toLowerCase() : undefined, id === 'l:let_by_room' ? `whole home or ${values.letting.rooms} rooms at ${inMoney ? amount((home.price * home.rent * share(values.letting.room_rent)) / 12) : `${trimmed(values.letting.room_rent)} of its rent`}` : undefined, id === 'l:loss_off_salary' ? `at a tax rate of ${trimmed(values.letting.salary_tax)}` : undefined].filter(Boolean).join(', ')
    const small = [counted, mine && began ? `${began}: ${write(input.value!)}` : '', id === 'b:home_prices' || id === 'b:rents' ? farFrom(costs, input.value) : '', id === 'b:home_prices' ? moved(costs.prices, years) : '', id === 'b:price' && now === null && costs.average ? costs.average : '', id === 'b:rent' && worked !== null ? `Both have the same at ${monthly((worked * home.price) / 12)}` : '', id === 'b:rent' && costs.averageRent ? costs.averageRent : ''].filter(Boolean).join('. ')
    const ends = rentIs === 'missing' || now === null || low === null || high === null || !(low < high) ? null : [low, high].map((end) => { const came = result(changed(costs, changes, own, end)), text = input.unit === 'percent' && !money ? trimmed(end) : write(end); return typeof came === 'number' ? { result: came, text, said: '' } : { result: came.rate, text, said: came.rate === null ? came.none.short.toLowerCase() : percent(came.rate) } })
    const unsaid = !ends?.some(({ result }) => result === null) ? null : ends[0].said === ends[1].said ? `${ends[0].text} or ${ends[1].text}: ${ends[0].said}` : ends.map(({ text, said }) => `${text}: ${said}`).join(', ')
    return { id: own, label, small, unit: money ? 'money' : input.unit, value: now === null ? null : now / scale, text: now === null ? null : write(now), published: began !== null && !mine, step, whole: money, least: within[0] / scale, most: within[1] / scale, scale, ends: ends && ends.map(({ result, text }) => ({ result, text })), unsaid }
  }
  const lead0 = lead(changes), return0 = returns(values), byRoom = values.letting.let_by_room === 1
  const moves = (ids: readonly string[], result: (now: HomeChanges) => number | Rate): MoverGroup[] => {
    const groups = new Map<string, MoverRow[]>()
    for (const id of ids) { const title = GROUPS[inputs.get(id)!.group] ?? GROUPS.home; groups.set(title, [...(groups.get(title) ?? []), rowOf(id, result)]) }
    return [...groups].map(([title, rows]) => ({ title, rows }))
  }
  const loanRows = ['own_money', 'loan_years'], borrows = values.loanRate !== null
  const movesResult = {
    about: `Owner compared with renter in year ${years}${atRent}${inMoney ? '' : ', in % of the price'}, when one figure changes`, now: `Now, ${more(lead0).replace(/^the /, '')}`, base: rentIs === 'missing' ? null : lead0, unit,
    groups: moves(BUYING_KEYS.filter((key) => borrows || !loanRows.includes(key)).map((key) => `b:${key}`), lead),
  }
  const LETTING_ROWS = ['l:own_money', 'l:let_by_room', ...(byRoom ? ['l:rooms', 'l:room_rent', 'r:empty_months', 'r:upkeep'] : ['l:empty_months']), 'l:cost_of_buying', 'l:management', 'l:tax_on_rent', 'l:tax_on_gain', 'l:loss_off_salary', ...(letting.lossOff > 0 || values.letting.loss_off_salary === 1 ? ['l:salary_tax'] : [])]
  const after = `sold after ${years} ${years === 1 ? 'year' : 'years'}`
  const movesReturn = {
    about: `Return on own money a year, ${after}${atRent}, when one figure changes`, now: `Now, ${return0.rate === null ? return0.none.said.replace(/^./, (letter) => letter.toLowerCase()) : percent(return0.rate)}`, base: rentIs === 'missing' ? null : return0.rate, unit: PERCENT,
    groups: moves(LETTING_ROWS.filter((id) => borrows || id !== 'l:own_money'), (now) => returns(rented(valuesOf(costs, now)))),
  }

  /* Money that does not come back */
  const spent = line.spent[years], rows = (Object.entries(SPENT) as [keyof typeof SPENT, string][]).map(([key, label]) => ({ key, label, value: spent[key] })).filter(({ value }) => value > 0).sort((a, b) => b.value - a.value)
  const gone = { about: `Over ${years} ${years === 1 ? 'year' : 'years'}, bought today${counted}${atRent}`, owner: rows, ownerTotal: rows.reduce((sum, { value }) => sum + value, 0), renter: spent.rent, amount }

  /* House, flat and room */
  const plain = lettingOf(values, false)
  const kinds = costs.kinds.map(({ key, price, rent }) => {
    const one: Home = { ...home, price: (home.price * price) / 100, rent: (home.rent * rent) / price }, even = evenRent(one, path, years), starts = from(one, path), let_ = rateOf(letHome(one, plain, path, years).flows)
    return { key, ...KINDS[key], price: one.price, monthly: (one.price * one.rent) / 12, rent: one.rent * 100, even: even === null ? null : even * 100, evenMonthly: even === null ? null : (even * one.price) / 12, /** At the rent worked out for a home of the whole price, that home has no year of its own. */
      from: rentIs === 'worked' && price === rent ? `Same in year ${years}` : starts.year === null ? 'Never' : `Year ${starts.year}`, let: let_.rate, noLet: let_.none.short }
  })

  /* Letting: the first year, and other home prices */
  const let_ = letHome(home, letting, path, years), first = let_.years[0], alone = { ...letting, own: 1 }, emptyMonths = Number(letting.emptyMonths.toFixed(2))
  const taken = [
    { label: `${emptyMonths === 1 ? 'One empty month' : `${emptyMonths} empty months`}`, value: first.empty }, { label: 'Upkeep', value: first.upkeep }, { label: 'Insurance', value: first.insurance }, { label: 'Yearly tax', value: first.yearlyTax },
    { label: 'Building fees', value: first.fees }, { label: 'Management', value: first.management }, { label: `Tax on rent, ${trimmed(values.letting.tax_on_rent)}`, value: first.tax }, { label: 'Loan payments', value: first.payments },
  ].filter(({ value }) => value > 0)
  const moneyIn = bonds ? 'Government bonds' : changes.invested === 'government_bonds' ? (changes.own.includes('i:government_bonds') ? 'Your figure' : 'Assumption') : INVESTMENTS[changes.invested]
  const interest = letWithLoan ? (letting.lossOff > 0 ? 'Loan interest is taken off the rent for tax.' : 'Loan interest is not taken off the rent for tax, unless a loss is taken off salary.') : undefined
  const firstYear = {
    note: interest,
    byRoom, rent: { label: 'Rent, 12 months', value: first.rent }, taken, most: Math.max(first.rent, first.back, ...taken.map(({ value }) => value)), back: first.back > 0 ? first.back : null, left: first.left, leftLabel: letWithLoan ? 'Left after the loan' : 'Left', amount, about: `Bought to let today${letWithLoan ? '' : ', without a loan'}${counted}${atRent}`,
    stats: [
      { label: 'Year of rent', value: percent((first.rent / home.price) * 100), note: 'Of the price, before costs' },
      { label: 'After costs', value: percent((first.net / (home.price * (1 + letting.buying))) * 100), note: 'Of price and costs of buying, before tax on rent and loan', ...down(percent((first.net / home.price) * 100)) },
      { label: 'Return on own money', value: rateWords(return0), note: `${amount(let_.put)}${inMoney ? '' : ' of the price'} put in, ${after}`, ...down(rateWords(return0)) },
      { label: 'Same money invested', value: `${precise(values.buying.invested, 0.1)} ${A_YEAR}`, note: `${moneyIn}, before tax` },
    ] satisfies HomeStat[],
  }
  const atChange = (change: number) => { const along = { ...path, value: (year: number) => (1 + change) ** year }, rate = (one: Letting) => rateOf(letHome(home, one, along, years).flows), loan = letWithLoan ? rate(letting) : null, without = rate(alone); return { change: change * 100, loan, without, none: noneOf(loan, without) } }
  const others = [-0.04, -0.02, 0, 0.02, 0.04, 0.06].map(atChange), falls = others[1], evenLoan = letWithLoan ? evenLetting(home, letting, path, years, share(values.buying.home_prices)) : null, evenAlone = evenLetting(home, alone, path, years, share(values.buying.home_prices))
  const otherPrices = {
    about: `Return on own money a year, by yearly change in home prices, ${after}${atRent}`, withLoan: letWithLoan, items: others.map((one) => ({ ...one, loan: one.loan?.rate ?? null, without: one.without.rate })),
    stats: [
      ...(evenLoan === null ? [] : [{ label: 'Price change at which nothing is lost, with the loan', value: `${percent(evenLoan * 100)} ${A_YEAR}`, note: 'Below it, less comes back than was put in' }]),
      ...(evenAlone === null ? [] : [{ label: letWithLoan ? 'Without a loan' : 'Price change at which nothing is lost', value: `${percent(evenAlone * 100)} ${A_YEAR}`, ...(letWithLoan ? {} : { note: 'Below it, less comes back than was put in' }) }]),
      letWithLoan ? { label: 'Prices down 2% a year, with the loan', value: rateWords(falls.loan!), note: `Without a loan, ${rateWords(falls.without).replace(/^[LN]/, (letter) => letter.toLowerCase()).replace(` ${A_YEAR}`, '')}`, ...down(rateWords(falls.loan!)) } : { label: 'Prices down 2% a year', value: rateWords(falls.without), ...down(rateWords(falls.without)) },
    ] satisfies HomeStat[],
  }

  return { name, rentIs, inMoney, unit, amount, monthly, today: boughtToday, moves: movesResult, gone, kinds: { about: `Year ${years}, the other figures as above${atRent}${inMoney ? '' : ', in % of the price of the home above'}`, rows: kinds }, first: firstYear, otherPrices, movesReturn, byRoom }
}
export type HomeView = ReturnType<typeof homeView>
const lastViews = new WeakMap<HomeCosts, { changes: HomeChanges; view: HomeView }>()
/** `homeView`, worked out once for both chapters. */
export function sharedView(costs: HomeCosts, changes: HomeChanges): HomeView {
  const last = lastViews.get(costs)
  if (last?.changes === changes) return last.view
  const view = homeView(costs, changes)
  lastViews.set(costs, { changes, view })
  return view
}
/** A value that the reader gives a row: within what it can be, and whole where half of one is nothing, as of years. */
export const settled = ({ least, most, unit }: Pick<MoverRow, 'least' | 'most' | 'unit'>, value: number) => { const within = Math.min(most, Math.max(least, value)); return unit === 'years' || unit === 'rooms' ? Math.round(within) : within }

const SPENT = { interest: 'Loan interest', upkeep: 'Upkeep', selling: 'Costs of selling', buying: 'Costs of buying', yearlyTax: 'Yearly tax', insurance: 'Insurance', fees: 'Building fees' } as const satisfies Partial<Record<keyof Spent, string>>

/** How far the inflation of the last year is from a yearly change that a home begins with, in points, for it to be said beside it. */
const FAR = 3
const farFrom = ({ inflation }: HomeCosts, start: number | null) => (inflation && start !== null && Math.abs(inflation.value - start) > FAR ? `Prices ${inflation.value < 0 ? 'fell' : 'rose'} ${percent(Math.abs(inflation.value))} in ${inflation.year}` : '')

/** What home prices did, beside the change that is assumed. */
function moved(prices: HomeCosts['prices'], years: number): string {
  if (!prices) return ''
  const long = prices.changes.find((one) => one.years === 20)?.latest, over = prices.changes.find((one) => one.years === years)
  const said = [...(long ? [`${percent(long.change)} a year since ${yearOf(long.from)}`] : []), ...(over ? [`over ${years === 1 ? 'a year' : `${years} years`}, ${signed(over.worst.change)} to ${signed(over.best.change)} since ${yearOf(prices.from)}`] : [])]
  return said.length ? `${upper(said.join('; '))}${prices.by ? `, ${prices.by}` : ''}` : ''
}

/** The rows of each group by how much each moves the result as the page opens. They keep that order while the reader changes them; the ones that move nothing yet stand last, but for the rent, which all waits for or is compared at. */
export function orderOf(groups: readonly MoverGroup[]): string[] {
  const swing = ({ id, ends }: MoverRow) => (id === 'b:rent' && !ends ? Infinity : ends ? Math.abs((ends[0].result ?? 0) - (ends[1].result ?? 0)) : -1)
  return groups.flatMap(({ rows }) => rows.map((row, at) => ({ id: row.id, at, by: swing(row) })).sort((a, b) => (a.by === b.by ? a.at - b.at : b.by - a.by)).map(({ id }) => id))
}

/* ---------- The past, year by year ---------- */

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const numberWords = (count: number) => NUMBERS[count] ?? String(count)
/** Stretches that begin one after another are not separate cases: so many are. */
export const overlap = (years: number, separate: number, since: number) => `The ${years === 1 ? '' : `${numberWords(years)} `}years overlap: only ${separate} separate ${separate === 1 ? 'stretch' : 'stretches'} since ${since}.`

export const pastTitle = (years: number, toLet = false) => `Bought ${toLet ? 'to let ' : ''}in each year, sold ${numberWords(years)} years later`
/** In the place of the past where it cannot be worked out. */
export function noPast({ past, prices, name }: HomeCosts, borrows: boolean): { reason: string; also: string | null } | null {
  if ('holds' in past) return heldBy(past, borrows).length ? null : { reason: 'Too few years of loan rates', also: `Paid in full, from ${heldBy(past, false)[0].bought[0]}` }
  const reason = { no_home_prices: `No home prices for ${name}`, no_rents: `No rents for ${name}`, no_yields: `No government bond yields for ${name}`, prices_too_old: `The newest home prices for ${name} are too old`, rents_too_old: `The newest rents for ${name} are too old`,
    prices_counted_anew: `Home prices for ${name} are now counted in another way`, rents_counted_anew: `Rents for ${name} are now counted in another way`, too_short: 'Fewer than five years with every figure' }[past.missing]
  return { reason, also: prices ? `Home prices from ${yearOf(prices.from)}` : null }
}

type Past = Exclude<PastHomes, { missing: string }>
/** The lengths that have a year of buying, for who borrows or pays in full. */
const heldBy = ({ withLoan, holds }: Past, borrows: boolean) => holds.map(({ years, inFull, ...loan }) => ({ years, ...(borrows && withLoan ? loan : inFull) })).filter(({ bought }) => bought.length)
/** Whether the past is bought with a loan, of the home that is lived in and of the one let. */
export const borrowsIn = (costs: HomeCosts, changes: HomeChanges, toLet: boolean) => { const { past } = costs, values = valuesOf(costs, changes); return 'holds' in past && past.withLoan && values.loanRate !== null && (toLet ? lettingOf(values) : homeOf(values)).own < 1 }
/** From when the past is known, for who borrows and who does not. */
const sinceWhen = (past: Past, held: number, borrows: boolean) => {
  const from = (one: boolean) => heldBy(past, one).find(({ years }) => years === held)?.bought[0], loan = from(true), full = from(false)
  // Where a new way of counting is why it begins, there were figures before.
  const anew = [...(past.breaks.prices.length ? [recountedNote(past.breaks.prices, 'Home prices')] : []), ...(past.breaks.rents.length ? [recountedNote(past.breaks.rents, 'Rents')] : [])]
  return [borrows && loan !== full ? `With a loan, from ${loan}. Paid in full, from ${full}.` : anew.length ? `From ${full}.` : `From ${full}, the first year with prices, ${borrows ? 'loan rates, ' : ''}rents and bond yields.`, ...anew].join(' ')
}

/** The last month of a year, a quarter or a month. */
const lastMonth = (date: InstrumentDate) => yearOf(date) * 12 + (date[5] === 'Q' ? Number(date[6]) * 3 : date[5] === 'S' ? Number(date[6]) * 6 : Number(date.slice(5, 7)) || 12)
/** Of when both indexes are, where they end more than three months apart. */
const apart = ({ now }: Past) => (Math.abs(lastMonth(now.priceDate) - lastMonth(now.rentDate)) > 3 ? `The newest figures are rents of ${formatInstrumentDate(now.rentDate)} and home prices of ${formatInstrumentDate(now.priceDate)}. ` : '')

/** Which loans the past rates are of, and in which year they become others. */
const loansSaid = ({ loans, breaks }: Past, bought: readonly number[], until: number) => {
  const anew = breaks.loans.filter((from) => yearOf(from) <= until)
  const all: { kind: LoanKind; from: number; to: number }[] = []
  for (const one of loans) {
    const last = all[all.length - 1]
    // The same loans, counted in another way, are named once: since when is said after them.
    if (breaks.loans.length && last?.kind === one.kind) last.to = one.to; else all.push({ ...one })
  }
  const used = all.filter(({ from, to }) => bought.some((year) => year >= from && year <= to))
  return `Loan rates are of ${used.map(({ kind, from, to }) => `${LOANS_OF[kind]}${used.length > 1 ? (from === to ? `, ${from}` : `, ${from} to ${to}`) : ''}`).join('; then of ')}. ${used.some(({ kind }) => kind === 'existing') ? 'Who bought then may have paid another rate. ' : ''}${anew.length ? `${recountedNote(anew, 'Loan rates')} ` : ''}`
}

/** A year of buying that cannot be worked out: what it lacks and of which year, and why where it is known. Its place stays. */
type Gap = { year: number; lacks: string; of: number; why: string | null; /** What its place says: of its own year, or of the later one whose yield it lacks. */ said: string }
export type PastHome = { year: number; /** Owner less renter, in % of the price paid. */ difference: number; high: boolean; gap: null } | { year: number; difference: null; high: boolean; gap: Gap }
const yearsSaid = (years: readonly number[]) => {
  const runs: [number, number][] = []
  for (const year of years) { const last = runs[runs.length - 1]; if (last && last[1] === year - 1) last[1] = year; else runs.push([year, year]) }
  return listed(runs.map(([from, to]) => (from === to ? String(from) : `${from} to ${to}`)))
}
/** The years of buying whose inflation is not known: a mark is missing there for no low figure. */
const unmarked = (years: readonly number[]) => (years.length ? `No yearly inflation for ${yearsSaid(years)}. ` : '')

const NO_RATE_WHY = { counted_anew: RECOUNTED, not_published: 'not published for the whole year' } as const
/** Every year that is not among those of buying, from the first of them to the last that could have been sold by now. */
function gapsIn({ years, bought }: { years: number; bought: readonly number[] }, inFull: readonly number[], known: ReadonlyMap<number, Past['years'][number]>, borrows: boolean, until: number, anew: Past['breaks']['bonds']): Gap[] {
  const there = new Set(bought)
  return Array.from({ length: until - bought[0] + 1 }, (_, at) => bought[0] + at).filter((year) => !there.has(year)).map((year) => {
    // A home paid in full needs all but the loan rate.
    const one = known.get(year)
    if (borrows && inFull.includes(year) && one?.loanRate === null) return { year, lacks: 'No loan rate', said: 'No loan rate', of: year, why: one.noLoanRate && NO_RATE_WHY[one.noLoanRate] }
    // The money of who rents is in bonds of the year of buying, and again in those of ten years later.
    const of = Array.from({ length: Math.ceil(years / BOND_YEARS) }, (_, turn) => year + turn * BOND_YEARS).find((turn) => (known.get(turn)?.bondYield ?? null) === null) ?? year
    return { year, lacks: 'No bond yield', said: `No bond yield${of === year ? '' : ` for ${of}`}`, of, why: anew.some((from) => yearOf(from) === of) ? RECOUNTED : null }
  })
}
const sameLack = (one: Gap, other: Gap) => one.lacks === other.lacks && one.why === other.why
/** "No loan rate for 2005 and 2007: counted in another way from a month in each.", one sentence for each cause. Homes that lack the yield of a later year are named after it. */
const gapsSaid = (gaps: readonly Gap[]) => gaps.filter((gap, at) => gaps.findIndex((other) => sameLack(gap, other)) === at).map(({ lacks, why }) => {
  const own = gaps.filter((other) => other.lacks === lacks && other.why === why), of = [...new Set(own.map((one) => one.of))].sort((a, b) => a - b), before = own.filter((one) => one.of !== one.year).map(({ year }) => year)
  const needs = before.length === 0 ? '' : before.length === 1 ? ` A home bought in ${before[0]} needs ${of.length > 1 ? 'one of them' : 'it'} too.` : ` Homes bought in ${yearsSaid(before)} need ${of.length > 1 ? 'them' : 'it'} too.`
  return `${lacks} for ${yearsSaid(of)}${why === null ? '' : `: ${why}${why === RECOUNTED ? ` from a month in ${of.length > 1 ? 'each' : 'that year'}` : ''}`}.${needs}`
}).join(' ')
/** A home bought in each year that can be worked out, with the costs as the reader has them now. Null without a rent of today, which is moved back. */
function pastOf(costs: HomeCosts, changes: HomeChanges, held: number, toLet: boolean) {
  const { past } = costs, values = valuesOf(costs, changes)
  if (!('holds' in past) || values.buying.rent === undefined) return null
  const borrows = borrowsIn(costs, changes, toLet), holds = heldBy(past, borrows), hold = holds.find(({ years }) => years === held) ?? holds[0]
  if (!hold) return null
  const known = new Map(past.years.map((one) => [one.year, one])), home = { ...homeOf(values), price: 100 }, inFull = heldBy(past, false).find(({ years }) => years === hold.years)?.bought ?? [], until = Math.max(...known.keys()) - hold.years, gaps = gapsIn(hold, inFull, known, borrows, until, past.breaks.bonds)
  const each = hold.bought.flatMap((year) => { const was = boughtIn(known, year, home, past.now, hold.years); return was ? [{ year, ...was, high: known.get(year)!.highInflation === true }] : [] })
  return { past, values, borrows, known, held: hold.years, holds: holds.map(({ years }) => years), overlaps: [overlap(hold.years, hold.separate, hold.bought[0]), gapsSaid(gaps)].filter(Boolean).join(' '), each, gaps, inFull, until, home }
}

export function pastView(costs: HomeCosts, changes: HomeChanges, asked: number, chosen: number | null) {
  const found = pastOf(costs, changes, asked, false)
  if (!found) return null
  const { past, values, borrows, known, held, holds, overlaps, gaps, until } = found, home = homeOf(values), inMoney = values.price !== null
  const each = found.each.map((was) => { const { owner, renter } = compare(was.home, was.path, held); return { ...was, owner, renter, difference: owner[held] - renter[held] } })
  const empty = gaps.find(({ year }) => year === chosen) ?? null, one = each.find(({ year }) => year === chosen) ?? each[each.length - 1], sold = one.year + held
  // In money, a past price is the one of today moved back as prices moved.
  const paid = inMoney ? (values.price! * known.get(one.year)!.price) / past.now.price : 100, unit = amountUnit(inMoney, costs.currency), amount = (percentPaid: number) => formatInstrumentValue((percentPaid * paid) / 100, unit)
  const even = evenRent(one.home, one.path, held), later = one.path.value(held) * 100, counted = inMoney ? '' : ', % of the price paid'
  const items = [...each.map(({ year, difference, high }): PastHome => ({ year, difference, high, gap: null })), ...gaps.map((gap): PastHome => ({ year: gap.year, difference: null, high: known.get(gap.year)?.highInflation === true, gap }))].sort((a, b) => a.year - b.year)
  const marked = items.filter(({ high }) => high).map(({ year }) => year)
  return {
    held, holds, title: pastTitle(held), overlaps,
    about: `How much more the owner had than the renter, in % of the price paid${borrows ? '' : ', bought without a loan'}`,
    headline: `The owner had more after buying in ${each.filter(({ difference }) => difference > 0).length} of ${each.length} years`,
    items, /** The years with a mark of high inflation, in words. Null without any. */ highIn: marked.length ? yearsSaid(marked) : null, chosen: empty?.year ?? one.year,
    /** In the place of `one`, for a year that cannot be worked out. */
    empty: empty && { title: `Bought in ${empty.year}`, reason: empty.said, also: empty.why && `${upper(empty.why)}${empty.why === RECOUNTED ? ` from a month in ${empty.of}` : ''}.` },
    one: {
      title: `Bought in ${one.year}`, sold, owner: one.owner, renter: one.renter,
      stats: [
        inMoney ? { label: 'Home price', value: amount(100), note: `${amount(later)} in ${sold}` } : { label: `Home price in ${sold}`, value: amount(later), note: 'Of the price paid' },
        { label: `Owner in ${sold}`, value: amount(one.owner[held]), note: `Home sold${borrows ? ', loan repaid' : ''}${counted}`, ...down(amount(one.owner[held])) },
        { label: `Renter in ${sold}`, value: amount(one.renter[held]), note: home.investsDifference ? 'Own money and the monthly difference, in government bonds' : 'Own money, in government bonds', ...down(amount(one.renter[held])) },
        ...(even === null ? [] : [{ label: 'Rent at which both had the same', value: inMoney ? `${amount((even * 100) / 12)} a month` : `${percent(even * 100)} a year`, note: inMoney ? `${percent(even * 100)} ${OF_PRICE}` : 'Of the price paid' }]),
      ] satisfies HomeStat[],
    },
    note: `${sinceWhen(past, held, borrows)} Costs: as above. ${values.buying.tax_on_gains ? 'After' : 'Before'} tax on gains of the money invested, and without any on the home. The renter’s money is in ten-year government bonds of the year of buying${held > 10 ? ', and then in those of ten years later' : ''}, whatever return is chosen above. ${inMoney ? 'Past prices are worked out from the price above. ' : ''}Past rents are worked out from the rent above, by the rents of people who already rent, so a new contract probably cost more. ${apart(past)}${borrows ? loansSaid(past, each.map(({ year }) => year), until) : ''}${unmarked(each.map(({ year }) => year).filter((year) => known.get(year)!.highInflation === null))}One home can do much better or worse than the average.`,
  }
}
export type PastView = NonNullable<ReturnType<typeof pastView>>

/** The same homes, let. */
export function letPastView(costs: HomeCosts, changes: HomeChanges, asked: number) {
  const found = pastOf(costs, changes, asked, true)
  if (!found) return null
  const { past, values, borrows, known, held, holds, overlaps, gaps, inFull, until } = found, letting = lettingOf(values)
  const rateAt = ({ home, path }: NonNullable<ReturnType<typeof boughtIn>>, own: number) => { const { flows } = letHome({ ...home, own }, { ...letting, own }, path, held), one = rateOf(flows); return { ...one, lost: one.rate === null ? lostMoney(flows) : one.rate < 0 } }
  const each = found.each.map(({ year, home, path }) => {
    const rate = (own: number) => rateAt({ home, path }, own)
    return { year, bonds: bondsOver(path, held) * 100, loan: borrows ? rate(letting.own) : null, without: rate(1) }
  })
  const main = (item: typeof each[number]) => item.loan ?? item.without, beat = each.filter((item) => (main(item).rate ?? -Infinity) > item.bonds).length
  const ranked = each.filter((item) => main(item).none !== NO_RATE.several).sort((a, b) => (main(a).rate ?? -Infinity) - (main(b).rate ?? -Infinity)), worst = ranked[0], best = ranked[ranked.length - 1]
  const returned = (item: typeof each[number]) => { const say = ({ rate, none }: Rate) => (rate !== null ? percent(rate) : none === NO_RATE.all ? 'less than nothing' : 'no single yearly rate'); return item.loan ? `${say(item.loan)}${item.loan.rate === null ? '' : ' a year'} with the loan, ${say(item.without)} without` : `${say(item.without)}${item.without.rate === null ? '' : ' a year'}` }
  return {
    held, holds, title: pastTitle(held, true), overlaps, withLoan: borrows, about: `Return on own money a year, after costs and tax on rent${borrows ? '' : ', bought without a loan'}`,
    headline: `${borrows ? 'With a loan, letting' : 'Letting'} returned more than bonds in ${beat} of ${each.length} years`,
    // A year without a loan rate has its place too, with what the same home returned without a loan.
    items: [...each.map(({ year, loan, without, bonds }) => ({ year, loan: loan?.rate ?? null, without: without.rate, bonds: bonds as number | undefined, none: noneOf(loan, without), said: undefined as string | undefined })), ...gaps.map(({ year, lacks, said, why }) => {
      const was = inFull.includes(year) ? boughtIn(known, year, found.home, past.now, held) : null
      return { year, loan: null, without: was && rateAt(was, 1).rate, bonds: was ? bondsOver(was.path, held) * 100 : undefined, none: said, said: why ? `${lacks === 'No loan rate' ? 'loan rates' : 'bond yields'} ${why}` : undefined }
    })].sort((a, b) => a.year - b.year),
    stats: [
      ...(ranked.length ? [{ label: 'Best year to have bought', value: String(best.year), note: upper(returned(best)) }, { label: 'Worst year to have bought', value: String(worst.year), note: upper(returned(worst)) }] : []),
      { label: 'Years with a loss', value: `${each.filter((item) => main(item).lost).length} of ${each.length}`, note: borrows ? `With the loan. Without it, ${each.filter(({ without }) => without.lost).length}` : undefined },
    ] satisfies HomeStat[],
    note: `${sinceWhen(past, held, borrows)} Costs as in the first year below. Past rents are worked out from today’s rent, by the rents of people who already rent. ${apart(past)}${borrows ? loansSaid(past, each.map(({ year }) => year), until) : ''}Bonds are before tax.${borrows ? ` Loan interest is ${letting.lossOff > 0 ? '' : 'not '}taken off the rent for tax.` : ''}`,
  }
}
/** The length that the past opens on: ten years, or the longest under it. */
export const opensHeld = ({ past }: HomeCosts) => ('holds' in past ? past.holds.map(({ years }) => years).filter((years) => years <= 10).pop() ?? past.holds[0]?.years ?? 10 : 10)

/** What the average is of where it is not of one home: "Average, €2,100 a square metre, Q3 2026". */
export const averageWords = (value: number, currency: string, per: string, date: InstrumentDate) => `Average, ${formatInstrumentValue(value, { kind: 'money', currency, decimals: 0 })} a ${per}, ${formatInstrumentDate(date)}`
/** "ECB, new home loans, Oct 2026". */
export const publishedWords = (by: string | null, what: string, date: InstrumentDate) => [by, what, formatInstrumentDate(date)].filter(Boolean).join(', ').replace(/^./, (letter) => letter.toUpperCase())

/** "Average rent €1,105 a month per home, new contracts, Q3 2026". */
export const averageRentWords = (value: number, currency: string, per: string, homes: keyof typeof HOMES_LET, date: InstrumentDate) => `Average rent ${formatInstrumentValue(value, { kind: 'money', currency, decimals: per === 'home' ? 0 : 2 })} a month per ${per}, ${HOMES_LET[homes]}, ${formatInstrumentDate(date)}`
