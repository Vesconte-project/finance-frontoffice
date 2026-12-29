import type { InstrumentDate, InstrumentUnit, SeriesPoint } from './view'

/**
 * What the charts first drawn for currencies and commodities are drawn from:
 * `DensityStrips`, `CostCurve`, `PriceLanes`, `PlaceMap` and `MarginPanels`. As in `view.ts`,
 * every figure arrives; the charts only place it.
 */

/* ---------- DensityStrips ---------- */

export type DensityRow = {
  key: string
  /** "10 years". */
  label: string
  low: number
  high: number
  /** The two ends as they are written. */
  ends: readonly [low: string, high: string]
  /** How often each level was seen, 0 to 1 of the most frequent: equal steps, the first from `low` and the last to `high`. */
  density: readonly number[]
  /** Share of the days below the latest value, in percent, where it is known. */
  below?: number
  /** In its place, the level seen most often: "1.08 to 1.09". */
  common?: string
}

/* ---------- CostCurve ---------- */

export type CostBlock = {
  key: string
  name: string
  href?: string
  /** Output a day or a year, in the chart's `outputUnit`. */
  output: number
  /** Cost of one unit, by the measure chosen. */
  cost: number
  /** Not one company: the producers that publish nothing, gathered. */
  rest?: boolean
}

/* ---------- PriceLanes ---------- */

export type PriceLane = {
  key: string
  name: string
  href?: string
  /** What is measured: "US average, monthly". */
  basis: string
  /** 100 on the chart's first date. */
  points: readonly SeriesPoint[]
  /** The lowest or the highest point, the same way in every lane of a chart; `after` says which, and how long after the start. */
  peak: { date: InstrumentDate; value: number; after: string }
}

/* ---------- PlaceMap ---------- */

export type MapPlace = {
  key: string
  name: string
  href?: string
  longitude: number
  latitude: number
  /** Sets the area of its circle. */
  value: number
}

/* ---------- MarginPanels ---------- */

export type MarginPanel = {
  key: string
  name: string
  href?: string
  /** "Producer", "Airline". */
  role: string
  /** Operating margin in percent, oldest first. */
  margin: readonly SeriesPoint[]
  /** The commodity's average price over the same quarters. */
  price: readonly SeriesPoint[]
}

export type { InstrumentUnit }
