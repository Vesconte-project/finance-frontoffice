import type { DensityRow } from './charts-market'
import type { IndicatorSources } from './indicator'
import type { Link } from './links'
import type { Dividends } from './markets'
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

export type MonthsOf = { months: number; /** The middle change of the market in those months, percent. */ middle: number }
/** How the middle change of a month is written: the bars and the sentence under them read the same figure. */
export const MIDDLE_CHANGE: InstrumentUnit = { kind: 'percent' }
/** What a stock market did in the months the currency rose and in those it fell, in the market's own money. */
export type ShareMarket = {
  key: string
  name: string
  href?: string
  /** "euros". */
  money: string
  basis: Dividends | null
  /** Why it has no figures, in up to three words. */
  missing: string | null
  months: {
    since: InstrumentDate
    until: InstrumentDate
    /** Months between them that lack days. */
    leftOut: number
    rose: MonthsOf
    fell: MonthsOf
    /** How closely the two moved by month. Null when one of them did not move. */
    link: Link | null
  } | null
}
/** The markets, the one of its own place first; or why there is none, with what else is to be said of it. */
export type CurrencyShares = { markets: readonly ShareMarket[]; none: { reason: string; note: string | null } | null; sources: IndicatorSources }

/** The countries whose money it is. */
export type CurrencyUsers = readonly { name: string; href: string }[]

/** The money a currency is read in when the reader names none. */
export const OWN_MONEY = 'USD'
/** Read in itself, a currency stands beside the dollar, and the dollar beside the euro. */
export const besideOf = (code: string | null, money: string): string => (code !== money ? money : code === OWN_MONEY ? 'EUR' : OWN_MONEY)

/** What each tab of a currency is drawn from. `money` is the reader's, the same on all of them. */
export type CurrencyTab = { id: string; name: string; code: string | null; money: string; page: string }
