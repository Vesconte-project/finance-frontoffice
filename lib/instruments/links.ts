import type { ScatterAxis } from './charts-time'
import type { InstrumentDate, InstrumentSeries } from './view'

/** How closely two moved together, −1 to 1, over so many weeks. `low` to `high` is where that lies with about 95% confidence, where the backend says it. */
export type Link = { tie: number; weeks: number; low?: number; high?: number }

/** One that an instrument is measured against. */
export type Factor = {
  key: string
  name: string
  /** What it is measured by: a fund's symbol, "against other currencies". */
  code: string
  href: string
  axis: ScatterAxis
  /** By window. One its prices do not cover is left out. */
  link: Readonly<Record<string, Link>>
  /** The moves of both in every week they have in common. */
  weeks: { dates: readonly InstrumentDate[]; own: readonly number[]; other: readonly number[] }
  /** The same link over the year before each date, with the range it could lie in. */
  through: { series: InstrumentSeries; range: readonly { date: InstrumentDate; low: number; high: number }[] }
}

/** What a fund or a coin moved with, by the weekly moves of both. */
export type Links = { ownAxis: ScatterAxis; windows: readonly { key: string; label: string }[]; factors: readonly Factor[] }
