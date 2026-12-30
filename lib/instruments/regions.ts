import type { Answer } from './answer'
import { formatInstrumentDate, listed } from './format'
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
  /** What has to be known of it. */
  note?: string
}
export const PLACE_FIGURES = {
  net_arrivals: { label: 'Net arrivals', counts: 'People who moved in less those who moved out, per 1,000 residents', sent: 'per_thousand', basis: null, signed: true, note: 'Moves inside the country count too, and so do corrections of the count.' },
  population_change: { label: 'Population change', counts: 'People gained or lost in the year, per 1,000 residents', sent: 'per_thousand', basis: null, signed: true, note: 'Counts births, deaths and moves.' },
  home_income: { label: 'Income', counts: 'After taxes, per person a year', sent: 'money', basis: 'current_prices', note: 'Before inflation.' },
  unemployment_15_to_74: { label: 'Unemployment', counts: 'Without a job, of people aged 15 to 74 who work or look for work', sent: 'percent', basis: null, note: 'From a survey, so small regions move more from year to year.' },
  short_let_nights: { label: 'Short lets', counts: 'Nights that guests stayed in the year', sent: 'count', basis: null, note: 'Booked on the large platforms. A big region has more nights because it is big.' },
} as const satisfies Record<string, Kept>
export type PlaceFigure = keyof typeof PLACE_FIGURES
export const placeFigure = (figure: PlaceFigure): Kept => PLACE_FIGURES[figure]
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
  sources: IndicatorSources
}
/** One region over the years. No points: the measure is not published for it. */
export type PlaceLine = {
  figure: PlaceFigure
  id: string
  name: string
  unit: InstrumentUnit | null
  points: readonly SeriesPoint[]
  breaks?: readonly InstrumentDate[]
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

/** Light to strong. */
export const SHADES = ['s0', 's1', 's2', 's4', 's6'] as const
/**
 * The shade of each region: as many regions in one as in another, since a few very high ones would leave all the others alike. Two with
 * one value have one shade. A region without a figure is not here.
 */
export function shadesOf(places: readonly Pick<Place, 'id' | 'value'>[]): ReadonlyMap<string, (typeof SHADES)[number]> {
  const values = places.flatMap(({ value }) => (value === null ? [] : [value])).sort((a, b) => a - b)
  return new Map(places.flatMap(({ id, value }) => (value === null ? [] : [[id, SHADES[Math.floor((values.indexOf(value) * SHADES.length) / values.length)]] as const])))
}

/** "After taxes, per person a year, 2023 · Larger regions". A country of one region has no size of them. */
export const viewWords = ({ figure, period, level, places }: Pick<PlacesView, 'figure' | 'period' | 'level' | 'places'>) => `${placeFigure(figure).counts}${period ? `, ${formatInstrumentDate(period)}` : ''}${places.length > 1 ? ` · ${LEVELS[level]}` : ''}`

/** In the place of the year, where there is none. */
export const FEW_PLACES = 'No single year has figures for most of these regions. Each one has its own line.'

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
