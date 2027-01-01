import 'server-only'
import { count, day, each, flag, headOf, maybe, month, number, object, oneOf, orNull, refuse, sourcesIn, words, type Raw } from './contract'
import { linkIn, linksIn } from './links-reader'
import type { MarketLinks } from './links'
import { missingIn } from './market-reader'
import type { CoinBeside, CoinMix, CoinMixes, CommodityBeside, LinkedCurrencies, NoMixes, NotBeside, QuartersBeside } from './markets'
import { hrefOf } from './moving-reader'
import type { InstrumentDate } from './view'

/**
 * The one file that knows how the backend speaks of what a commodity, a coin or an index moved beside (`/exposure`). Of a commodity: the quarters of shares
 * and bonds, and the currencies, both from the average of each month in its own money. Of a coin: what it moved with by week, and what a small
 * part of it did to a fund, in the reader's money. Of an index: what it moved with by week. Two that moved together are said to have done so, and no more.
 */

const creditsOf = (raw: Raw, part: string, name: string) => sourcesIn(raw.sources ?? [], { [part]: name })

/* ---------- Commodities ---------- */

/** The mark of a source on the newest one. It is said only where it is so: without it nothing is known. */
const earlyIn = (raw: Raw, where: string): { early?: true } => (maybe(flag)(raw.early, `${where}.early`) ? { early: true } : {})

const QUARTER_END = /^\d{4}-(03|06|09|12)$/
/** A quarter is sent by the first day of its last month: `2026-09-01` is `2026-Q3`. */
const quarter = (value: unknown, where: string): InstrumentDate => { const read = month(value, where); return QUARTER_END.test(read) ? `${read.slice(0, 4)}-Q${Number(read.slice(5)) / 3}` : refuse(where) }

function quartersIn(value: unknown, title: string): Omit<QuartersBeside, 'sources'> {
  const raw = object(value, 'quarters'), ends = each(quarter)(raw.ends, 'quarters.ends'), early = earlyIn(raw, 'quarters'), own = each(number)(raw.own, 'quarters.own')
  const long = <T,>(list: readonly T[], where: string) => (list.length === ends.length ? list : refuse(where))
  if (ends.some((end, place) => place > 0 && end <= ends[place - 1])) refuse('quarters.ends')
  long(own, 'quarters.own')
  const inflation = orNull((sent, where) => {
    const one = object(sent, where), above = long(each(orNull(flag))(one.above, `${where}.above`), `${where}.above`)
    return { name: words(object(one.instrument, `${where}.instrument`).name, `${where}.instrument.name`), level: number(one.level, `${where}.level`), above }
  })(raw.inflation ?? null, 'quarters.inflation')
  return {
    title, high: inflation && `${inflation.name} above ${inflation.level}%`,
    beside: each((sent, where) => {
      const one = object(sent, where), head = object(one.instrument, `${where}.instrument`), changes = long(each(orNull(number))(one.changes, `${where}.changes`), `${where}.changes`)
      const quarters = ends.flatMap((end, place) => { const other = changes[place]; return other === null ? [] : [{ quarter: end, own: own[place], other, high: inflation ? inflation.above[place] : null, ...(place === ends.length - 1 ? early : {}) }] })
      return { key: oneOf('shares', 'bonds')(one.key, `${where}.key`), name: words(head.name, `${where}.instrument.name`), quarters, unknown: inflation ? quarters.filter(({ high }) => high === null).length : 0 }
    })(raw.beside, 'quarters.beside').filter(({ quarters }) => quarters.length),
  }
}

const windowIn = (value: unknown, where: string): LinkedCurrencies['windows'][number] => {
  const raw = object(value, where), found = each((sent, at) => {
    const one = object(sent, at), head = object(one.instrument, `${at}.instrument`), id = words(head.id, `${at}.instrument.id`)
    oneOf('currency')(head.kind, `${at}.instrument.kind`)
    return { id, name: words(head.name, `${at}.instrument.name`), href: hrefOf('currency', id), link: orNull(linkIn)(one.link, `${at}.link`) }
  })(raw.currencies, `${where}.currencies`)
  return { key: oneOf('5Y', '10Y')(raw.key, `${where}.key`), to: month(raw.to, `${where}.to`), ...earlyIn(raw, where), compared: found.length, currencies: found.sort((a, b) => Math.abs(b.link?.value ?? 0) - Math.abs(a.link?.value ?? 0)) }
}

/** Each part is null for a commodity that has none: one without a price by month has neither. */
export function readCommodityBeside(payload: unknown, id: string): CommodityBeside {
  const { raw } = headOf(payload, id, 'commodity')
  // Rates that could not be read are only of a fund in another money: the rest is here.
  const missing = maybe(oneOf('no_source', 'front_contract', 'fx_rates_unavailable'))(raw.missing, 'missing')
  if (missing === 'no_source') return { quarters: null, currencies: null }
  const title = words(raw.title, 'title')
  if (missing === 'front_contract') { const none: NotBeside = { title, missing: 'front contract', sources: [] }; return { quarters: none, currencies: none } }
  const quarters = maybe((value) => quartersIn(value, title))(raw.quarters, 'quarters'), windows = maybe(each(windowIn))(raw.currencies, 'currencies')?.filter(({ compared }) => compared)
  return {
    quarters: quarters?.beside.length ? { ...quarters, sources: creditsOf(raw, 'quarters', 'Price and inflation by quarter') } : null,
    currencies: windows?.length ? { title, windows, sources: creditsOf(raw, 'currencies', 'Currencies and the price') } : null,
  }
}

/* ---------- Coins ---------- */

const WHY = { few_years: 'few_years', price_gap: 'price_gap', fund_not_listed: 'fund', fund_no_price: 'fund', fund_stopped: 'fund', fund_few_years: 'fund', no_rate: 'no_rate' } as const
const WEEK_MS = 7 * 86_400_000
/** A reason without words here closes the portfolio alone: what the coin moved with is whole without it. */
const whyIn = (value: unknown, where: string): NoMixes => {
  const reason = words(value, where)
  if (Object.hasOwn(WHY, reason)) return WHY[reason as keyof typeof WHY]
  console.error('[crypto]', `A reason for no portfolio without words here: ${reason}`)
  return 'other'
}

function mixIn(value: unknown, where: string): CoinMix {
  const raw = object(value, where)
  return {
    share: number(raw.share, `${where}.share`), yearly: number(raw.yearly, `${where}.yearly`), swings: orNull(number)(raw.swings, `${where}.swings`),
    // One that never fell has neither.
    worst: orNull((sent, at) => number(object(sent, at).value, `${at}.value`))(raw.worst, `${where}.worst`) ?? 0,
    below: orNull((sent, at) => {
      const one = object(sent, at), from = day(one.from, `${at}.from`), to = day(one.to, `${at}.to`)
      return { weeks: to > from ? Math.round((Date.parse(to) - Date.parse(from)) / WEEK_MS) : refuse(at), over: flag(one.over, `${at}.over`) }
    })(raw.longest, `${where}.longest`),
  }
}

/** A fund of world shares with each part of it in the coin, from the end of each year long enough ago. What it leaves out is said on the page, so an answer of another kind is refused. */
function mixesIn(value: unknown, money: string): CoinMixes {
  const raw = object(value, 'portfolio'), shares = each(number)(raw.shares, 'portfolio.shares'), out = each(words)(raw.without, 'portfolio.without')
  oneOf('quarter')(raw.reset, 'portfolio.reset')
  if (raw.currency !== money || out.join() !== 'costs,taxes' || shares[0] !== 0) refuse('portfolio')
  const starts = each((sent, where) => {
    const one = object(sent, where), mixes = each(mixIn)(one.mixes, `${where}.mixes`)
    if (mixes.length !== shares.length || mixes.some(({ share: part }, place) => part !== shares[place])) refuse(`${where}.mixes`)
    return { year: count(one.year, `${where}.year`), from: day(one.from, `${where}.from`), mixes }
  })(raw.starts, 'portfolio.starts')
  if (!starts.length) refuse('portfolio.starts')
  return { fund: words(object(raw.fund, 'portfolio.fund').name, 'portfolio.fund.name'), money, to: day(raw.to, 'portfolio.to'), starts }
}

/** What an index moved with: its own moves and those of each other in its own currency. */
export function readIndexBeside(payload: unknown, id: string): MarketLinks {
  const { raw, name } = headOf(payload, id, 'index')
  return { found: linksIn(raw, name), money: null, missing: null, sources: creditsOf(raw, 'others', 'Correlation') }
}

/** Null for a coin without a price. `links` says whether what is missing is a rate. */
export function readCoinBeside(payload: unknown, id: string, money: string): CoinBeside | null {
  const { raw, name } = headOf(payload, id, 'crypto'), missing = missingIn(raw)
  if (missing === 'no_source') return null
  if (missing) return { links: { found: null, money, missing, sources: [] }, portfolio: { mixes: null, why: missing, money, sources: [] } }
  if (raw.currency !== money) refuse('currency')
  const mixes = maybe((value) => mixesIn(value, money))(raw.portfolio, 'portfolio'), why = maybe(whyIn)(raw.noPortfolio, 'noPortfolio')
  if (Boolean(mixes) === Boolean(why)) refuse('portfolio')
  return {
    links: { found: linksIn(raw, name), money, missing: null, sources: creditsOf(raw, 'others', 'Correlation') },
    portfolio: { ...(mixes ? { mixes, why: null } : { mixes: null, why: why! }), money, sources: creditsOf(raw, 'portfolio', `Portfolio with ${name}`) },
  }
}
