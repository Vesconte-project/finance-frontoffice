import 'server-only'
import type { Auction, Buyers, Pays } from './auctions'
import { count, number, object, orNull, refuse, words, type Read } from './contract'
import { isToCome, type When } from '../when'

/** How the backend speaks of an auction of government bonds (`auction` of an event). */

const RATES = { fixed: 'yield', inflation_linked: 'yieldAboveInflation', floating: 'margin' } as const satisfies Record<Pays, string>
const STATES: readonly string[] = ['tentative', 'scheduled', 'held', 'cancelled'] satisfies Auction['state'][]
const above: Read<number> = (value, where) => { const read = number(value, where); return read > 0 ? read : refuse(where) }
/** The three are parts of one whole: how far from it rounding can leave them. */
const NEAR = 0.01
const buyersIn: Read<Buyers> = (value, where) => {
  const raw = object(value, where), read = (key: keyof Buyers) => { const share = number(raw[key], `${where}.${key}`); return share >= 0 ? share : refuse(`${where}.${key}`) }
  const buyers = { dealers: read('dealers'), direct: read('direct'), indirect: read('indirect') }
  return Math.abs(buyers.dealers + buyers.direct + buyers.indirect - 1) <= NEAR ? buyers : refuse(where)
}
const usualIn: Read<NonNullable<Auction['usual']>> = (value, where) => { const raw = object(value, where); return { cover: above(raw.cover, `${where}.cover`), auctions: count(raw.auctions, `${where}.auctions`) } }

export function auctionIn(value: unknown, where: string, date: string, whenIn: (older: Partial<When>) => When, today: string): Auction {
  const raw = object(value, where), said = words(raw.state, `${where}.state`), state = STATES.includes(said) ? said as Auction['state'] : 'unknown'
  const way = orNull(words)(raw.pays, `${where}.pays`), pays = way !== null && Object.hasOwn(RATES, way) ? way as Pays : null
  const rates = Object.fromEntries(Object.values(RATES).map((key) => [key, orNull(number)(raw[key], `${where}.${key}`)])), sent = Object.values(rates).filter((rate) => rate !== null).length
  // Only the one of its kind: under another name it would say another thing.
  if (pays && sent > (rates[RATES[pays]] === null ? 0 : 1)) refuse(`${where}.${RATES[pays]}`)
  const when = whenIn({ ...(state === 'held' || state === 'unknown' ? { state: 'out' } : state === 'cancelled' ? { state: null } : {}), dayIs: state === 'tentative' && date >= today ? state : null })
  return {
    date, state, when, coming: isToCome(when, today), pays, months: orNull(above)(raw.termMonths, `${where}.termMonths`),
    currency: orNull(words)(raw.currency, `${where}.currency`), offered: orNull(above)(raw.offered, `${where}.offered`), rate: pays && rates[RATES[pays]],
    cover: orNull(above)(raw.cover, `${where}.cover`), buyers: orNull(buyersIn)(raw.buyers, `${where}.buyers`), usual: orNull(usualIn)(raw.usual, `${where}.usual`),
  }
}
