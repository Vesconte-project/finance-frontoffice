import type { DensityRow } from './charts-market'
import type { IndicatorSources } from './indicator'
import type { StudyView } from './study'
import type { Connection, InstrumentDate, InstrumentIdentity, InstrumentUnit, RankedRow } from './view'

/** What a currency's page is drawn from, once `currency-reader.ts` has read the backend's answers. */

/** Why there is no figure: the reader's money has no rate we may show, or the reader has this very money and it has no trade basket. */
export type NoFigure = 'no_rate' | 'no_basket'

/** Its rate in the reader's money, or its trade basket for a reader who has it. */
export type CurrencyStudy = {
  name: string
  /** What the figures are, under its name. */
  line: string
  missing: NoFigure | null
  value: InstrumentIdentity['value']
  change: InstrumentIdentity['change']
  chapter: { view: StudyView; /** What the change is of: "US dollars for 1 euro". */ context: string } | null
  /** How many days it spent at each rate, by how far back. */
  levels: { value: number; date: InstrumentDate; unit: InstrumentUnit; /** What was counted: "Trade basket", "Euros for 1 Danish krone". */ of: string; rows: readonly DensityRow[] } | null
  /** Whether the backend counts it against a trade basket, whatever money it is read in here. Null when it does not say. */
  basket: boolean | null
  sources: IndicatorSources
}

/** The periods a change is measured over, by the backend's name of each. */
export const PERIODS = { change_1d: '1D', change_1w: '1W', change_1m: '1M', change_1y: '1Y', change_5y: '5Y' } as const

/** What every other currency did, counted in this one. */
export type CurrencyChanges = {
  missing: NoFigure | null
  periods: Readonly<Record<string, readonly RankedRow[]>>
  /** The last day most of them have. A row of another day says its own. */
  date: InstrumentDate | null
  sources: IndicatorSources
}

/** The other currencies, by how closely each moved with this one over a year. */
export type CurrencyRelated = {
  connections: readonly Connection[]
  /** Its own last 12 months. */
  line: Connection['mini'] | null
  /** False when it is tied to the reader's money: how the others moved then says nothing of it. */
  own: boolean
  /** Those tied to the reader's money, by name. */
  still: readonly string[]
  sources: IndicatorSources
}

/** The countries whose money it is. */
export type CurrencyUsers = readonly { name: string; href: string }[]
