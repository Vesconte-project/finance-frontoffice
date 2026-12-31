import 'server-only'
import { areaPlace } from './area-places'
import { PRODUCERS, TRADERS, type Amount, type Area, type Measured, type Ranked, type Rest, type StocksOfUse, type Supply, type SupplyYear, type Unknown, type Usual, type WorldTotal, type WorldYear } from './commodity-supply'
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
const yearOf = (raw: Raw, where: string): SupplyYear => ({ label: words(raw.label, `${where}.label`), state: stateOf(raw.state, `${where}.state`) })
const usualOf: Read<Usual | null> = orNull((value, where) => {
  const raw = object(value, where), stocksOfUse = amount(raw.stocksOfUse, `${where}.stocksOfUse`)
  return stocksOfUse === null ? null : { stocksOfUse, years: count(raw.years, `${where}.years`) }
})
const stateOf = oneOf('past', 'estimate', 'projection')
const whyOf = oneOf('withheld', 'not_available', 'too_small', 'only_a_lower_limit', 'only_an_upper_limit', 'within_rounding')
/** Said only where it applies, and by a backend that knows it. */
const whyIn = (raw: Raw, where: string): { why?: Unknown } => (raw.why === undefined ? {} : { why: whyOf(raw.why, `${where}.why`) })
const amountOf: Read<Amount> = (value, where) => {
  const raw = object(value, where)
  return { value: amount(raw.value, `${where}.value`), share: amount(raw.share, `${where}.share`), ...whyIn(raw, where), ...(raw.state === undefined ? {} : { state: stateOf(raw.state, `${where}.state`) }) }
}
/** What is left after some countries: the source's own figure, or one worked out, which is only as good as the rounding of its world. */
const leftOf: Read<Rest> = (value, where) => {
  const raw = object(value, where)
  return { ...amountOf(value, where), ...(raw.published !== undefined && flag(raw.published, `${where}.published`) ? { published: true } : {}), ...(raw.within === undefined ? {} : { about: number(raw.within, `${where}.within`) > 0 }) }
}
const unknownOf = (area: Area, { why }: Amount) => (why ? [{ ...area, why }] : [])
/** Nothing is left where the list has every one of them. */
const restOf = (after: Rest | undefined) => (after && !(after.value === 0 && !after.share) ? after : null)
/** A small one needs one figure more for its countries to be told apart. */
const digitsOf = (most: number) => (most >= 100 ? 1 : 2)

/** "Iron ore (usable ore): mine production of a year" in its parts. A title of another form is said whole. */
function measuredOf(value: unknown, where: string): Measured | null {
  const raw = object(value, where), title = words(raw.title, `${where}.title`)
  // The crop itself, which its unit already says.
  if (words(raw.concept, `${where}.concept`) === 'commodity_output') return null
  const [, of = title, content = null, what = title] = /^(.+?)(?: \((.+)\))?: (.+?)(?: of a year)?$/.exec(title) ?? []
  return { of, content, what }
}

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

/** What the parts of the countries are of: the newest year of the world. */
function worldOf(raw: Raw, world: readonly WorldYear[]): WorldTotal {
  const last = each(object)(raw.world, 'world')[world.length - 1], countries = orNull(object)(raw.countries, 'countries'), rounded = countries?.worldRoundedTo === undefined ? {} : object(countries.worldRoundedTo, 'countries.worldRoundedTo')
  // By measure here: a year has several figures.
  const whys = last.why === undefined ? {} : object(last.why, 'world.why')
  return { value: world[world.length - 1].output, rounded: rounded.output !== undefined, ...(whys.output === undefined ? {} : { why: whyOf(whys.output, 'world.why.output') }) }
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
    const areas = order ? each(words)(order.areas, `${where}.areas`) : [], rest = order ? each(leftOf)(order.rest, `${where}.rest`) : []
    if (rest.length !== areas.length) refuse(`${where}.rest`)
    const shown = areas.slice(0, most), unknown = [...members].flatMap(([key, { member, at }]) => (member[measure] === undefined ? [] : unknownOf(areaOf(key, member.country, at), amountOf(member[measure], `${at}.${measure}`))))
    return {
      areas: shown.map((key) => { const found = members.get(key) ?? refuse(`${where}.areas`); return { ...areaOf(key, found.member.country, found.at), ...amountOf(found.member[measure], `${found.at}.${measure}`) } }),
      ...(unknown.length ? { unknown } : {}), rest: restOf(shown.length || !unknown.length ? rest[shown.length - 1] : leftOf(object(raw.rest, 'countries.rest')[measure], `countries.rest.${measure}`)),
    }
  }
  return { producers: first('output', PRODUCERS), netExports: first('netExports', TRADERS) }
}

/** Members without a figure, or with nothing left, come after those that the rest of the world is counted after. */
function reservesOf(value: unknown): Supply['reserves'] {
  const raw = orNull(object)(value, 'reserves')
  if (!raw) return undefined
  const measured = measuredOf(raw.measured, 'reserves.measured') ?? refuse('reserves.measured'), world = object(raw.world, 'reserves.world'), total = amount(world.value, 'reserves.world.value')
  const members = each((item, at) => { const member = object(item, at); return { ...areaOf(member.area, member.country, at), ...amountOf(member, at) } })(raw.members, 'reserves.members'), after = each(leftOf)(raw.restAfter, 'reserves.restAfter')
  const ranked = members.slice(0, after.length), areas = ranked.slice(0, PRODUCERS), unknown = members.slice(after.length).flatMap((member) => unknownOf(member, member))
  if (after.length > members.length || ranked.some((member) => member.value === null)) refuse('reserves.restAfter')
  return {
    ...yearOf(raw, 'reserves'), measured, group: oneOf('instrument', 'group')(raw.of, 'reserves.of') === 'group',
    unit: { name: words(object(raw.unit, 'reserves.unit').name, 'reserves.unit.name'), digits: digitsOf(total ?? Math.max(0, ...members.map((member) => member.value ?? 0))), trimmed: true },
    world: { value: total, rounded: world.roundedTo !== undefined, ...whyIn(world, 'reserves.world') },
    ranked: { areas, ...(unknown.length ? { unknown } : {}), rest: restOf(areas.length || !unknown.length ? after[areas.length - 1] : leftOf(raw.rest, 'reserves.rest')) },
  }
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
  const unit = object(raw.unit, 'unit'), sources = each(object)(raw.sources, 'sources'), sourceOf = (figure: string) => sources.find((source, at) => each(words)(source.figures, `sources[${at}].figures`).includes(figure))
  const most = Math.max(...world.map(({ output, use }) => output ?? use ?? 0))
  // Both are new: a backend that does not send them yet has neither.
  const titles = raw.measured === undefined ? {} : object(raw.measured, 'measured'), output = titles.output === undefined ? null : measuredOf(titles.output, 'measured.output'), reserves = raw.reserves === undefined ? undefined : reservesOf(raw.reserves)
  // The block of a metal says itself what its source did to the world, so the credit is that of the countries.
  const named = (output && sourceOf('countries')) ?? sourceOf('world') ?? refuse('sources')
  return {
    unit: { name: words(unit.name, 'unit.name'), one: orNull(words)(unit.one, 'unit.one'), kilograms: amount(unit.kilograms, 'unit.kilograms'), digits: digitsOf(most), ...(output ? { trimmed: true } : {}) },
    ...(output ? { output: { ...output, world: worldOf(raw, world) } } : {}), ...(reserves ? { reserves } : {}),
    crop: oneOf('marketing', 'calendar')(raw.yearIs, 'yearIs') === 'marketing',
    world, ...(recounted ? { recounted } : {}), usual: usualOf(raw.usual, 'usual'), without: withoutOf(raw, world, recounted), countries: countriesOf(raw.countries, world[world.length - 1]),
    credit: {
      words: words(named.attribution, 'sources.attribution'), ...updatedIn(named, 'sources'), changedOn: orNull(day)(raw.changedOn, 'changedOn'),
      links: each((item, at) => { const link = object(item, at), kind = words(link.kind, `${at}.kind`), href = words(link.url, `${at}.url`); return Object.hasOwn(LINKS, kind) && /^https:\/\//.test(href) ? [{ label: LINKS[kind], href }] : [] })(raw.links, 'links').flat(),
    },
  }
}
