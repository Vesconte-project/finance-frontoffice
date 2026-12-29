import 'server-only'
import { areaPlace } from './area-places'
import { PRODUCERS, TRADERS, type Amount, type Area, type Ranked, type StocksOfUse, type Supply, type SupplyYear, type Usual, type WorldYear } from './commodity-supply'
import { breaksOf, count, day, each, flag, headOf, number, object, oneOf, orNull, refuse, updatedIn, words, type Raw, type Read } from './contract'
import { countryNamed } from './dependence-reader'
import { instrumentHref } from './href'

/** The one place that knows how the backend sends what the world makes, uses, stores and trades of a commodity (`/supply`). An answer of another shape is refused whole. */

const amount = orNull(number)
/** Names a sentence puts "the" before. */
const THE: ReadonlySet<string> = new Set(['AE', 'DO', 'EU', 'GB', 'NL', 'PH', 'US'])
const LINKS: Readonly<Record<string, string>> = { source: 'Source of the figures', licence: 'Licence' }

const areaOf = (code: unknown, page: unknown, where: string): Area => {
  const key = words(code, `${where}.area`), own = orNull(object)(page, `${where}.country`)
  const name = countryNamed(key) ?? (own ? words(own.name, `${where}.country.name`) : key), id = own && words(own.id, `${where}.country.id`)
  if (id && !id.startsWith('country:')) refuse(`${where}.country.id`)
  return { key, name, said: THE.has(key) ? `the ${name}` : name, place: areaPlace(key), ...(id && flag(own.hasPage, `${where}.country.hasPage`) ? { href: instrumentHref('country', id.slice('country:'.length)) } : {}) }
}
const yearOf = (raw: Raw, where: string): SupplyYear => ({ label: words(raw.label, `${where}.label`), state: oneOf('past', 'estimate', 'projection')(raw.state, `${where}.state`) })
const usualOf: Read<Usual | null> = orNull((value, where) => {
  const raw = object(value, where), stocksOfUse = amount(raw.stocksOfUse, `${where}.stocksOfUse`)
  return stocksOfUse === null ? null : { stocksOfUse, years: count(raw.years, `${where}.years`) }
})
const amountOf: Read<Amount> = (value, where) => { const raw = object(value, where); return { value: amount(raw.value, `${where}.value`), share: amount(raw.share, `${where}.share`) } }

const stocksIn = (year: Raw, where: string): StocksOfUse => ({ stocksOfUse: amount(year.stocksOfUse, `${where}.stocksOfUse`), noStocks: (amount(year.closingStocks, `${where}.closingStocks`) ?? 0) < 0 ? 'Under zero' : 'Not known' })

/** A new way of counting begins with the first year of the world that it has a figure for, which the page knows by its label. */
function recountedIn(sent: Raw, where: string, raw: Raw, world: readonly WorldYear[]): string[] | undefined {
  const { breaks } = breaksOf(sent, where), periods = each((item, at) => day(object(item, at).period, `${at}.period`))(raw.world, 'world')
  return breaks && [...new Set(breaks.map((date) => { const at = periods.findIndex((period) => period >= date); return at > 0 ? world[at].label : refuse(`${where}.breaks`) }))]
}

function withoutOf(raw: Raw, world: readonly WorldYear[], known: readonly string[] = []): Supply['without'] {
  const without = orNull(object)(raw.withoutLargest, 'withoutLargest')
  if (!without) return null
  const holder = object(raw.largestHolder, 'largestHolder')
  const years = each((item, at) => { const year = object(item, at), { label } = yearOf(year, at); return world.some((one) => one.label === label) ? [label, stocksIn(year, at)] as const : refuse(`${at}.label`) })(without.years, 'withoutLargest.years')
  // It has those of the world too, which are said once for both.
  const recounted = recountedIn(without, 'withoutLargest', raw, world)?.filter((label) => !known.includes(label))
  return { area: areaOf(holder.area, holder.country, 'largestHolder'), share: number(holder.share, 'largestHolder.share'), years: Object.fromEntries(years), usual: usualOf(without.usual, 'withoutLargest.usual'), ...(recounted?.length ? { recounted } : {}) }
}

function countriesOf(value: unknown, now: SupplyYear): Supply['countries'] {
  const raw = orNull(object)(value, 'countries')
  if (!raw) return null
  // One year for the whole page.
  if (yearOf(raw, 'countries').label !== now.label) refuse('countries.label')
  const members = new Map(each((item, at) => { const member = object(item, at); return [words(member.area, `${at}.area`), { member, at }] as const })(raw.members, 'countries.members'))
  const orders = each(object)(raw.orders, 'countries.orders')
  const first = (measure: 'output' | 'netExports', most: number): Ranked => {
    const where = `countries.orders.${measure}`, order = orders.find((one) => one.measure === measure)
    if (!order) return { areas: [], rest: null }
    const areas = each(words)(order.areas, `${where}.areas`), rest = each(amountOf)(order.rest, `${where}.rest`)
    if (rest.length !== areas.length) refuse(`${where}.rest`)
    const shown = areas.slice(0, most), after = rest[shown.length - 1]
    return {
      areas: shown.map((key) => { const found = members.get(key) ?? refuse(`${where}.areas`); return { ...areaOf(key, found.member.country, found.at), ...amountOf(found.member[measure], `${found.at}.${measure}`) } }),
      // Nothing is left where the list has every one of them.
      rest: after && !(after.value === 0 && !after.share) ? after : null,
    }
  }
  return { producers: first('output', PRODUCERS), netExports: first('netExports', TRADERS) }
}

/** Null where there is nothing to draw: the commodity has no such lines, or they are not read yet. */
export function readSupply(payload: unknown, id: string): Supply | null {
  const { raw } = headOf(payload, id, 'commodity'), missing = orNull(oneOf('no_supply', 'not_collected'))(raw.missing, 'missing')
  if (missing) return null
  const world = each((item, at): WorldYear => {
    const year = object(item, at), read = (key: 'output' | 'use' | 'stocksChange') => amount(year[key], `${at}.${key}`)
    return { ...yearOf(year, at), output: read('output'), use: read('use'), stocksChange: read('stocksChange'), ...stocksIn(year, at) }
  })(raw.world, 'world')
  if (!world.length || new Set(world.map(({ label }) => label)).size !== world.length) refuse('world')
  const recounted = recountedIn(raw, 'answer', raw, world)
  const unit = object(raw.unit, 'unit'), sources = each(object)(raw.sources, 'sources'), named = sources.find((source, at) => each(words)(source.figures, `sources[${at}].figures`).includes('world')) ?? refuse('sources')
  const most = Math.max(...world.map(({ output, use }) => output ?? use ?? 0))
  return {
    // A small crop needs one figure more for its countries to be told apart.
    unit: { name: words(unit.name, 'unit.name'), one: orNull(words)(unit.one, 'unit.one'), kilograms: amount(unit.kilograms, 'unit.kilograms'), digits: most >= 100 ? 1 : 2 },
    crop: oneOf('marketing', 'calendar')(raw.yearIs, 'yearIs') === 'marketing',
    world, ...(recounted ? { recounted } : {}), usual: usualOf(raw.usual, 'usual'), without: withoutOf(raw, world, recounted), countries: countriesOf(raw.countries, world[world.length - 1]),
    credit: {
      words: words(named.attribution, 'sources.attribution'), ...updatedIn(named, 'sources'), changedOn: orNull(day)(raw.changedOn, 'changedOn'),
      links: each((item, at) => { const link = object(item, at), kind = words(link.kind, `${at}.kind`), href = words(link.url, `${at}.url`); return Object.hasOwn(LINKS, kind) && /^https:\/\//.test(href) ? [{ label: LINKS[kind], href }] : [] })(raw.links, 'links').flat(),
    },
  }
}
