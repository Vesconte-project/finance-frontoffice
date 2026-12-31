import type { Answer } from './answer'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue, listed } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit, RankedRow, SeriesGap, SeriesPoint } from './view'

/**
 * A country by region: one measure at a time, on a map and in a list, and the line of one region over the years. A measure is an entry
 * of `PLACE_FIGURES`, with every word about it; `regions-reader.ts` reads them and `components/instruments/pages/country-regions.tsx`
 * draws them. Nothing is worked out here: no average of the regions, no score, and no figure of another year or of a larger region.
 */

/** The backend's names of the two sizes of region: `nuts2` is made of `nuts3`. Not every measure comes for the small ones. */
export type PlaceLevel = 'nuts2' | 'nuts3'
export const LEVELS: Readonly<Record<PlaceLevel, string>> = { nuts3: 'Smaller regions', nuts2: 'Larger regions' }

type Kept = {
  /** One or two words, in the choice of measures. */
  label: string
  /** What is counted, before the year. */
  counts: string
  /** As the backend says it. */
  sent: 'per_thousand' | 'money' | 'percent' | 'count'
  basis: 'current_prices' | null
  /** A change, written with its sign. */
  signed?: true
  /** Right after a figure that stands alone, where the figure does not say it. */
  per?: string
  /** A number of things: that of the country is larger than any region's, and is never drawn on one scale with them. */
  adds?: true
  /** What has to be known of it. */
  note?: string
}
export const PLACE_FIGURES = {
  net_arrivals: { label: 'Net arrivals', counts: 'People who moved in less those who moved out, per 1,000 residents', sent: 'per_thousand', basis: null, signed: true, per: 'per 1,000 residents', note: 'Moves inside the country count too, and so do corrections of the count.' },
  population_change: { label: 'Population change', counts: 'People gained or lost in the year, per 1,000 residents', sent: 'per_thousand', basis: null, signed: true, per: 'per 1,000 residents', note: 'Counts births, deaths and moves.' },
  home_income: { label: 'Income', counts: 'After taxes, per person a year', sent: 'money', basis: 'current_prices', per: 'per person a year', note: 'Before inflation.' },
  unemployment_15_to_74: { label: 'Unemployment', counts: 'Without a job, of people aged 15 to 74 who work or look for work', sent: 'percent', basis: null, note: 'From a survey, so small regions move more from year to year.' },
  short_let_nights: { label: 'Short lets', counts: 'Nights that guests stayed in the year', sent: 'count', basis: null, per: 'nights', adds: true, note: 'Booked on the large platforms. A big region has more nights because it is big.' },
} as const satisfies Record<string, Kept>
export type PlaceFigure = keyof typeof PLACE_FIGURES
export const placeFigure = (figure: PlaceFigure): Kept => PLACE_FIGURES[figure]
/** A figure as it is written, a change with its sign. */
export const placeWords = ({ figure, unit }: Pick<PlacesView, 'figure' | 'unit'>, value: number, short = false) => (placeFigure(figure).signed ? formatSignedInstrumentValue : formatInstrumentValue)(value, unit, short)
export const isPlaceFigure = (key: string): key is PlaceFigure => Object.hasOwn(PLACE_FIGURES, key)

/** What a source says of a figure. */
export const MARKS = {
  estimate: 'Estimate', projection: 'Projection', provisional: 'Provisional', small_sample: 'Small sample', other_definition: 'Counted differently', break: 'New way of counting', other: 'Marked by the source',
} as const
export type PlaceMark = keyof typeof MARKS

export type Place = {
  id: string
  name: string
  /** The larger region that it is in. */
  parent: string | null
  value: number | null
  marks: readonly PlaceMark[]
  /** The year of its last figure, for one without a figure in the year of the map. */
  last?: InstrumentDate
}
/** Why no region has a year. `not_known`: the region of a line alone has none. */
export const LEFT_OUT = {
  places_do_not_add_up: 'The regions do not add up to the country', not_compared: 'Not compared with the country yet', not_published: 'Not published', not_known: 'No figures',
} as const
export type LeftOut = keyof typeof LEFT_OUT
export type EmptyYear = { date: InstrumentDate; reason: LeftOut }

/** Every region of a country by one measure, in one year. */
export type PlacesView = {
  figure: PlaceFigure
  /** Those that the country has, in the order to show. */
  figures: readonly PlaceFigure[]
  level: PlaceLevel
  unit: InstrumentUnit
  /** Null where no year has a figure of most regions: none is drawn with one, and each has its line. */
  period: InstrumentDate | null
  places: readonly Place[]
  /** The country itself in the same year, where it has that year. */
  whole: { name: string; value: number; marks: readonly PlaceMark[] } | null
  /** The years that no region has. */
  empty: readonly EmptyYear[]
  sources: IndicatorSources
}
/** The answer to a measure that none of the sources has for the regions of the country. */
export type NoPlaces = { none: true }
/** One region over the years. No points: the measure is not published for it. */
export type PlaceLine = {
  figure: PlaceFigure
  id: string
  name: string
  unit: InstrumentUnit | null
  points: readonly SeriesPoint[]
  breaks?: readonly InstrumentDate[]
  /** Of the region (`own`) and of the country (`whole`): one stops its own line alone. */
  gaps: readonly SeriesGap[]
  /** The whole country counted in the same way, where the backend has it. */
  whole: { name: string; points: readonly SeriesPoint[]; breaks?: readonly InstrumentDate[] } | null
  marks: readonly { date: InstrumentDate; marks: readonly PlaceMark[] }[]
  /** Drawn anew: since when, and what was there before. */
  redrawn: { since: InstrumentDate; was: readonly string[] } | null
  sources: IndicatorSources
}
/** What the block opens on: the first measure, and the line of the region that is first in it. */
export type RegionsOpening = { view: PlacesView; line: Answer<PlaceLine> }

/** The highest first, then by name those that had a figure once, and those that never had one. */
export const ranked = (places: readonly Place[]): Place[] => [...places].sort((a, b) => (a.value === null || b.value === null ? Number(a.value === null) - Number(b.value === null) || Number(!a.last) - Number(!b.last) : b.value - a.value) || a.name.localeCompare(b.name, 'en'))

export const missingOf = ({ last }: Place) => (last ? `Last in ${last}` : 'No figures')
/** The rows of the list. `shades`: those of the map beside it, where there is one. */
export const rowsOf = (places: readonly Place[], shades?: ReadonlyMap<string, string>): RankedRow[] => ranked(places).map((place) => ({
  key: place.id, name: place.name, value: place.value, selectable: true, ...(place.value === null ? { missing: missingOf(place) } : {}), ...(shades?.has(place.id) ? { shade: shades.get(place.id) } : {}), ...(place.marks.length ? { basis: place.marks.map((mark) => MARKS[mark]).join(', ') } : {}),
}))

/**
 * The region that stands for the one a reader chose, in a measure that can be of other regions: itself, the larger one that it
 * is in, the first of those inside it or, without any, the first of all.
 */
export function placeIn(places: readonly Place[], chosen: Pick<Place, 'id' | 'parent'>): Place {
  const all = ranked(places)
  return all.find(({ id }) => id === chosen.id) ?? all.find(({ id }) => id === chosen.parent) ?? all.find(({ parent }) => parent === chosen.id) ?? all[0]
}

/** Light to strong: of a level and of a change over zero, and of a change under it. */
const ABOVE = ['s0', 's1', 's2', 's4', 's6'] as const, BELOW = ['n0', 'n1', 'n2', 'n4', 'n6'] as const
export type Shade = (typeof ABOVE)[number] | (typeof BELOW)[number] | 'zero'
export const isBelow = (shade: string) => (BELOW as readonly string[]).includes(shade)
/** Of a change, on both sides of zero: more would be more than a reader can tell apart. */
const EACH_SIDE = 3
/**
 * The shade of each region: as many regions in one as in another, since a few very high ones would leave all the others alike. Two with
 * one value have one shade, and the highest always has the strongest. A change is split at zero, and as far over it as under it is as
 * strong. A region without a figure is not here.
 */
export function shadesOf(view: Pick<PlacesView, 'figure' | 'unit'> & { places: readonly Pick<Place, 'id' | 'value'>[] }): ReadonlyMap<string, Shade> {
  const { signed } = placeFigure(view.figure), valued = view.places.flatMap(({ id, value }) => (value === null ? [] : [{ id, value }]))
  // One that is written as zero is neither over nor under it.
  const isZero = (value: number) => Boolean(signed) && !/[1-9]/.test(placeWords(view, value))
  // Two that are written alike are one figure to a reader, and have one shade.
  const alike = new Map<string, number>()
  const sizeOf = (value: number) => { const size = signed ? Math.abs(value) : value, words = placeWords(view, size); if (!alike.has(words)) alike.set(words, size); return alike.get(words)! }
  const moved = valued.filter(({ value }) => !isZero(value)), sizes = moved.map(({ value }) => sizeOf(value)).sort((a, b) => a - b)
  const many = signed && moved.some(({ value }) => value < 0) && moved.some(({ value }) => value > 0) ? EACH_SIDE : ABOVE.length
  const groupOf = (value: number) => Math.floor((sizes.indexOf(sizeOf(value)) * many) / sizes.length), groups = [...new Set(moved.map(({ value }) => groupOf(value)))].sort((a, b) => a - b)
  const strength = (value: number) => (groups.length === 1 ? 2 : Math.round((groups.indexOf(groupOf(value)) * (ABOVE.length - 1)) / (groups.length - 1)))
  return new Map(valued.map(({ id, value }) => [id, isZero(value) ? 'zero' : (signed && value < 0 ? BELOW : ABOVE)[strength(value)]] as const))
}
/** The legend: the lowest and the highest figure of each shade, from the lowest shade to the highest. */
export function shadeLimits(view: Parameters<typeof shadesOf>[0], shades: ReadonlyMap<string, Shade>): { shade: Shade; says: string }[] {
  const ends = new Map<Shade, [number, number]>()
  for (const { id, value } of view.places) {
    const shade = shades.get(id), [low, high] = (shade && ends.get(shade)) ?? [Infinity, -Infinity]
    if (shade && value !== null) ends.set(shade, [Math.min(low, value), Math.max(high, value)])
  }
  const { unit } = view, sorted = [...ends].sort(([, [a]], [, [b]]) => a - b)
  // A long number is shortened, by no more than leaves each shade apart from the next. An amount of money is short as it is.
  const ways: ((value: number) => string)[] = [...(unit.kind === 'count' ? [1, 2, 3].map((decimals) => (value: number) => placeWords({ ...view, unit: { ...unit, decimals } }, value, true)) : []), (value) => placeWords(view, value)]
  const write = ways.find((way) => sorted.every(([, [low]], at) => at === 0 || way(sorted[at - 1][1][1]) !== way(low))) ?? ways[ways.length - 1]
  return sorted.map(([shade, own]) => ({ shade, says: [...new Set(own.map(write))].join(' to ') }))
}

/** "After taxes, per person a year, 2023 · Larger regions". A country of one region has no size of them. */
export const viewWords = ({ figure, period, level, places }: Pick<PlacesView, 'figure' | 'period' | 'level' | 'places'>) => `${placeFigure(figure).counts}${period ? `, ${formatInstrumentDate(period)}` : ''}${places.length > 1 ? ` · ${LEVELS[level]}` : ''}`

/** In the place of the year, where there is none. */
export const FEW_PLACES = 'No single year has figures for most of these regions. Each one has its own line.'

/** "2020, 2022: the regions do not add up to the country.", of the years after that of the map: why it is not newer. The earlier ones are said under the line. */
export function leftOut({ period, empty }: Pick<PlacesView, 'period' | 'empty'>): string | null {
  const years = new Map<LeftOut, string[]>()
  for (const { date, reason } of empty) if (period && date > period) years.set(reason, [...(years.get(reason) ?? []), date])
  return years.size ? [...years].map(([reason, dates]) => `${dates.join(', ')}: ${LEFT_OUT[reason].toLowerCase()}.`).join(' ') : null
}

/** More years than these are said by how many there are. */
const NAMED = 4
/** What the line of a region has to say of itself: what its source marked, and that it was drawn anew. */
export function lineWords({ marks, redrawn }: Pick<PlaceLine, 'marks' | 'redrawn'>): string {
  const years = new Map<PlaceMark, string[]>()
  for (const { date, marks: said } of marks) for (const mark of said) years.set(mark, [...(years.get(mark) ?? []), date])
  return [
    redrawn ? `This region was drawn in ${redrawn.since}, in place of ${listed(redrawn.was)}. Earlier years are worked out by the source.` : null,
    ...[...years].map(([mark, dates]) => `${MARKS[mark]}: ${dates.length > NAMED ? `${dates.length} years from ${dates[0]} to ${dates[dates.length - 1]}` : listed(dates)}.`),
  ].filter(Boolean).join(' ')
}
