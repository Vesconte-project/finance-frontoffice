import { BUYING_KEYS, LETTING_KEYS, type HomeCosts, type HomeInput } from './home-costs'

/**
 * A home of no country: what the first panels of buying and letting are drawn from, unseen, to keep the place of figures on
 * their way (`InPlaceOf`). The words are as long as most countries'. No figure here is of anything.
 */
const STARTS: Readonly<Record<string, number>> = { rent: 4, price: 300_000, years: 10, own_money: 20, home_prices: 2, invested: 3, loan_rate: 3, rents: 2, invests_difference: 1, upkeep: 1, cost_of_buying: 4, cost_of_selling: 4, yearly_tax: 0.5, insurance: 0.5, loan_years: 30, empty_months: 1, rooms: 3, room_rent: 50, tax_on_rent: 25, salary_tax: 40 }
const starts = (keys: readonly string[]): HomeInput[] => keys.map((key) => ({ key, group: 'home', unit: 'percent', value: STARTS[key] ?? 0, ...(key === 'home_prices' ? { low: 0, high: 4 } : { low: null, high: null }), step: 1, published: null }))
const change = { change: 2, from: '2000-Q1', to: '2010-Q1' }
const credit = (words: string, figure: string) => ({ words, figures: [figure], ours: [] })
const TODAY = [credit('Source: Central banks, residential property prices (AB_CDE), from national sources.', 'changes in home prices'), credit('Source: Central banks, bank interest rates (ABC).', 'loan rate'), credit('Source: Statistics office, bond yields.', 'government bonds')]
export const ROOM_HOMES: HomeCosts = {
  name: '', currency: 'EUR', buying: starts(BUYING_KEYS), letting: starts(LETTING_KEYS), byRoom: { emptyMonths: 1, upkeep: 1 }, investments: [{ key: 'government_bonds', value: 3 }, { key: 'shares', value: null }, { key: 'savings', value: null }], kinds: [], average: null, averageRent: null, inflation: null,
  prices: { from: '2000-Q1', by: null, changes: Array.from({ length: 10 }, (_, at) => ({ years: at + 1, separate: 2, worst: change, best: change, latest: change })) }, past: { missing: 'no_rents' },
  sources: { today: TODAY, past: [], first: TODAY, letPast: [] },
}
