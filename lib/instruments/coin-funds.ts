import type { HeldFund } from './held-funds'

/** The funds that hold a coin, the largest first, in one money. `coin-funds-reader.ts` reads them; the words are here. */
export type CoinFunds = { money: string; funds: readonly HeldFund[] }

/** How long the bar of each size is, in percent of the largest. Null with fewer than two: there is nothing to compare. */
export function sizeBars(funds: readonly { key: string; size: { value: number } | null }[]): ReadonlyMap<string, number> | null {
  const sized = funds.flatMap(({ key, size }) => (size ? [[key, size.value] as const] : [])), most = Math.max(...sized.map(([, value]) => value))
  return sized.length > 1 && most > 0 ? new Map(sized.map(([key, value]) => [key, (value / most) * 100])) : null
}

/** Each was reviewed. Others can hold the coin, and one of these can earn more of it. */
export const ONLY_REVIEWED = 'Each fund holds only the coin, and cash. Not every such fund is listed.'
