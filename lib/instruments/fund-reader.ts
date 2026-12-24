import 'server-only'
import type { DatedFrame, DatedRow, RiverFlow, RiverNode, TreemapGroup, TreemapMember } from './charts'
import { NOT_KNOWN, type MemberColumn, type MemberOthers, type MemberRow } from './charts-funds'
import type { ColumnItem } from './charts-rows'
import type { Factor, FundCost, FundHoldings, FundIncome, FundList, FundMap, FundMoves, FundOverlap, FundOverview, FundRiver, FundRows, FundTable, FundThrough, RelatedFunds, SizedFund } from './fund'
import { instrumentHref } from './href'
import { formatInstrumentDate } from './format'
import type { StudyMeasure } from './study'
import type { ChangeBasis, Connection, InstrumentChange, InstrumentIdentity, InstrumentUnit, SeriesPoint } from './view'

/**
 * The one place that knows the shape of the backend's answers on a fund, and turns them into what its page
 * draws (`fund.ts`). It renames, groups and writes; it works out no figure. The only sums are of parts that
 * arrive apart: a group's weight from the backend's own groups, and "the others" as a group less the rows
 * named. An answer that is not what the contract says is refused whole.
 *
 * Contract: finance-backend, `docs/api-contract.json`, `/v1/instruments/{id}/…`.
 */

/* ---------- What the page says from which size on ---------- */

/** Shares are grouped by sector while no more than this part of the fund has none; past it, by country. */
export const SECTOR_UNKNOWN_MAX = 0.5
/** A holding this large has a tile of its own on the map, in percent. */
export const NAMED_FROM = 0.3
/** From this part of a group of bonds on, the one who issued them is the group's title. */
export const ISSUER_FROM = 0.95
/** What a fund owes from this part of it on is said beside the map, which cannot draw it. In percent. */
export const OWED_FROM = 0.1
/** From this part of what falls due on, a list of maturities has its kind's name. */
export const KIND_FROM = 0.9
/** Contracts from this part of the fund on: its holdings are then not all of it. */
export const CONTRACTS_FROM = 0.05
/** Funds that share less than this are not close: with it, half the funds would be close to every other. In percent. */
export const CLOSE_FROM = 5
/** Days after which a list is old. Funds publish every quarter, up to two months after its end. */
export const OLD_AFTER_DAYS = 200
/** Over a year of weeks, a tie weaker than this is chance: such a fund is not related. */
export const TIED_FROM = 0.3
/** Names the wheel has room for. Every close fund is on it, then the ones that moved most like this one. */
export const AROUND = 18
/** Rows of a table before the reader asks for more. */
export const ROWS_FIRST = 100
/** Companies with a name of their own where the money is followed; the others of a sector stand together. */
const FOLLOWED = 6
/** Countries with a name of their own there. */
const COUNTRIES = 8
/** Names in the ranking of a date. */
const RANKED = 15
/** Years of a bond ladder with a column of their own; later ones stand together. */
const LADDER_YEARS = 30

/* ---------- The contract ---------- */

export class FundAnswerError extends Error {
  constructor(where: string) {
    super(`The answer on a fund is not what the contract says: ${where}`)
    this.name = 'FundAnswerError'
  }
}

type Raw = Readonly<Record<string, unknown>>
type Read<T> = (value: unknown, where: string) => T

const refuse = (where: string): never => { throw new FundAnswerError(where) }
const DAY = /^\d{4}-\d{2}-\d{2}$/

const object: Read<Raw> = (value, where) => (value && typeof value === 'object' && !Array.isArray(value) ? value as Raw : refuse(where))
const number: Read<number> = (value, where) => (typeof value === 'number' && Number.isFinite(value) ? value : refuse(where))
const count: Read<number> = (value, where) => (Number.isInteger(value) && (value as number) >= 0 ? value as number : refuse(where))
const words: Read<string> = (value, where) => (typeof value === 'string' && value.trim() ? value.trim() : refuse(where))
const day: Read<string> = (value, where) => (typeof value === 'string' && DAY.test(value) ? value : refuse(where))
const flag: Read<boolean> = (value, where) => (typeof value === 'boolean' ? value : refuse(where))
const oneOf = <T extends string>(...known: readonly T[]): Read<T> => (value, where) => (known.includes(value as T) ? value as T : refuse(where))
/** Null as null; a field left out is not null. */
const orNull = <T,>(read: Read<T>): Read<T | null> => (value, where) => (value === null ? null : read(value, where))
/** A field the source may leave out. */
const maybe = <T,>(read: Read<T>): Read<T | null> => (value, where) => (value === undefined || value === null ? null : read(value, where))
const each = <T,>(read: Read<T>): Read<T[]> => (value, where) => (Array.isArray(value) ? value.map((item, index) => read(item, `${where}[${index}]`)) : refuse(where))
/** One for each date, in their order. */
const through = (dates: number): Read<(number | null)[]> => (value, where) => {
  const read = each(orNull(number))(value, where)
  return read.length === dates ? read : refuse(where)
}
const pendingOf = (raw: Raw) => each(words)(raw.pending, 'pending')
const near = (one: number, two: number, where: string) => (Math.abs(one - two) < 1e-6 ? undefined : refuse(where))

const head: Read<{ id: string; name: string | null }> = (value, where) => {
  const raw = object(value, where)
  return { id: words(raw.id, `${where}.id`).toUpperCase(), name: orNull(words)(raw.name, `${where}.name`) }
}
/** The answer is on the fund that was asked for. */
const own = (value: unknown, symbol: string) => (head(value, 'instrument').id === symbol.toUpperCase() ? undefined : refuse('instrument.id'))

const list = (value: unknown, where: string) => {
  const raw = object(value, where), source = object(raw.source, `${where}.source`)
  return {
    date: day(raw.date, `${where}.date`),
    source: { code: words(source.code, `${where}.source.code`), name: words(source.name, `${where}.source.name`) },
    reference: orNull(words)(raw.reference, `${where}.reference`),
    url: orNull(words)(raw.url, `${where}.url`),
    currency: orNull(words)(raw.currency, `${where}.currency`),
  }
}
const total: Read<{ count: number; weight: number }> = (value, where) => {
  const raw = object(value, where)
  return { count: count(raw.count, `${where}.count`), weight: number(raw.weight, `${where}.weight`) }
}
/** Contracts: how many, and how much of the fund they stand for, null while some have no size. */
const contracts = (value: unknown, where: string) => {
  const raw = object(value, where)
  return { count: count(raw.count, `${where}.count`), share: orNull(number)(raw.amountShare, `${where}.amountShare`) }
}
const held = (value: unknown, where: string) => {
  const raw = object(value, where)
  return {
    key: words(raw.key, `${where}.key`),
    name: maybe(words)(raw.name, `${where}.name`),
    country: maybe(words)(raw.country, `${where}.country`),
    kind: maybe(words)(raw.kind, `${where}.kind`),
    listing: maybe(words)(raw.listing, `${where}.listing`),
    sector: maybe(words)(raw.sector, `${where}.sector`),
    maturity: maybe(day)(raw.maturity, `${where}.maturity`),
    coupon: maybe(number)(raw.coupon, `${where}.coupon`),
    raw,
  }
}
type Held = ReturnType<typeof held>
const position = (value: unknown, where: string) => { const item = held(value, where); return { ...item, weight: number(item.raw.weight, `${where}.weight`) } }
type Position = ReturnType<typeof position>
const group = (value: unknown, where: string) => {
  const raw = object(value, where)
  return { ...total(raw, where), kind: maybe(words)(raw.kind, `${where}.kind`), country: maybe(words)(raw.country, `${where}.country`), sector: maybe(words)(raw.sector, `${where}.sector`) }
}
type Group = ReturnType<typeof group>

const kinds = each((value, where) => { const raw = object(value, where); return { ...total(raw, where), kind: maybe(words)(raw.kind, `${where}.kind`) } })
/** All the holdings by who issued them: the largest issuers, and the others together. */
const issuersOf = (value: unknown, where: string) => {
  const raw = object(value, where), others = object(raw.others, `${where}.others`)
  return {
    rows: each((item, at) => { const one = object(item, at); return { ...total(one, at), name: words(one.name, `${at}.name`), kinds: kinds(one.kinds, `${at}.kinds`) } })(raw.rows, `${where}.rows`),
    others: { ...total(others, `${where}.others`), issuers: count(others.issuers, `${where}.others.issuers`) },
  }
}
type Issuers = ReturnType<typeof issuersOf>

/** `/members`. Null when no list of the fund is held. */
function membersOf(payload: unknown, symbol: string, page = 0) {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const dates = each(day)(raw.dates, 'dates')
  if (raw.list === null) return dates.length ? refuse('list') : null
  const holdings = object(raw.holdings, 'holdings'), pageRows = count(raw.pageRows, 'pageRows'), pages = count(raw.pages, 'pages')
  const all = { ...total(holdings, 'holdings'), groups: each(group)(holdings.groups, 'holdings.groups'), rows: toldApart(each(position)(holdings.rows, 'holdings.rows')) }
  const issuers = maybe(issuersOf)(holdings.issuers, 'holdings.issuers'), owed = maybe(total)(holdings.owed, 'holdings.owed')
  if (owed && owed.weight > 0) refuse('holdings.owed')
  if (issuers) {
    const parts = [...issuers.rows, issuers.others]
    if (parts.reduce((sum, item) => sum + item.count, 0) !== all.count) refuse('holdings.issuers')
    near(parts.reduce((sum, item) => sum + item.weight, 0), all.weight, 'holdings.issuers')
  }
  if (count(raw.page, 'page') !== page) refuse('page')
  if (all.rows.length !== Math.max(0, Math.min(pageRows, all.count - page * pageRows))) refuse('holdings.rows')
  if (all.groups.reduce((sum, item) => sum + item.count, 0) !== all.count) refuse('holdings.groups')
  near(all.groups.reduce((sum, item) => sum + item.weight, 0), all.weight, 'holdings.groups')
  return { list: list(raw.list, 'list'), pages, holdings: { ...all, issuers, owed }, pending: pendingOf(raw), contracts: contracts(raw.derivatives, 'derivatives') }
}
type Members = NonNullable<ReturnType<typeof membersOf>>

const change = (value: unknown, where: string) => {
  const raw = object(value, where)
  oneOf('percent')(raw.unit, `${where}.unit`)
  return { value: number(raw.value, `${where}.value`), from: day(raw.from, `${where}.from`), to: day(raw.to, `${where}.to`), payouts: orNull(oneOf('payouts'))(raw.basis, `${where}.basis`) !== null }
}
const points: Read<SeriesPoint[]> = (value, where) => {
  const read = each((item, at): SeriesPoint => { const raw = object(item, at); return { date: day(raw.date, `${at}.date`), value: number(raw.value, `${at}.value`) } })(value, where)
  return read.length && read.every((point, index) => index === 0 || point.date > read[index - 1].date) ? read : refuse(where)
}

/* ---------- Words ---------- */

const percent = (fraction: number) => fraction * 100
const names = (type: 'region') => new Intl.DisplayNames(['en'], { type, style: 'short', fallback: 'none' })
function countryName(code: string | null): string {
  if (!code) return NOT_KNOWN
  try { return names('region').of(code) ?? NOT_KNOWN } catch { return NOT_KNOWN }
}
/** "euros", "Japanese yen", as the end of "with payouts, in …". */
function moneyWords(code: string): string {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'name' }).formatToParts(2).find((part) => part.type === 'currency')?.value ?? code } catch { return code }
}
/** What a return counts, and in what money where it is not the fund's own. */
const basisIn = (money: string | null): ChangeBasis => (money ? `with payouts, in ${moneyWords(money)}` : 'with payouts')

/** Several of a kind. A kind not here is written as it comes. */
const SEVERAL: Readonly<Record<string, string>> = {
  Bond: 'Bonds', 'Mortgage bond': 'Mortgage bonds', 'Asset-backed bond': 'Asset-backed bonds', 'Cash fund': 'Cash funds',
  'Repurchase agreement': 'Repurchase agreements', 'Structured note': 'Structured notes', Loan: 'Loans', Commodity: 'Commodities',
}
const several = (kind: string | null) => (kind ? SEVERAL[kind] ?? kind : NOT_KNOWN)
const BONDS = new Set(['Bond', 'Mortgage bond', 'Asset-backed bond'])
const SHARES = new Set(['Shares', 'Preferred shares'])
const NO_SECTOR = 'Sector not known'

const monthOf = (date: string) => formatInstrumentDate(date.slice(0, 7))
const isBond = (item: Held) => item.maturity !== null && !SHARES.has(item.kind ?? '')
const couponOf = (item: Held) => (item.coupon === null ? null : `${Number(item.coupon.toFixed(3))}%`)
/** Bonds of one issuer are told apart by what they pay and when they fall due: "4.25% Nov 2034". */
const bondName = (item: Held) => [couponOf(item), monthOf(item.maturity!)].filter(Boolean).join(' ')
/** With the issuer, where nothing beside it says who that is: "United States Treasury 4.25% Nov 2034". */
const fullName = (item: Held) => (isBond(item) ? `${item.name ?? item.kind ?? 'Bond'} ${bondName(item)}` : item.name ?? 'Not named')
/** Who issued every bond among these, when it is one. */
function issuerOf(items: readonly Held[]): string | null {
  const issuers = new Set(items.filter(isBond).map((item) => item.name))
  return issuers.size === 1 ? [...issuers][0] : null
}
/** A company with two kinds of shares is there twice: its tickers tell them apart. */
function toldApart<Item extends Held>(items: readonly Item[]): Item[] {
  const times = new Map<string, number>()
  for (const { name, maturity } of items) if (name && !maturity) times.set(name, (times.get(name) ?? 0) + 1)
  return items.map((item) => (item.name && !item.maturity && item.listing && times.get(item.name)! > 1 ? { ...item, name: `${item.name} (${item.listing})` } : item))
}
const shortName = (item: Held) => (isBond(item) ? [couponOf(item), item.maturity!.slice(0, 4)].filter(Boolean).join(' ') : item.listing ?? undefined)
/** A listing's page: a company's and a fund's share an address. */
const pageOf = (item: Held) => (item.listing ? instrumentHref('fund', item.listing) : undefined)

function listOf(raw: Members['list'], held: Members['contracts'], today: string): FundList {
  const age = (Date.parse(today) - Date.parse(raw.date)) / 86_400_000
  return {
    date: raw.date, source: raw.source.code === 'sec_nport' ? 'the fund’s filing' : raw.source.name, url: raw.url?.startsWith('https://') ? raw.url : null,
    old: age > OLD_AFTER_DAYS,
    contracts: held.count > 0 && (held.share === null || held.share >= CONTRACTS_FROM)
      ? { count: held.count, share: held.share === null ? null : percent(held.share) } : null,
  }
}

/* ---------- What it holds ---------- */

const sumOf = (groups: readonly Group[], keep: (item: Group) => boolean) => groups.reduce((sum, item) => sum + (keep(item) ? item.weight : 0), 0)
/** What it owns: a group below zero is owed. */
const owned = ({ groups }: Members['holdings']) => groups.filter((item) => item.weight > 0)
/** A fund of bonds is one with more of its weight in them than in anything else. */
const ofBonds = (holdings: Members['holdings']) => { const groups = owned(holdings); return sumOf(groups, (item) => BONDS.has(item.kind ?? '')) > sumOf(groups, () => true) / 2 }
const sectorsKnown = (holdings: Members['holdings']) => { const groups = owned(holdings); return sumOf(groups, (item) => item.sector === null) <= sumOf(groups, () => true) * SECTOR_UNKNOWN_MAX }

const weightOf = (rows: readonly Position[]) => rows.reduce((sum, row) => sum + row.weight, 0)
/** Who issued nearly all of a group of bonds: its title then says it once, for every tile. */
function soleIssuer(rows: readonly Position[]): string | null {
  if (!rows.every((row) => BONDS.has(row.kind ?? '') && isBond(row))) return null
  const issuer = rows[0]?.name ?? null, above = rows.filter((row) => row.weight > 0)
  return issuer !== null && weightOf(above.filter((row) => row.name === issuer)) >= weightOf(above) * ISSUER_FROM ? issuer : null
}

/** One tile's worth: a holding, or an issuer with all its holdings of one kind. */
type Tile = { key: string; name: string; code?: string; href?: string; weight: number; count: number }
/** What stands together on the map, whatever it is grouped by: all its weight and count, of which `tiles` are known one by one. */
type Place = { name: string; weight: number; count: number; tiles: readonly Tile[]; /** What the others are, when the tiles beside them are something else: "bonds". */ others?: { one: string; many: string } }

const tilesOf = (rows: readonly Position[], nameOf: (row: Position) => string) => rows.map((row): Tile => ({ key: row.key, name: nameOf(row), code: shortName(row), href: pageOf(row), weight: row.weight, count: 1 }))
const isNamed = (tile: { weight: number }) => percent(tile.weight) >= NAMED_FROM

/** A place as it is drawn, at the size of what is owned: what is owed has no area. */
function drawn({ name, weight, count, tiles, others }: Place): TreemapGroup {
  const below = tiles.filter((tile) => tile.weight < 0), named = tiles.filter(isNamed)
  const add = (items: readonly Tile[], key: 'weight' | 'count') => items.reduce((sum, item) => sum + item[key], 0)
  const rest = Math.max(0, weight - add(below, 'weight') - add(named, 'weight')), left = count - add(below, 'count') - add(named, 'count')
  const members: TreemapMember[] = named.map((tile) => ({ key: tile.key, name: tile.name, code: tile.code, href: tile.href, weight: percent(tile.weight) }))
  // Below a hundredth of a percent there is nothing to draw.
  if (left > 0 && percent(rest) >= 0.01) members.push({ key: `rest:${name}`, name: 'Others', kind: 'rest', count: left, ...(others ? { of: `other ${left === 1 ? others.one : others.many}` } : {}), weight: percent(rest) })
  return { key: name, name, weight: percent(add(named, 'weight') + rest), members }
}

/**
 * How a map is grouped and what its tiles are, from what the fund holds:
 * - shares: a tile for each company, by sector, or by country when few have a sector;
 * - bonds of several issuers: a tile for each issuer, by kind;
 * - bonds nearly all of one issuer (`ISSUER_FROM`): a tile for each bond, under who issued them. So are those of
 *   issuers that are still being added up.
 */
function mapOf(members: Members, today: string): FundMap {
  const { holdings } = members, bonds = ofBonds(holdings), sectors = !bonds && sectorsKnown(holdings), issuers = bonds ? severalIssuers(holdings) : null
  const placeOf = (item: Pick<Group, 'kind' | 'country' | 'sector'>) => (
    bonds || (item.kind && !SHARES.has(item.kind)) ? several(item.kind) : sectors ? item.sector ?? NO_SECTOR : countryName(item.country))
  const groups = new Map<string, { kind: string | null; weight: number; count: number; rows: Position[] }>()
  for (const item of holdings.groups) {
    const group = groups.get(placeOf(item)) ?? { kind: item.kind, weight: 0, count: 0, rows: [] }
    groups.set(placeOf(item), { ...group, weight: group.weight + item.weight, count: group.count + item.count })
  }
  for (const row of holdings.rows) groups.get(placeOf(row))?.rows.push(row)
  const places = issuers ? [...groups].map(([name, { kind, weight, count }]) => ({ name, weight, count, tiles: issuerTiles(issuers.rows, kind), others: othersOfKind(kind) })) : placesByHolding(groups, members.pages === 1)
  const owed = -percent(holdings.owed?.weight ?? 0), countries = !bonds && !sectors
  return {
    list: listOf(members.list, members.contracts, today), itemName: issuers ? 'Issuer' : bonds ? 'Bond' : 'Holding', countries,
    ariaLabel: issuers ? 'Issuers by kind of bond' : bonds ? 'Bonds by kind' : sectors ? 'Holdings by sector' : 'Holdings by country in the filing',
    groups: places.map(drawn).filter((group) => group.members.length).sort((a, b) => b.weight - a.weight),
    owed: owed >= OWED_FROM ? owed : null,
    smaller: issuers ? issuers.others.issuers + issuers.rows.filter((issuer) => !issuer.kinds.some(isNamed)).length : 0,
  }
}

/** Who issued the bonds of a fund, unless one issuer has nearly all of them or they are not added up yet. */
function severalIssuers(holdings: Members['holdings']): Issuers | null {
  const { issuers } = holdings, inBonds = (kinds: readonly { kind: string | null; weight: number }[]) => kinds.reduce((sum, item) => sum + (BONDS.has(item.kind ?? '') && item.weight > 0 ? item.weight : 0), 0)
  return issuers && Math.max(0, ...issuers.rows.map((issuer) => inBonds(issuer.kinds))) < inBonds(owned(holdings)) * ISSUER_FROM ? issuers : null
}
/** Two issuers can have one name: their places in the list tell them apart. */
const issuerTiles = (rows: Issuers['rows'], kind: string | null) => rows.flatMap(({ name, kinds }, index): Tile[] => kinds.filter((item) => item.kind === kind).map(({ weight, count }) => ({ key: `issuer:${index}:${kind}`, name, weight, count })))
/** How many issuers the others of one kind have is not known, only how many holdings. */
const othersOfKind = (kind: string | null) => (kind && SEVERAL[kind] ? { one: kind.toLowerCase(), many: SEVERAL[kind].toLowerCase() } : { one: 'holding', many: 'holdings' })

/** Who issued them is known of the rows that came: only a list that came `whole` can say it of a group. */
function placesByHolding(groups: ReadonlyMap<string, { weight: number; count: number; rows: readonly Position[] }>, whole: boolean): Place[] {
  const titled = new Set<string>()
  return [...groups].flatMap(([name, { weight, count, rows }]): Place[] => {
    const issuer = whole ? soleIssuer(rows) : null
    if (issuer === null || titled.has(issuer)) return [{ name, weight, count, tiles: tilesOf(rows, fullName) }]
    titled.add(issuer)
    const own = rows.filter((row) => row.name === issuer), left = rows.filter((row) => row.name !== issuer)
    return [{ name: issuer, weight: weightOf(own), count: own.length, tiles: tilesOf(own, bondName) }, { name: `Other ${name.toLowerCase()}`, weight: weightOf(left), count: left.length, tiles: tilesOf(left, fullName) }]
  })
}

/** The country a filing gives is not always where a company does business: wherever it stands, it is said to be the filing's. */
const COUNTRY = 'Country in filing'
const COLUMN = {
  issuer: { key: 'issuer', label: 'Issuer', beside: true },
  sector: { key: 'sector', label: 'Sector', filter: true }, country: { key: 'country', label: COUNTRY, filter: true }, kind: { key: 'kind', label: 'Kind', filter: true },
  due: { key: 'due', label: 'Due', date: true }, coupon: { key: 'coupon', label: 'Yearly interest', unit: { kind: 'percent', decimals: 3 } },
} as const satisfies Record<string, MemberColumn>

/** Every cell a row can have: which of them are columns is the table's to say. */
const cellsOf = (item: Pick<Group, 'kind' | 'country' | 'sector'>) => ({ sector: item.sector ?? NOT_KNOWN, country: countryName(item.country), kind: item.kind ?? NOT_KNOWN })
/** `alone` names a bond without its issuer, which a column or the note beside the list says. */
const rowOf = (alone: boolean) => (item: Position): MemberRow => ({
  key: item.key, name: alone && isBond(item) ? bondName(item) : fullName(item), ...(isBond(item) && item.name ? { also: item.name } : {}), ...(BONDS.has(item.kind ?? '') ? {} : { missing: 'None' }), ...(item.listing ? { code: item.listing, href: pageOf(item) } : {}), weight: percent(item.weight),
  cells: { ...cellsOf(item), ...(isBond(item) ? { issuer: item.name ?? NOT_KNOWN } : {}), ...(item.maturity ? { due: item.maturity } : {}), ...(item.coupon !== null ? { coupon: item.coupon } : {}) },
})

function holdingsOf(members: Members, symbol: string, today: string): FundHoldings {
  const { holdings } = members, bonds = ofBonds(holdings), issuer = bonds && members.pages === 1 ? issuerOf(holdings.rows) : null
  const columns: MemberColumn[] = bonds ? [...(issuer === null ? [COLUMN.issuer] : []), COLUMN.due, COLUMN.coupon, COLUMN.kind, COLUMN.country] : [...(sectorsKnown(holdings) ? [COLUMN.sector] : []), COLUMN.country]
  const table: FundTable = {
    symbol: symbol.toUpperCase(), reference: referenceOf(members.list), date: members.list.date, columns, pages: members.pages, count: holdings.count,
    rows: holdings.rows.slice(0, ROWS_FIRST).map(rowOf(bonds)),
    groups: holdings.groups.map((item): MemberOthers => ({ cells: cellsOf(item), count: item.count, weight: percent(item.weight) })),
  }
  return { list: listOf(members.list, members.contracts, today), bonds, itemName: bonds ? 'Bond' : 'Holding', ...(issuer === null ? {} : { issuer }), table }
}

/**
 * Each $100 in the fund, followed from its largest companies through their sectors to the countries of the filing.
 * Sectors are left out while too few holdings have one, and companies in a fund of bonds, whose first stage is the
 * kind of bond. Null when all of it is in one country and there is no sector to tell apart: there is nothing to follow.
 */
function riverOf(members: Members, symbol: string, today: string): FundRiver | null {
  const { holdings } = members, bonds = ofBonds(holdings), groups = owned(holdings), sectors = !bonds && sectorsKnown(holdings)
  const isShare = (item: Pick<Group, 'kind'>) => !item.kind || SHARES.has(item.kind)
  const middleOf = (item: Pick<Group, 'kind' | 'sector'>) => (bonds || (sectors && !isShare(item)) ? several(item.kind) : sectors ? item.sector ?? NO_SECTOR : null)
  const codes = [...new Set(groups.map((item) => item.country))].filter((code) => countryName(code) !== NOT_KNOWN)
    .sort((a, b) => sumOf(groups, (item) => item.country === b) - sumOf(groups, (item) => item.country === a))
  const own = new Set(codes.length > COUNTRIES + 1 ? codes.slice(0, COUNTRIES) : codes)
  const placeOf = (code: string | null) => (code && own.has(code) ? { key: `in:${code}`, name: countryName(code) } : countryName(code) === NOT_KNOWN ? { key: 'in:', name: 'Country not known', kind: 'unknown' as const } : { key: 'in:others', name: 'Other countries', kind: 'rest' as const })
  const followed = bonds ? [] : holdings.rows.filter((row) => row.weight > 0 && isShare(row)).slice(0, FOLLOWED)

  const nodes = new Map<string, RiverNode>(), flows = new Map<string, RiverFlow>()
  const send = (weight: number, path: readonly Omit<RiverNode, 'value'>[]) => {
    const value = percent(weight)
    // What would be written as nothing is not drawn.
    if (value < 0.005) return
    for (const node of path) nodes.set(node.key, { ...node, value: (nodes.get(node.key)?.value ?? 0) + value })
    const keys = path.map((node) => node.key), id = keys.join('>')
    flows.set(id, { path: keys, value: (flows.get(id)?.value ?? 0) + value })
  }
  const start = { key: 'fund', stage: 'fund', name: symbol.toUpperCase() }
  const after = (item: Pick<Group, 'kind' | 'country' | 'sector'>) => {
    const middle = middleOf(item)
    return [...(middle === null ? [] : [{ key: `of:${middle}`, stage: 'middle', name: middle, ...(middle === NO_SECTOR ? { kind: 'unknown' as const } : {}) }]), { stage: 'country', ...placeOf(item.country) }]
  }
  const othersOf = (item: Pick<Group, 'kind' | 'sector'>) => {
    const middle = middleOf(item)
    return { key: `rest:${middle ?? ''}`, stage: 'company', kind: 'rest' as const, name: middle === null ? 'Other holdings' : middle === NO_SECTOR ? 'Others' : isShare(item) ? `Other ${middle.toLowerCase()}` : middle }
  }
  const inGroup = (row: Position, item: Group) => row.kind === item.kind && row.country === item.country && row.sector === item.sector
  for (const row of followed) send(row.weight, [start, { key: row.key, stage: 'company', name: fullName(row), href: pageOf(row) }, ...after(row)])
  for (const item of groups) send(item.weight - weightOf(followed.filter((row) => inGroup(row, item))), [start, ...(bonds ? [] : [othersOf(item)]), ...after(item)])

  const all = [...nodes.values()], middles = all.filter((node) => node.stage === 'middle'), places = all.filter((node) => node.stage === 'country')
  if (places.length < 2 && (bonds || middles.length < 2)) return null
  const last = (node: RiverNode) => (node.kind === 'unknown' ? 2 : node.kind === 'rest' ? 1 : 0)
  const bySize = (a: RiverNode, b: RiverNode) => last(a) - last(b) || b.value - a.value
  middles.sort(bySize)
  places.sort(bySize)
  /** Companies stand in the order of their sectors, so that fewer bands cross. */
  const sectorAt = (node: RiverNode) => middles.findIndex((middle) => [...flows.values()].some(({ path }) => path.includes(node.key) && path.includes(middle.key)))
  const companies = all.filter((node) => node.stage === 'company').sort((a, b) => sectorAt(a) - sectorAt(b) || bySize(a, b))
  const owed = -percent(holdings.owed?.weight ?? 0)
  return {
    list: listOf(members.list, members.contracts, today),
    stages: [
      { key: 'fund', name: 'Fund' }, ...(bonds ? [] : [{ key: 'company', name: 'Holdings' }]),
      ...(middles.length ? [{ key: 'middle', name: bonds ? 'Kinds' : 'Sectors' }] : []), { key: 'country', name: COUNTRY },
    ],
    nodes: [nodes.get('fund')!, ...companies, ...middles, ...places], flows: [...flows.values()],
    start: (middles[0] ?? places[0]).key,
    sectors: bonds ? null : { share: percent(sumOf(groups, (item) => item.sector !== null)), drawn: sectors },
    owed: owed >= OWED_FROM ? owed : null,
  }
}

/** Names one version of one day's list. A source without numbers of its own has only the day. */
const referenceOf = (list: Members['list']) => list.reference ?? list.date

/* ---------- The answers ---------- */

export type FundMembers = { map: FundMap; holdings: FundHoldings; river: FundRiver | null; later: boolean }

/** `/members`: what it holds now. `later` when the map waits for issuers that are still being added up. Null when no list of the fund is held: it then has no page of its own. */
export function readMembers(payload: unknown, symbol: string, today: string): FundMembers | null {
  const members = membersOf(payload, symbol)
  return members && members.holdings.count > 0 ? { map: mapOf(members, today), holdings: holdingsOf(members, symbol, today), river: riverOf(members, symbol, today), later: ofBonds(members.holdings) && members.pending.includes('issuers') } : null
}

/** `/members?page=`: more rows of the same list. */
export function readRows(payload: unknown, symbol: string, page: number): FundRows {
  const members = membersOf(payload, symbol, page) ?? refuse('list')
  return { reference: referenceOf(members.list), page, rows: members.holdings.rows.map(rowOf(ofBonds(members.holdings))) }
}

/** `/members/history`: what it held on every date. */
export function readThrough(payload: unknown, symbol: string): FundThrough {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const dates = each((item, where) => {
    const one = object(item, where)
    return {
      date: day(one.date, `${where}.date`), holdings: total(one.holdings, `${where}.holdings`),
      largest1: orNull(number)(one.largest1, `${where}.largest1`), largest10: orNull(number)(one.largest10, `${where}.largest10`),
      largest50: orNull(number)(one.largest50, `${where}.largest50`), likeEqual: orNull(number)(one.likeEqual, `${where}.likeEqual`),
    }
  })(raw.dates, 'dates')
  if (!dates.length) refuse('dates')
  const weights = through(dates.length), last = dates.length - 1
  const members = each((item, where) => { const one = held(item, where); return { ...one, followed: flag(one.raw.followed, `${where}.followed`), weights: weights(one.raw.weights, `${where}.weights`) } })(raw.members, 'members')
  const parts = (key: 'country' | 'sector') => each((item, where) => { const one = object(item, where); return { of: orNull(words)(one[key], `${where}.${key}`), weights: weights(one.weights, `${where}.weights`) } })
  const countries = parts('country')(raw.countries, 'countries'), sectors = parts('sector')(raw.sectors, 'sectors')
  const maturities = each((item, where) => { const one = object(item, where); return { year: count(one.year, `${where}.year`), weights: weights(one.weights, `${where}.weights`) } })(raw.maturities, 'maturities')

  const now = dates[last], line = (key: 'largest1' | 'largest10' | 'largest50', label: string) => ({ key, label, points: dates.flatMap((item) => { const value = item[key]; return value === null ? [] : [{ date: item.date, value: percent(value) }] }) })
  const lines = [line('largest50', 'Largest 50'), line('largest10', 'Largest 10'), line('largest1', 'Largest')].filter(({ key, points: known }) => known.length && dates.length > 1 && (key !== 'largest50' || now.holdings.count > 50))
  const concentration = now.holdings.count > 10 && now.largest10 !== null
    ? { series: lines, lead: { share: percent(now.largest10), unit: { kind: 'percent', part: true } as const, words: 'of the fund in its largest 10' }, actsLike: now.likeEqual === null ? null : Math.round(now.likeEqual), count: now.holdings.count }
    : null

  // Several dates are chosen from, and each says its own.
  const only = dates.length === 1 ? { only: now.date } : {}
  const inBonds = maturities.reduce((sum, item) => sum + (item.weights[last] ?? 0), 0) > now.holdings.weight / 2
  if (inBonds) {
    const due = members.filter((item) => item.maturity !== null && (item.weights[last] ?? 0) > 0), of = (keep: (kind: string) => boolean) => due.reduce((sum, item) => sum + (keep(item.kind ?? '') ? item.weights[last]! : 0), 0)
    const most = (keep: (kind: string) => boolean) => due.length > 0 && of(keep) >= of(() => true) * KIND_FROM
    const title = most((kind) => BONDS.has(kind)) ? 'Bond maturities' : most((kind) => kind === 'Loan') ? 'Loan maturities' : 'Maturities'
    return { ...only, ladder: { title, ...ladderOf(maturities, dates.map((item) => item.date)) }, concentration }
  }

  const framesOf = (rows: readonly { row: Pick<DatedRow, 'key' | 'name' | 'href' | 'kind'>; followed: boolean; weights: readonly (number | null)[] }[]): DatedFrame[] => dates.map(({ date }, at) => ({
    date,
    rows: rows.flatMap(({ row, followed, weights: known }): DatedRow[] => {
      const value = known[at]
      if (value === null || value <= 0) return []
      const latest = known[last], mark = !followed || row.kind ? undefined : latest === null ? 'gone' as const : at > 0 && known[at - 1] === null ? 'entered' as const : undefined
      return [{ ...row, value: percent(value), latest: latest === null ? null : percent(latest), ...(mark ? { mark } : {}) }]
    }).sort((a, b) => Number(Boolean(a.kind)) - Number(Boolean(b.kind)) || b.value - a.value).filter((row, index) => index < RANKED || row.kind),
  }))
  const unknown = sectors.find((item) => item.of === null)?.weights[last] ?? 0
  const past = [
    { key: 'holding', label: 'Holding', frames: framesOf(toldApart(members).map((item) => ({ row: { key: item.key, name: fullName(item), href: pageOf(item) }, followed: item.followed, weights: item.weights }))) },
    ...(sectors.length > 1 && unknown <= now.holdings.weight * SECTOR_UNKNOWN_MAX ? [{ key: 'sector', label: 'Sector', frames: framesOf(sectors.map((item) => ({ row: { key: item.of ?? NO_SECTOR, name: item.of ?? NO_SECTOR, ...(item.of ? {} : { kind: 'unknown' as const }) }, followed: false, weights: item.weights }))) }] : []),
    ...(countries.filter((item) => item.weights[last] !== null).length > 1 ? [{ key: 'country', label: COUNTRY, frames: framesOf(countries.map((item) => ({ row: { key: item.of ?? NOT_KNOWN, name: countryName(item.of), ...(item.of ? {} : { kind: 'unknown' as const }) }, followed: false, weights: item.weights }))) }] : []),
  ]
  return { ...only, past, concentration }
}

/** One column for each year bonds fall due, the same on every date, and one for all the years after them. */
function ladderOf(maturities: readonly { year: number; weights: readonly (number | null)[] }[], dates: readonly string[]): Omit<NonNullable<FundThrough['ladder']>, 'title'> {
  // From the first year any of the lists has a bond in.
  const known = maturities.filter((item) => item.weights.some((weight) => weight)).sort((a, b) => a.year - b.year), first = known[0].year, end = known[known.length - 1].year
  const later = first + LADDER_YEARS, single = end > later ? later - 1 : end
  const years = Array.from({ length: single - first + 1 }, (_, index) => first + index)
  /** Null for a year with no bond on the date: a column of nothing says nothing. */
  const at = (index: number, keep: (year: number) => boolean) => percent(known.reduce((sum, item) => sum + (keep(item.year) ? item.weights[index] ?? 0 : 0), 0)) || null
  const frames = dates.map((date, index) => ({
    date,
    columns: [
      ...years.map((year) => ({ key: String(year), label: String(year), values: [at(index, (one) => one === year)] })),
      ...(end > single ? [{ key: 'later', label: 'Later', name: `${later} or later`, values: [at(index, (one) => one >= later)] }] : []),
    ],
  }))
  return { series: ['Weight'], frames, max: Math.max(...frames.flatMap((frame) => frame.columns.map((column) => column.values[0] ?? 0))) }
}

/** `/overlap`: the funds that hold most of the same things. Null when nothing was compared. */
export function readOverlap(payload: unknown, symbol: string): FundOverlap | null {
  const raw = object(payload, 'answer'), side = object(raw.own, 'own')
  own(side.instrument, symbol)
  const compared = orNull(count)(raw.compared, 'compared')
  const peers = each((item, where) => {
    const one = object(item, where), fund = head(one.instrument, `${where}.instrument`), far = maybe(flag)(one.farApart, `${where}.farApart`)
    const largest = maybe(each((row, at) => { const both = held(row, at); return { ...both, own: number(both.raw.own, `${at}.own`), other: number(both.raw.other, `${at}.other`) } }))(one.largest, `${where}.largest`)
    return { fund, listed: far ? list(one.list, `${where}.list`).date : undefined, shared: maybe(number)(one.shared, `${where}.shared`), count: maybe(count)(one.count, `${where}.count`), largest: largest ?? [] }
  })(raw.peers, 'peers')
  const pairs = each((item, where) => { const one = object(item, where); return { a: words(one.a, `${where}.a`), b: words(one.b, `${where}.b`), shared: number(one.shared, `${where}.shared`) } })(raw.pairs, 'pairs')
  if (!compared) return null
  const close = peers.flatMap((peer) => (peer.shared !== null && peer.count !== null && percent(peer.shared) >= CLOSE_FROM ? [{ ...peer, shared: percent(peer.shared), count: peer.count }] : []))
  if (!close.length) return { data: null, compared, floor: CLOSE_FROM }
  const id = symbol.toUpperCase(), shown = new Set([id, ...close.map((peer) => peer.fund.id)])
  return {
    compared, floor: CLOSE_FROM,
    data: {
      own: { key: id, code: id, name: head(side.instrument, 'own.instrument').name ?? id },
      peers: close.map(({ fund, listed, shared, count: both, largest }) => { const issuer = issuerOf(largest); return {
        key: fund.id, code: fund.id, name: fund.name ?? fund.id, href: instrumentHref('fund', fund.id), shared, names: both, ...(listed ? { listed } : {}),
        largest: toldApart(largest).map((row) => ({ key: row.key, name: issuer !== null && isBond(row) ? bondName(row) : fullName(row), href: pageOf(row), own: percent(row.own), other: percent(row.other) })),
        ...(issuer === null ? {} : { issuer }),
      } }),
      pairs: Object.fromEntries(pairs.filter(({ a, b }) => shown.has(a) && shown.has(b)).flatMap(({ a, b, shared }) => [[`${a}>${b}`, percent(shared)], [`${b}>${a}`, percent(shared)]])),
    },
  }
}

const SHARING = 'Shared holdings', OTHERS = 'Other funds'

const COST = { key: 'cost', label: 'Yearly cost', unit: { kind: 'percent', decimals: 2 } } as const
/** What one fund costs a year and its net assets, each left out of the answer when there is none. */
const figuresOf = (raw: Raw, where: string) => ({
  cost: maybe((value, at) => { const one = object(value, at); day(one.prospectus, `${at}.prospectus`); return { value: percent(number(one.value, `${at}.value`)), waived: flag(one.afterWaivers, `${at}.afterWaivers`) } })(raw.cost, `${where}.cost`),
  size: maybe((value, at) => { const one = object(value, at); return { value: orNull(number)(one.value, `${at}.value`), currency: orNull(words)(one.currency, `${at}.currency`), date: day(one.date, `${at}.date`) } })(raw.netAssets, `${where}.netAssets`),
})
type Figures = { fund: ReturnType<typeof head> } & ReturnType<typeof figuresOf>

/** The fund's cost and size beside those of the others. An amount in another currency than the fund's own is not put on one scale with it. */
function costOf(raw: Raw, today: string): FundCost | null {
  const figures = (one: Raw, where: string): Figures => ({ fund: head(one.instrument, `${where}.instrument`), ...figuresOf(one, where) })
  const mine = figures(raw, 'answer'), compared = maybe(each((item, where) => figures(object(item, where), where)))(raw.compared, 'compared')
  const money = mine.size?.value != null ? mine.size.currency : null
  const measures: FundCost['measures'] = [...(mine.cost ? [COST] : []), ...(money ? [{ key: 'size', label: READING.net_assets.label, unit: { kind: 'money-compact', currency: money } } as const] : [])]
  const sized = ({ fund, cost, size }: Figures): SizedFund => {
    const amount = size && size.currency === money ? size.value : null
    return {
      key: fund.id, code: fund.id, name: fund.name ?? fund.id, href: instrumentHref('fund', fund.id), waived: cost?.waived ?? false, sized: amount === null ? null : size!.date,
      values: measures.map(({ key }) => (key === 'cost' ? cost?.value ?? null : amount)),
    }
  }
  const changes = maybe(each((item, at) => { const one = object(item, at); return { date: day(one.since, `${at}.since`), value: percent(number(one.value, `${at}.value`)) } }))(raw.costs, 'costs') ?? []
  const alike = maybe(each(words))(raw.alike, 'alike') ?? []
  // A backend of before does not say who it can be compared with.
  if (!compared || !measures.length) return null
  const others = compared.map(sized).filter((item) => item.values.some((value) => value !== null)).sort((a, b) => a.key.localeCompare(b.key)), last = changes.at(-1)
  return {
    name: !mine.cost ? 'Size' : money ? 'Cost and size' : COST.label, measures, own: sized(mine), others,
    alike: alike.map((id) => id.toUpperCase()).filter((id) => others.some((item) => item.key === id)),
    history: mine.cost && changes.length > 1 ? { key: 'cost', label: COST.label, draw: 'steps', points: last!.date < today ? [...changes, { date: today, value: last!.value }] : changes } : null,
  }
}

/** `/related`: other funds by how closely they moved with this one over a year, and what each costs. With `named`, the changes say what currency they are counted in. */
export function readRelated(payload: unknown, symbol: string, named: boolean, today: string): RelatedFunds & { /** Its own prices cannot be counted in that currency. */ missing: boolean } {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const year = (value: unknown, where: string) => {
    const one = object(value, where), line = orNull(object)(one.line, `${where}.line`)
    return { currency: orNull(words)(one.currency, `${where}.currency`), missing: orNull(words)(one.missing, `${where}.missing`) !== null, change: orNull(change)(one.change, `${where}.change`), line: line ? each(number)(line.values, `${where}.line.values`) : null }
  }
  const mine = orNull(year)(raw.own, 'own')
  const peers = each((item, where) => {
    const one = object(item, where), basis = orNull(object)(one.basis, `${where}.basis`)
    if (basis) oneOf('shared_weight')(basis.code, `${where}.basis.code`)
    return { fund: head(one.instrument, `${where}.instrument`), ...year(one, where), tie: orNull(number)(one.tie, `${where}.tie`), shared: basis ? percent(number(basis.value, `${where}.basis.value`)) : null }
  })(raw.peers, 'peers')
  const basis = basisIn(named ? mine?.currency ?? null : null)
  const tied = peers.filter((peer) => peer.tie !== null && Math.abs(peer.tie) >= TIED_FROM).sort((a, b) => Math.abs(b.tie!) - Math.abs(a.tie!))
  const near = tied.filter((peer) => (peer.shared ?? 0) >= CLOSE_FROM), others = tied.filter((peer) => !near.includes(peer)).slice(0, Math.max(0, AROUND - near.length))
  const connections = tied.filter((peer) => near.includes(peer) || others.includes(peer)).map(({ fund, change: moved, line, tie, shared }): Connection => ({
    key: fund.id, kind: 'fund', name: fund.name ?? fund.id, short: fund.id, href: instrumentHref('fund', fund.id), tie: tie!,
    group: shared !== null && shared >= CLOSE_FROM ? SHARING : OTHERS,
    basis: shared === null ? 'holdings not compared' : shared >= CLOSE_FROM ? `${Math.round(shared)}% in the same holdings` : `less than ${CLOSE_FROM}% in the same holdings`,
    ...(line ? { mini: line } : {}),
    ...(moved ? { change: { value: moved.value, unit: 'percent', period: 'in 1 year', tone: 'price', basis } } : {}),
  }))
  return { connections, lastYear: mine?.line ?? undefined, cost: costOf(raw, today), missing: mine?.missing ?? false }
}

const PERIOD = { '1W': 'in 1 week', '1M': 'in 1 month', '6M': 'in 6 months', '1Y': 'in 1 year', '5Y': 'in 5 years', '10Y': 'in 10 years' } as const
/** What each reading is, on its row and over its history. Those of the return count payouts, as the line does. */
const READING: Readonly<Record<'below_high' | 'usual_day' | 'year_return' | 'net_assets' | 'largest_10', { label: string; name: string }>> = {
  below_high: { label: 'Below high', name: 'Below the last high, with payouts' },
  usual_day: { label: 'Usual day', name: 'Size of a usual day’s move, over 3 months' },
  year_return: { label: 'Past year', name: 'Return over 12 months, with payouts' },
  net_assets: { label: 'Size', name: 'Size of the fund' },
  largest_10: { label: 'Largest 10', name: 'Weight of the 10 largest holdings' },
}
const unitOf = (value: unknown, where: string): InstrumentUnit | null => {
  const raw = object(value, where), kind = oneOf('money', 'money-compact', 'percent')(raw.kind, `${where}.kind`), currency = orNull(words)(raw.currency, `${where}.currency`)
  // An amount in a currency nobody knows is written without one.
  return kind === 'percent' ? { kind } : currency ? { kind, currency } : kind === 'money' ? { kind: 'index', decimals: 2 } : null
}

/** The readings do not all go back as far: "Usual range, up to 20 years". */
const usualWords = (years: readonly number[]) => { const most = Math.max(...years); return `Usual range, ${years.length > 1 ? 'up to ' : ''}${most} ${most === 1 ? 'year' : 'years'}` }

/** What the band says: the last price as traded, and its change from the day before. */
export type FundValue = Pick<InstrumentIdentity, 'value' | 'change'>
export type FundStudy = FundOverview & { band: FundValue }

/** Whether part of `/study` or `/related` is still being worked out: a later answer has it. */
export const isPending = (payload: unknown) => pendingOf(object(payload, 'answer')).length > 0

/** `/study`: its return through time and its readings. `named` as in `readRelated`. */
export function readStudy(payload: unknown, symbol: string, named: boolean): FundStudy {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const unit = orNull(unitOf)(raw.unit, 'unit'), context = basisIn(named && unit && 'currency' in unit ? unit.currency ?? null : null)
  const said = (one: ReturnType<typeof change>, period: string): InstrumentChange => ({ value: one.value, unit: 'percent', period, tone: 'price', ...(one.payouts ? { basis: context } : {}) })
  const price = orNull((value, where) => {
    const one = object(value, where)
    oneOf('close')(one.says, `${where}.says`)
    return { value: number(one.value, `${where}.value`), unit: unitOf(one.unit, `${where}.unit`) ?? refuse(`${where}.unit`), date: day(one.date, `${where}.date`) }
  })(raw.value, 'value')
  const moved = orNull(change)(raw.change, 'change')
  const band: FundValue = { value: price ? { ...price, dateLabel: 'Close' } : null, change: price && moved ? said(moved, 'in 1 day') : null }

  const series = each((item, where) => { const one = object(item, where); return { key: words(one.key, `${where}.key`), points: points(one.points, `${where}.points`) } })(raw.series, 'series')
  const ranges = each((item, where) => {
    const one = object(item, where), key = oneOf('1W', '1M', '6M', '1Y', '5Y', '10Y', 'All')(one.key, `${where}.key`), from = day(one.from, `${where}.from`)
    return {
      key, from,
      changes: each((each, at) => ({ ...change(each, at), series: words(object(each, at).series, `${at}.series`) }))(one.changes, `${where}.changes`)
        .map((made) => ({ ...said(made, key === 'All' ? `since ${from.slice(0, 4)}` : PERIOD[key]), series: made.series })),
    }
  })(raw.ranges, 'ranges')
  const years = new Set<number>()
  const measures = each((item, where): StudyMeasure[] => {
    const one = object(item, where), key = oneOf('below_high', 'usual_day', 'year_return', 'net_assets', 'largest_10')(one.key, `${where}.key`), unit = unitOf(one.unit, `${where}.unit`)
    const place = object(one.place, `${where}.place`), usual = orNull(object)(place.usual, `${where}.place.usual`), whole = orNull(oneOf('whole_fund'))(one.covers, `${where}.covers`) !== null
    const range = usual ? { low: number(usual.low, `${where}.place.usual.low`), high: number(usual.high, `${where}.place.usual.high`) } : null, over = number(place.years, `${where}.place.years`)
    const draw = oneOf('line', 'steps')(one.draw, `${where}.draw`), of = day(place.date, `${where}.place.date`)
    // A figure of the holdings list says the day of that list: the line beside it goes on to today.
    const name = [READING[key].name, whole ? 'all share classes' : null, draw === 'steps' ? formatInstrumentDate(of) : null].filter(Boolean).join(', ')
    const measure: Omit<StudyMeasure, 'unit'> = {
      key, label: READING[key].label, name, draw, points: points(one.points, `${where}.points`),
      place: { low: number(place.low, `${where}.place.low`), high: number(place.high, `${where}.place.high`), ...(range ? { usual: [range.low, range.high] as const } : {}) }, ...(range ? { usual: range } : {}),
    }
    if (!unit) return []
    if (range) years.add(Math.max(1, Math.round(over)))
    return [{ ...measure, unit }]
  })(raw.measures, 'measures').flat()
  if (!series.length || !ranges.length || !unit) return { band, study: null }
  return {
    band, context,
    study: { series: series.map((item) => ({ ...item, label: 'With payouts' })), unit, ranges, measures, ...(years.size ? { usualLabel: usualWords([...years]) } : {}) },
  }
}

/** What each fund that others are measured against stands for. One that is not here has its own name. */
const STANDS_FOR: Readonly<Record<string, string>> = {
  SPY: 'Large US companies', IWM: 'Smaller US companies', VGK: 'European companies', EWJ: 'Japanese companies', MCHI: 'Chinese companies',
  TLT: 'Long US government bonds', AGG: 'US bonds', DBC: 'Commodities',
}
const WINDOW = { '1Y': '1 year', '3Y': '3 years', '10Y': '10 years' } as const
const WEEKLY = { kind: 'percent' } as const
const same = (rows: number): Read<number[]> => (value, where) => { const read = each(number)(value, where); return read.length === rows ? read : refuse(where) }
/** "to Dec 23": how far a year that is still running goes. */
const toDay = (date: string) => `to ${formatInstrumentDate(date).replace(/, \d{4}$/, '')}`

/** `/exposure`: how closely it moved with others, and what the exchange rate did to its return. */
export function readMoves(payload: unknown, symbol: string): FundMoves & { /** Its own prices cannot be counted in that currency. */ missing: boolean } {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const traded = orNull(words)(raw.traded, 'traded'), counted = orNull(words)(raw.currency, 'currency') ?? traded
  const factors = each((value, where): Factor => {
    const one = object(value, where), fund = head(one.instrument, `${where}.instrument`), name = STANDS_FOR[fund.id] ?? fund.name ?? fund.id
    const windows = each((item, at) => { const window = object(item, at); return { key: oneOf('1Y', '3Y', '10Y')(window.key, `${at}.key`), tie: number(window.tie, `${at}.tie`), weeks: count(window.weeks, `${at}.weeks`) } })(one.windows, `${where}.windows`)
    const line = each((item, at) => { const point = object(item, at); return { date: day(point.date, `${at}.date`), value: number(point.tie, `${at}.tie`), low: number(point.low, `${at}.low`), high: number(point.high, `${at}.high`) } })(one.through, `${where}.through`)
    const weeks = object(one.weeks, `${where}.weeks`), dates = each(day)(weeks.dates, `${where}.weeks.dates`), moves = same(dates.length)
    if (!windows.length || windows.some((window) => window.weeks > dates.length)) refuse(`${where}.windows`)
    return {
      key: fund.id, code: fund.id, name, href: instrumentHref('fund', fund.id), axis: { label: name, unit: WEEKLY, signed: true },
      link: Object.fromEntries(windows.map(({ key, ...window }) => [key, window])),
      weeks: { dates, own: moves(weeks.own, `${where}.weeks.own`), other: moves(weeks.other, `${where}.weeks.other`) },
      through: { series: { key: fund.id, label: 'Correlation', points: line.map(({ date, value }) => ({ date, value })) }, range: line.map(({ date, low, high }) => ({ date, low, high })) },
    }
  })(raw.others, 'others')
  const effects = each((value, where) => {
    const one = object(value, where), code = words(one.currency, `${where}.currency`)
    let open: { year: number; to: string } | null = null
    const columns = each((item, at): ColumnItem => {
      const year = object(item, at), label = String(count(year.year, `${at}.year`)), to = orNull(day)(year.to, `${at}.to`)
      if (to) open = { year: Number(label), to }
      return { key: label, label, values: [number(year.own, `${at}.own`), number(year.effect, `${at}.effect`)], total: number(year.total, `${at}.total`), ...(to ? { open: toDay(to) } : {}) }
    })(one.years, `${where}.years`)
    return { key: code, label: `In ${code}`, totalLabel: `Return in ${moneyWords(code)}, with payouts`, columns, open: open as { year: number; to: string } | null }
  })(raw.effects, 'effects')
  const windows = Object.entries(WINDOW).map(([key, label]) => ({ key, label })).filter(({ key }) => factors.some((factor) => factor.link[key]))
  return {
    missing: orNull(words)(raw.missing, 'missing') !== null,
    link: factors.length ? { ownAxis: { label: symbol.toUpperCase(), unit: WEEKLY, signed: true }, windows, factors, basis: basisIn(counted) } : null,
    currency: traded && effects.length ? { series: [{ key: 'own', name: `In ${moneyWords(traded)}` }, { key: 'rate', name: 'Exchange rate' }], open: effects.find((effect) => effect.open)?.open ?? null, views: effects.map(({ key, label, totalLabel, columns }) => ({ key, label, totalLabel, columns })) } : null,
  }
}

const QUARTERS = ['January to March', 'April to June', 'July to September', 'October to December'] as const

/** `/income`: what one share was paid, and its value with and without that. Null when it never paid, and when what it paid cannot be confirmed or cannot be counted in that currency. */
export function readIncome(payload: unknown, symbol: string): FundIncome | null {
  const raw = object(payload, 'answer')
  own(raw.instrument, symbol)
  const currency = orNull(words)(raw.currency, 'currency')
  const years = each((value, where) => {
    const one = object(value, where), quarters = each(orNull(number))(one.quarters, `${where}.quarters`)
    if (quarters.length !== QUARTERS.length) refuse(`${where}.quarters`)
    return { year: count(one.year, `${where}.year`), quarters, total: orNull(number)(one.total, `${where}.total`), to: orNull(day)(one.to, `${where}.to`) }
  })(raw.years, 'years')
  const ranges = each((value, where) => {
    const one = object(value, where), key = oneOf('1Y', '5Y', '10Y', 'All')(one.key, `${where}.key`), from = day(one.from, `${where}.from`), changes = object(one.changes, `${where}.changes`)
    const line = each((item, at) => { const point = object(item, at); return { date: day(point.date, `${at}.date`), price: number(point.price, `${at}.price`), collected: number(point.collected, `${at}.collected`) } })(one.points, `${where}.points`)
    if (line.length < 2) refuse(`${where}.points`)
    const period = key === 'All' ? `since ${from.slice(0, 4)}` : PERIOD[key], said = { unit: 'percent', tone: 'price', period } as const
    return {
      key, from,
      series: [{ key: 'both', label: 'With payouts as cash', points: line.map(({ date, collected }) => ({ date, value: collected })) }, { key: 'price', label: 'Price', points: line.map(({ date, price }) => ({ date, value: price })) }],
      changes: [{ ...said, series: 'both', value: number(changes.collected, `${where}.changes.collected`), basis: 'with payouts as cash' as const }, { ...said, series: 'price', value: number(changes.price, `${where}.changes.price`), basis: 'price' as const }],
    }
  })(raw.ranges, 'ranges')
  // An amount in a currency nobody knows says nothing.
  if (!currency || (!years.length && !ranges.length)) return null
  const paidIn = QUARTERS.map((_, quarter) => years.some((year) => year.quarters[quarter] !== null)), whole = years.filter((year) => year.to === null && year.total !== null).at(-1), open = years.find((year) => year.to !== null && year.total !== null)
  const columns = (shares: number) => years.map(({ year, quarters, total, to }): ColumnItem => ({
    key: String(year), label: String(year), values: quarters.filter((_, quarter) => paidIn[quarter]).map((amount) => (amount === null ? null : amount * shares)),
    missing: total === null ? 'Not confirmed' : 'Nothing paid', ...(total === null ? {} : { total: total * shares }), ...(to ? { open: toDay(to) } : {}),
  }))
  return {
    currency, until: orNull(day)(raw.until, 'until'),
    yearly: years.length ? {
      lead: whole ? { share: whole.total!, year: whole.year } : null,
      sizes: [{ key: 'share', label: '1 share', columns: columns(1) }, { key: 'hundred', label: '100 shares', columns: columns(100) }],
      series: QUARTERS.map((name) => ({ key: name, name })).filter((_, quarter) => paidIn[quarter]),
      open: open ? { year: open.year, to: open.to! } : null, unsaid: years.filter((year) => year.total === null).map((year) => year.year),
    } : null,
    capital: ranges.length ? { series: ranges.at(-1)!.series, ranges } : null,
  }
}
