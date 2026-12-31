import type { ColumnItem } from './charts-rows'
import type { CurveTerm, UndatedLine } from './charts-time'
import type { MapPlace } from './charts-market'
import { formatInstrumentValue, listed } from './format'
import type { IndicatorSources } from './indicator'
import { RECOUNTED, recountedNote } from './recounted'
import type { InstrumentUnit, RankedRow } from './view'

/**
 * What the world makes, uses, stores and trades of a commodity, by crop year, and every word about it. The backend works
 * out every sum, share and difference: nothing here adds, divides or converts.
 */

export type YearState = 'past' | 'estimate' | 'projection'
export type SupplyYear = { /** As it is written, `2026/27`: never a date, and never on an axis of dates. */ label: string; state: YearState }
export type WorldYear = SupplyYear & { output: number | null; use: number | null; stocksChange: number | null } & StocksOfUse
/** Stocks as a part of a year's use, and why there is none: stocks said to be under zero have none. */
export type StocksOfUse = { stocksOfUse: number | null; noStocks: 'Under zero' | 'Not known' }
/** The median of the years before the newest, and of how many. */
export type Usual = { stocksOfUse: number; years: number }
export type Area = { key: string; name: string; /** As a sentence has it: "the US". */ said: string; href?: string; place: { longitude: number; latitude: number } | null }
/** Why there is no figure: of a country, of the world, or of a rest that is lost in the rounding of the world. */
export type Unknown = 'withheld' | 'not_available' | 'too_small' | 'only_a_lower_limit' | 'only_an_upper_limit' | 'within_rounding'
export type Amount = { value: number | null; share: number | null; why?: Unknown; /** Where it is not the one of its block. */ state?: YearState }
/** `published` by the source itself. Worked out from a world that it rounds, it is `about` that much. */
export type Rest = Amount & { published?: true; about?: boolean }
/** The first areas of an order, and the rest of the world after them. */
export type Ranked = { areas: readonly (Area & Amount)[]; /** Those that the source names without a figure. */ unknown?: readonly (Area & { why: Unknown })[]; rest: Rest | null }
/** `trimmed`: a decimal is written only where an amount has one. */
export type AmountUnit = { name: string; digits: 1 | 2; trimmed?: true }
/** What a figure is of, in the words of the answer: "Iron ore", "usable ore", "mine production". */
export type Measured = { of: string; content: string | null; what: string }
export type WorldTotal = { value: number | null; rounded: boolean; why?: Unknown }
export type Supply = {
  unit: AmountUnit & { /** What one of them is: "bale of 480 lb". */ one: string | null; kilograms: number | null }
  /** Whether its years run from harvest to harvest. */
  crop: boolean
  world: readonly WorldYear[]
  /** The first years of another way of counting, by label. */
  recounted?: readonly string[]
  usual: Usual | null
  /** The world without the area that holds the most, where that is a large part of all. */
  without: { area: Area; share: number; /** By label. */ years: Readonly<Record<string, StocksOfUse>>; usual: Usual | null; /** The first years of a way of counting that is new in this line and not in the world's. */ recounted?: readonly string[] } | null
  /** In the newest year of the world. Null where it has no figure of a country. */
  countries: { producers: Ranked; netExports: Ranked } | null
  /** What its output is of, where that is more than the crop itself. */
  output?: Measured & { world: WorldTotal }
  /** What is left in the ground, by country, in a unit of its own. The source gives it no year: `label` is the last one of its edition. `group` where it is of several metals together. */
  reserves?: SupplyYear & { measured: Measured; group: boolean; unit: AmountUnit; world: WorldTotal; ranked: Ranked }
  credit: Pick<IndicatorSources[number], 'words' | 'updatedOn'> & { links: readonly { label: string; href: string }[]; changedOn: string | null }
}

/** How many areas each list has, before the rest of the world. */
export const PRODUCERS = 7, TRADERS = 8

const PERCENT = { kind: 'percent' } as const
/** Nothing before the first year of the world is there to be apart from. */
const anewOf = ({ world, recounted = [] }: Supply) => recounted.filter((label) => label !== world[0].label)
const apartAt = (supply: Supply, { label }: SupplyYear) => (anewOf(supply).includes(label) ? { apart: RECOUNTED } : {})
const anewNote = (supply: Supply) => (anewOf(supply).length ? [recountedNote(anewOf(supply), undefined, (label) => label)] : [])
export const newest = ({ world }: Supply): WorldYear => world[world.length - 1]
/** "2026/27, projection". */
export const yearWords = ({ label, state }: SupplyYear) => (state === 'past' ? label : `${label}, ${state}`)
export const yearName = ({ crop }: Supply) => (crop ? 'Crop year' : 'Year')
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1), lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
/** "Million tonnes, crop year 2026/27, projection". */
export const metaOf = (supply: Supply) => `${upper(supply.unit.name)}, ${yearName(supply).toLowerCase()} ${yearWords(newest(supply))}`

/** Amounts of the crop, without their unit: that is said once over them. */
export const amountUnit = ({ unit: { digits, trimmed } }: { unit: AmountUnit }): InstrumentUnit & { kind: 'index' } => ({ kind: 'index', ...(trimmed ? { decimals: 0, most: digits } : { decimals: digits }) })
/** An amount that would be written as zero and is not. */
const written = (value: number, unit: InstrumentUnit & { kind: 'index' }) => {
  const text = formatInstrumentValue(value, unit)
  return value !== 0 && !/[1-9]/.test(text) ? `under ${formatInstrumentValue(10 ** -(unit.most ?? unit.decimals ?? 1), unit)}` : text
}
const amountWords = (unit: AmountUnit, value: number) => `${written(value, amountUnit({ unit }))} ${unit.name}`

/** "Each is a bale of 480 lb, 217.7 kg." Nothing for tonnes, and no weight twice. */
export function eachIs({ unit: { one, kilograms } }: Supply): string | null {
  if (!one) return null
  return `Each is a ${one}${kilograms === null || /\bkg\b/.test(one) ? '' : `, ${formatInstrumentValue(kilograms, { kind: 'index', decimals: 1 })} kg`}.`
}

/** What is drawn hollow or dashed, said where some of it is drawn. */
const notOver = (drawn: readonly (string | false)[]): string[] => {
  const some = drawn.filter((one) => one !== false)
  return some.length ? [`${upper(some.join(' and '))} are estimates and projections.`] : []
}

/* ---------- Which blocks it has figures for ---------- */

/** A block that the answer has no figure for keeps saying what it will show. */
export const hasStocks = ({ world }: Supply) => world.some(({ stocksOfUse, noStocks }) => stocksOfUse !== null || noStocks === 'Under zero')
export const hasUse = ({ world }: Supply) => world.some(({ use, stocksChange }) => use !== null || stocksChange !== null)
export const hasTrade = ({ countries }: Supply) => Boolean(countries?.netExports.areas.length)

/* ---------- Stocks at year end ---------- */

const HOLDS = { past: 'held', estimate: 'is estimated to hold', projection: 'is projected to hold' } as const

export const withoutName = ({ without }: Supply) => (without ? `World without ${without.area.said}` : null)
export function stocksOf(supply: Supply): { stats: { key: string; label: string; value: number | null; missing: string; usual: Usual | null }[]; columns: ColumnItem[]; note: string } {
  const { world, usual, without } = supply, now = newest(supply), other = withoutName(supply), years = usual?.years ?? without?.usual?.years, open = world.filter(({ state }) => state !== 'past')
  const otherIn = (year: SupplyYear): StocksOfUse => without?.years[year.label] ?? { stocksOfUse: null, noStocks: 'Not known' }
  return {
    stats: [{ key: 'world', label: 'World', value: now.stocksOfUse, missing: now.noStocks, usual }, ...(without ? [{ key: 'without', label: other!, value: otherIn(now).stocksOfUse, missing: otherIn(now).noStocks, usual: without.usual }] : [])],
    columns: world.map((year) => ({
      key: year.label, label: year.label, ...apartAt(supply, year), values: [year.stocksOfUse], ...(year.stocksOfUse === null ? { missing: year.noStocks } : {}),
      ...(year.state === 'past' ? {} : { open: year.state }), ...(without ? { line: otherIn(year).stocksOfUse, ...(otherIn(year).stocksOfUse === null ? { lineMissing: otherIn(year).noStocks } : {}), ...(without.recounted?.includes(year.label) ? { lineApart: RECOUNTED } : {}) } : {}),
    })),
    note: [
      ...(without ? [`${upper(without.area.said)} ${HOLDS[now.state]} ${formatInstrumentValue(without.share, PERCENT)} of the world’s stocks at the end of ${now.label}.`] : []),
      ...(years ? [`Usual is the middle of the ${years} years before.`] : []),
      ...anewNote(supply), ...(without?.recounted ? [recountedNote(without.recounted, other!, (label) => label)] : []),
      ...notOver([open.some(({ stocksOfUse }) => stocksOfUse !== null) && 'hollow columns', without !== null && open.some((year) => otherIn(year).stocksOfUse !== null) && 'the dashed end of the line']),
    ].join(' '),
  }
}

/* ---------- Producing countries, reserves, net exports ---------- */

const REST = 'Rest of the world', NOT_WORKED_OUT = 'Not calculated'
const ofPart = (share: number) => formatInstrumentValue(share, { ...PERCENT, part: true })
const linked = ({ key, name, href }: Area) => ({ key, name, ...(href ? { href } : {}) })
const WHY: Readonly<Record<Unknown, string>> = { withheld: 'Withheld', not_available: 'Not available', too_small: 'Too small to show', only_a_lower_limit: 'Only a lower limit', only_an_upper_limit: 'Only an upper limit', within_rounding: 'Too small to tell' }
const ownState = ({ state }: Amount) => (state === undefined ? [] : [state === 'past' ? 'not marked as an estimate' : state])
/** A part that is worked out from a rounded world has no decimal to give. */
const aboutPart = (share: number) => { const text = formatInstrumentValue(share, { ...PERCENT, decimals: 0, part: true }); return text.startsWith('<') ? text : `about ${text}` }
/** Bars are parts of the world's output, and each says its amount. Where the world has no total, `amounts`, there is no part of it to draw. */
export function producerRows({ unit }: { unit: AmountUnit }, { areas, unknown = [], rest }: Ranked, amounts = false): RankedRow[] {
  const row = (amount: Rest) => {
    const { value, share, why, about, published } = amount, drawn = amounts ? value : share, basis = [...(amounts || value === null ? [] : [`${about ? 'about ' : ''}${amountWords(unit, value)}`]), ...ownState(amount), ...(published && value !== null ? ['as published'] : [])].join(', ')
    return { value: drawn, ...(about && !amounts && share !== null ? { written: aboutPart(share) } : {}), ...(drawn === null ? { missing: why ? WHY[why] : NOT_WORKED_OUT } : {}), ...(basis ? { basis: amounts ? upper(basis) : basis } : {}) }
  }
  return [
    ...areas.map((area) => ({ ...linked(area), ...row(area) })), ...unknown.map((area) => ({ ...linked(area), value: null, missing: WHY[area.why] })),
    ...(rest ? [{ key: 'rest', name: REST, rest: true, ...row(rest) }] : []),
  ]
}
export function placesOf({ areas }: Ranked): { places: MapPlace[]; note: string | null } {
  const off = areas.filter(({ place }) => !place).map(({ said }) => said)
  return {
    places: areas.flatMap((area) => (area.place && area.value !== null && area.value > 0 ? [{ ...linked(area), ...area.place, value: area.value }] : [])),
    note: off.length ? `Not on the map: ${listed(off)}.` : null,
  }
}

export type CountryView = { key: 'output' | 'reserves'; label: string; meta: string; note: string; map: { name: string; value: string; unit: InstrumentUnit; places: MapPlace[] } | null; list: { name: string; unit: InstrumentUnit; rows: RankedRow[] } }
const totalNote = (unit: AmountUnit, { value, rounded, why }: WorldTotal) => (value === null ? (why ? [`World total: ${WHY[why].toLowerCase()}.`] : []) : rounded ? [`World total: ${amountWords(unit, value)}, rounded by the source.`] : [])

/** What of the tab the source does not say itself. */
export function workedOut(supply: Supply): string {
  if (hasStocks(supply)) return 'Shares, the rest of the world and stocks as % of use'
  return [supply.countries?.producers, supply.reserves?.ranked].some((ranked) => ranked?.rest && ranked.rest.value !== null && !ranked.rest.published) ? 'Shares and the rest of the world' : 'Shares'
}

/** Who makes it, and who has what is left in the ground: two measures, never one divided by the other. */
export function countryViews(name: string, supply: Supply): CountryView[] {
  const { countries, output, reserves } = supply, now = newest(supply), made = countries?.producers
  const view = (key: CountryView['key'], ranked: Ranked, unit: AmountUnit, amounts: boolean, words: { label: string; meta: string; map: string; value: string; list: string; notes: (string | null)[] }): CountryView[] => {
    const rows = producerRows({ unit }, ranked, amounts), { places, note } = placesOf(ranked)
    return rows.length ? [{
      key, label: words.label, meta: words.meta, note: [...words.notes, ranked.rest?.about && ranked.unknown?.length ? 'The rest includes countries without a figure.' : null, note].filter(Boolean).join(' '),
      map: ranked.areas.length ? { name: `${words.map}, on a map`, value: words.value, unit: { ...amountUnit({ unit }), after: ` ${unit.name}` }, places } : null,
      list: { name: words.list, unit: amounts ? amountUnit({ unit }) : PERCENT, rows },
    }] : []
  }
  const content = (measured: Measured) => measured.content && `${upper(measured.content)}.`
  const most = `Countries that produce the most ${name}`
  return [
    ...(!made ? [] : !output
      ? view('output', made, supply.unit, false, { label: 'Production', meta: `Share of world output, ${yearName(supply).toLowerCase()} ${yearWords(now)}`, map: `${name} output by country`, value: 'Output', list: most, notes: [eachIs(supply)] })
      : view('output', made, supply.unit, output.world.value === null, {
        label: 'Production', meta: `${output.world.value === null ? `${upper(output.what)}, ${supply.unit.name}` : `Share of world ${output.what}`}, ${yearWords(now)}`,
        map: `${name} ${output.what} by country`, value: upper(output.what), list: most, notes: [content(output), eachIs(supply), ...totalNote(supply.unit, output.world)],
      })),
    ...(!reserves ? [] : view('reserves', reserves.ranked, reserves.unit, reserves.world.value === null, {
      // Of several metals together: the choice, the line over the figures and their names all say so.
      label: reserves.group ? 'Group reserves' : 'Reserves',
      meta: upper([...(reserves.group ? [reserves.measured.of] : []), ...(reserves.world.value === null ? [...(reserves.group ? [] : [reserves.measured.what]), reserves.unit.name] : [`share of world ${reserves.measured.what}`]), yearWords({ ...reserves, label: 'latest' })].join(', ')),
      map: reserves.group ? `${reserves.measured.of}, reserves by country` : `${name} reserves by country`, value: reserves.group ? 'Group reserves' : 'Reserves',
      list: reserves.group ? `Countries with the largest reserves, ${lower(reserves.measured.of)}` : `Countries with the largest ${name} reserves`,
      notes: [content(reserves.measured), `Latest edition, with data to ${reserves.label}.`, ...totalNote(reserves.unit, reserves.world)],
    })),
  ]
}
/** Sellers first, then buyers. An amount has its sign, and the part of world trade says none: a buyer's is as large as it is. */
export function tradeRows({ areas, rest }: Ranked): RankedRow[] {
  const row = ({ value, share }: Amount) => ({ value, ...(value === null ? { missing: NOT_WORKED_OUT } : {}), ...(share === null ? {} : { basis: `${ofPart(Math.abs(share))} of world trade` }) })
  return [...[...areas].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).map((area) => ({ ...linked(area), ...row(area) })), ...(rest ? [{ key: 'rest', name: REST, rest: true, ...row(rest) }] : [])]
}

/* ---------- Supply and use ---------- */

export function balanceOf(supply: Supply): { terms: CurveTerm[]; lines: UndatedLine[]; changes: ColumnItem[]; note: string } {
  const { world } = supply, open = world.filter(({ state }) => state !== 'past'), line = (key: 'output' | 'use', label: string): UndatedLine => ({ key, label, values: Object.fromEntries(world.map((year) => [year.label, year[key]])) })
  return {
    // Years stand one step apart, by their place in the list and never as dates.
    terms: world.map((year, at) => ({ key: year.label, label: year.label, name: yearWords(year), at, ...apartAt(supply, year), ...(year.state === 'past' ? {} : { open: true }) })),
    lines: [line('output', 'Produced'), line('use', 'Used')],
    changes: world.map((year) => ({ key: year.label, label: year.label, ...apartAt(supply, year), values: [year.stocksChange], ...(year.stocksChange === null ? { missing: 'Not known' } : {}), ...(year.state === 'past' ? {} : { open: year.state }) })),
    note: [
      ...anewNote(supply),
      ...notOver([open.some(({ output, use }) => output !== null || use !== null) && 'the dashed ends of the lines', open.some(({ stocksChange }) => stocksChange !== null) && 'hollow columns']),
      'The change is stocks at the end less stocks at the start. It can differ from produced less used.',
    ].join(' '),
  }
}
