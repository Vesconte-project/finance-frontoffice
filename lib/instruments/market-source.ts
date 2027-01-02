import 'server-only'
import { cache } from 'react'
import { getDisplayCurrencies } from '../display-currency-server'
import type { Answer } from './answer'
import { readCoinBeside, readCommodityBeside, readIndexBeside } from './beside-reader'
import { answered, ask, askAt, foundBy, inTime, notFound, unlessUnknown, unsupportedMoney, withPending, type Found } from './ask'
import type { CoinCompanies } from './coin-companies'
import { HOLDERS, readCoinCompanies } from './coin-companies-reader'
import type { CoinFunds } from './coin-funds'
import { readCoinFunds } from './coin-funds-reader'
import type { CompaniesMoved } from './commodity-companies'
import { readCompaniesAround, readCompaniesMoved } from './commodity-companies-reader'
import { isPending } from './contract'
import { listedInstrument } from './listed-funds'
import type { MarketLinks } from './links'
import { readCoinYears, readDailyMoves, readDeliveries, readMarketRelated, readMarketStudy, readWorldMarkets } from './market-reader'
import type { CoinBeside, CoinPortfolio, CoinYears, CommodityBeside, DailyMoves, Deliveries, MarketKind, MarketRelated, MarketStudy, WorldMarkets } from './markets'
import { PERIODS } from './moving-reader'

/** Reads what the pages of indexes, coins, commodities and company credit draw: one request for each answer, however many blocks use it. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** The money a coin or a commodity is read in when the reader names none. */
export const OWN_MONEY = 'USD'

/** Whether its price is counted in the reader's money. */
const priced = (kind: MarketKind) => kind === 'crypto' || kind === 'commodity'
/** One of them, the reader's money, and the line that is not the one it opens on. */
export type MarketAt = { id: string; kind: MarketKind; money: string; line?: string }

/** Read in the reader's money, or in dollars when the backend does not count in it: what is read says which. */
async function inMoney<T>(money: string, read: (money: string) => Promise<T>): Promise<T> {
  try { return await read(money) } catch (error) { if (money !== OWN_MONEY && unsupportedMoney(error)) return read(OWN_MONEY); throw error }
}
/** Null for an id the backend does not know. */
const known = async <T,>(read: Promise<T>): Promise<T | null> => { try { return await read } catch (error) { if (notFound(error)) return null; throw error } }
/** The money is always named: a grade quoted in euros comes in euros when it is not. */
const asking = (kind: MarketKind, money: string, more: string | undefined) => { const query = [...(priced(kind) ? [`currency=${money}`] : []), ...(more ? [more] : [])].join('&'); return query ? `?${query}` : '' }

const study = cache((id: string, kind: MarketKind, money: string, line: string | undefined): Promise<Answer<MarketStudy | null>> => answered(kind, () => known(inMoney(money, async (counted) =>
  readMarketStudy(await ask(id, `study${asking(kind, counted, line && `line=${line}`)}`, `backend.${kind}.study`), id, { kind, money: counted })))))
/** A block of a page that was found: the backend having none of it is a block that did not load. */
const held = async <T,>(answer: Promise<Answer<T | null>>): Promise<Answer<T>> => { const came = await answer; return came.state === 'ready' && came.data === null ? { state: 'failed' } : came as Answer<T> }

export const marketStudy = ({ id, kind, money, line }: MarketAt): Promise<Answer<MarketStudy>> => held(study(id, kind, priced(kind) ? money : OWN_MONEY, line))
/** Ready with null for one that has nothing around it. */
export const marketRelated = ({ id, kind, money }: MarketAt): Promise<Answer<MarketRelated | null>> => answered(kind, () => inMoney(money, async (counted) =>
  readMarketRelated(await ask(id, `related${asking(kind, counted, undefined)}`, `backend.${kind}.related`), id, { kind, money: counted })))
/** One answer for the funds and the companies that hold a coin, asked for once more while a part of it could not be read. Null from a backend that does not know the question. */
const coinHeld = cache((id: string, money: string): Promise<{ counted: string; sent: unknown } | null> => inMoney(money, async (counted) => {
  const read = () => ask(id, `related${asking('crypto', counted, undefined)}`, 'backend.crypto.funds')
  return { counted, sent: await withPending(await read(), read) }
}).catch(unlessUnknown))
/** The funds that hold a coin, in the reader's money. Ready with null for one that has none, and from a backend that does not know the question. */
export const coinFunds = cache((id: string, money: string): Promise<Answer<CoinFunds | null>> => answered('crypto', async () => {
  const came = await coinHeld(id, money)
  return came && readCoinFunds(came.sent, id, came.counted)
}))
/** The companies that hold it, each in the money of its report. Ready with null as the funds; not loaded while they cannot be read, which is no sign that there are none. */
export const coinCompanies = cache(async (id: string, money: string): Promise<Answer<CoinCompanies | null>> => {
  let unread = false
  const came = await answered('crypto', async () => {
    const held = await coinHeld(id, money)
    unread = held !== null && isPending(held.sent, HOLDERS)
    return held && readCoinCompanies(held.sent, id)
  })
  return unread && came.state === 'ready' && !came.data ? { state: 'failed' } : came
})
/** Each row has its own last day, so the day asked for only has to be a late one. */
export const worldMarkets = cache((): Promise<Answer<WorldMarkets>> => answered('index', async () =>
  readWorldMarkets(await askAt(`/v1/instruments/values?kind=index&figures=${Object.keys(PERIODS).join(',')}&dates=${new Date().toISOString().slice(0, 10)}`, 'backend.index.values'))))
/** The money a coin or a commodity can be read in, as every page offers it. Null when the list does not come in time. */
export const coinMoney = cache(async (): Promise<readonly string[] | null> => (await inTime(getDisplayCurrencies().catch(() => null)))?.currencies.map(({ code }) => code) ?? null)
export const coinYears = cache((id: string, money: string): Promise<Answer<CoinYears>> => answered('crypto', () => inMoney(money, async (counted) =>
  readCoinYears(await askAt(`/v1/instruments/values?instrument=${encodeURIComponent(id)}&figures=price&every=year&currency=${counted}`, 'backend.crypto.values'), id, counted))))

const DAY_MS = 86_400_000
/** What is paid for delivery in each month ahead, for the grade of `line`, and what was paid a year before. */
export const deliveries = cache((id: string, line: string, money: string): Promise<Answer<Deliveries>> => answered('commodity', () => inMoney(money, async (counted) => {
  const now = Date.now(), dates = [now, now - 365 * DAY_MS].map((day) => new Date(day).toISOString().slice(0, 10)).join(',')
  return readDeliveries(await askAt(`/v1/instruments/values?instrument=${encodeURIComponent(id)}&figures=curve&dates=${dates}&currency=${counted}`, 'backend.commodity.values'), id, { line, money: counted })
})))

/** One of the parts of an answer that a commodity's or a coin's blocks share. Ready with null where the backend has none of it. */
const partOf = async <T, K extends keyof T>(answer: Promise<Answer<T | null>>, part: K): Promise<Answer<T[K] | null>> => { const came = await answer; return came.state === 'ready' ? { state: 'ready', data: came.data && came.data[part] } : came }
/** One answer for all that a commodity moved beside, asked for once. */
const exposure = cache((id: string): Promise<unknown> => ask(id, 'exposure', 'backend.commodity.exposure'))
const commodityBeside = cache((id: string): Promise<Answer<CommodityBeside | null>> => answered('commodity', () => known((async () => readCommodityBeside(await exposure(id), id))())))
export const quartersBeside = (id: string): Promise<Answer<CommodityBeside['quarters']>> => partOf(commodityBeside(id), 'quarters')
export const linkedCurrencies = (id: string): Promise<Answer<CommodityBeside['currencies']>> => partOf(commodityBeside(id), 'currencies')

/** Companies still being worked out are asked for once more. None after that is no sign that there are none: the reader can ask again. */
async function companiesFrom<T>(id: string, first: () => Promise<unknown>, again: () => Promise<unknown>, read: (payload: unknown, id: string) => T | null): Promise<Answer<T | null>> {
  let still = false
  const came = await answered('commodity', async () => {
    const sent = await first().catch(unlessUnknown)
    if (sent === null) return null
    const last = await withPending(sent, again, 'companies')
    still = isPending(last, 'companies')
    return read(last, id)
  })
  return still && came.state === 'ready' && !came.data ? { state: 'failed' } : came
}
const around = (id: string) => ask(id, 'related', 'backend.commodity.related')
/** The companies of a commodity's industry, by how closely each moved with its price. Ready with null for one that has none, or too few. */
export const companiesAround = cache((id: string): Promise<Answer<MarketRelated | null>> => companiesFrom(id, () => around(id), () => around(id), readCompaniesAround))
/** What their shares did in the months when the price moved a lot. The other blocks of the answer do not wait for a second one. */
export const companiesMoved = cache((id: string): Promise<Answer<CompaniesMoved | null>> => companiesFrom(id, () => exposure(id), () => ask(id, 'exposure', 'backend.commodity.exposure'), readCompaniesMoved))
const coinBeside = cache((id: string, money: string): Promise<Answer<CoinBeside | null>> => answered('crypto', () => known(inMoney(money, async (counted) =>
  readCoinBeside(await ask(id, `exposure${asking('crypto', counted, undefined)}`, 'backend.crypto.exposure'), id, counted)))))
export const coinLinks = (id: string, money: string): Promise<Answer<MarketLinks | null>> => partOf(coinBeside(id, money), 'links')
/** What an index moved with by week. Ready with null from a backend that does not know the question. */
export const indexLinks = cache((id: string): Promise<Answer<MarketLinks | null>> => answered('index', () => known((async () => readIndexBeside(await ask(id, 'exposure', 'backend.index.exposure'), id))())))
export const coinPortfolio = (id: string, money: string): Promise<Answer<CoinPortfolio | null>> => partOf(coinBeside(id, money), 'portfolio')

/** What a coin's usual day is read beside: the two largest coins, the shares of large US companies, and a currency. Each is there only when the search list has it. */
const BESIDE = ['crypto:bitcoin', 'crypto:ethereum', 'index:sp-500', 'currency:euro']
/** The usual daily move of a coin and of a few other assets, all in dollars, now and five years ago: one answer for them all. */
export const dailyMoves = cache((id: string): Promise<Answer<DailyMoves>> => answered('crypto', async () => {
  const listed = await Promise.all(BESIDE.map(async (one) => (one !== id && await listedInstrument(one) ? [one] : []))), now = new Date(), then = new Date(now)
  then.setUTCFullYear(now.getUTCFullYear() - 5)
  return readDailyMoves(await askAt(`/v1/instruments/values?instrument=${[id, ...listed.flat()].map(encodeURIComponent).join(',')}&figures=usual_day&dates=${[now, then].map((date) => date.toISOString().slice(0, 10)).join(',')}`, 'backend.crypto.beside'), id)
}))

export type FoundMarket = Found<MarketStudy>
/** The instrument of an address, as its page opens, or null when the backend has no figure of it. */
export const findMarket = cache(async (kind: MarketKind, slug: string): Promise<FoundMarket | null> => {
  if (!SLUG.test(slug)) return null
  const id = `${kind}:${slug}`, asked = study(id, kind, OWN_MONEY, undefined), found = await foundBy(id, asked, await inTime(asked))
  return found?.study?.missing === 'no_source' ? null : found
})
