import type { InstrumentDate, InstrumentUnit, SeriesPoint } from './view'

/**
 * What the charts first drawn for currencies and commodities are drawn from: `PeriodBars`,
 * `DensityStrips`, `CostCurve`, `PriceLanes`, `PlaceMap` and `MarginPanels`. As in `view.ts`,
 * every figure arrives; the charts only place it.
 */

/* ---------- PeriodBars ---------- */

export type PeriodItem = {
  key: string
  /** Under the column: "2019", "Q3 '26". */
  label: string
  /** For the reading; `label` when absent. */
  name?: string
  /** One signed size per series, in their order; null when it is not known. */
  values: readonly (number | null)[]
  /** Why a value is null, 1–3 words. */
  missing?: string
  /** What the parts come to, as sent: a mark over the stack. */
  total?: number
  /** A second value on the same scale, a line across the column: the usual change of the week. */
  tick?: number
}

/* ---------- DensityStrips ---------- */

export type DensityRow = {
  key: string
  /** "10 years". */
  label: string
  low: number
  high: number
  /** How often each level was seen, 0 to 1 of the most frequent, evenly from `low` to `high`. */
  density: readonly number[]
  /** Share of the days below the latest value, in percent. */
  below: number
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
  /** The farthest from 100 and how long after the start. */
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
