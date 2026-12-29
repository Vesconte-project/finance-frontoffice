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
export type Amount = { value: number | null; share: number | null }
/** The first areas of an order, and the rest of the world after them. */
export type Ranked = { areas: readonly (Area & Amount)[]; rest: Amount | null }
export type Supply = {
  unit: { name: string; /** What one of them is: "bale of 480 lb". */ one: string | null; kilograms: number | null; digits: 1 | 2 }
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
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
/** "Million tonnes, crop year 2026/27, projection". */
export const metaOf = (supply: Supply) => `${upper(supply.unit.name)}, ${yearName(supply).toLowerCase()} ${yearWords(newest(supply))}`

/** Amounts of the crop, without their unit: that is said once over them. */
export const amountUnit = ({ unit }: Supply): InstrumentUnit => ({ kind: 'index', decimals: unit.digits })
/** An amount that would be written as zero and is not. */
const written = (value: number, unit: InstrumentUnit & { decimals?: number }) => {
  const text = formatInstrumentValue(value, unit)
  return value !== 0 && !/[1-9]/.test(text) ? `under ${formatInstrumentValue(10 ** -(unit.decimals ?? 1), unit)}` : text
}
const amountWords = (supply: Supply, value: number) => `${written(value, { kind: 'index', decimals: supply.unit.digits })} ${supply.unit.name}`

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

/* ---------- Producing countries, net exports ---------- */

const REST = 'Rest of the world', NOT_WORKED_OUT = 'Not calculated'
const ofPart = (share: number) => formatInstrumentValue(share, { ...PERCENT, part: true })
const linked = ({ key, name, href }: Area) => ({ key, name, ...(href ? { href } : {}) })
/** Bars are parts of the world's output, and each says its amount. */
export function producerRows(supply: Supply, { areas, rest }: Ranked): RankedRow[] {
  const row = ({ value, share }: Amount) => ({ value: share, ...(share === null ? { missing: NOT_WORKED_OUT } : {}), ...(value === null ? {} : { basis: amountWords(supply, value) }) })
  return [...areas.map((area) => ({ ...linked(area), ...row(area) })), ...(rest ? [{ key: 'rest', name: REST, rest: true, ...row(rest) }] : [])]
}
export function placesOf({ areas }: Ranked): { places: MapPlace[]; note: string | null } {
  const off = areas.filter(({ place }) => !place).map(({ said }) => said)
  return {
    places: areas.flatMap((area) => (area.place && area.value !== null && area.value > 0 ? [{ ...linked(area), ...area.place, value: area.value }] : [])),
    note: off.length ? `Not on the map: ${listed(off)}.` : null,
  }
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
