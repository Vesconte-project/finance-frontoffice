import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit, SeriesGap, SeriesPoint } from './view'

/**
 * Everything the site has of a country by region, for one map: a kind of figure ("Homes"), its measures, and the regions
 * they are of. As in `view.ts`, every derived figure arrives.
 */

/** One way to read the regions: "Price", "Rent". */
export type RegionMeasure = {
  key: string
  label: string
  /** What is counted, over the list: "Paid per m², last 12 months". */
  counts: string
  unit: InstrumentUnit
  /** A change, written with its sign. */
  signed?: true
  /** What has to be known of this one, under its line. */
  note?: string
  sources: IndicatorSources
  /** By region, oldest first; `whole` is the country. All end on the same date. */
  points: Readonly<Record<string, readonly SeriesPoint[]>>
  gaps?: readonly SeriesGap[]
  /** The first years of another way of counting, the same for every region. */
  breaks?: readonly InstrumentDate[]
}
export type RegionGroup = { key: string; label: string; measures: readonly RegionMeasure[] }
export type RegionsView = {
  regions: readonly { key: string; name: string }[]
  whole: string
  groups: readonly RegionGroup[]
  shapes: RegionShapes
}
/** Outlines in one box, y down. A name stands at its point; `end` for one that ends there, in the sea. */
export type RegionShapes = {
  width: number
  height: number
  shapes: Readonly<Record<string, string>>
  names: Readonly<Record<string, { x: number; y: number; at: 'middle' | 'end' | 'start'; short?: string }>>
  /** Whose outlines they are, their licence, and that they were changed. */
  credit: string
  insets: readonly { key: string; x: number; y: number; width: number; height: number }[]
}

export type CountryMeasure = {
  key: string
  label: string
  /** What is counted, over the list. */
  counts: string
  unit: InstrumentUnit
  signed?: true
  own: number
  rows: readonly { key: string; name: string; value: number; href?: string }[]
  note: string
  sources: IndicatorSources
}
