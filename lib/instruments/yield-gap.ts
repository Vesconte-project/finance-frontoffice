import type { Answer } from './answer'
import type { IndicatorSources } from './indicator'
import type { YieldStudy } from './rates'
import type { Connection, InstrumentDate, InstrumentSeries, SeriesGap, SeriesRange } from './view'

/** What one government pays for ten years beside another, once `yield-gap-reader.ts` has read the backend's answers. */

export type GapMissing = 'no_source' | 'not_alike' | 'few_in_common'
/** One country's yield less another's, month by month. */
export type CountryGap = { own: string; against: string; missing: GapMissing | null; /** Null with a reason. */ gap: { series: InstrumentSeries; ranges: readonly SeriesRange[]; gaps: readonly SeriesGap[] } | null }

type Country = { key: string; name: string }
/** The page's own country, null where nobody can say whose bonds they are, and those it can be read against. */
export type GapCountries = { own: Country | null; others: readonly Country[] }
/** Whose yield can be taken away from the page's: `area` by the day, on the page's own curve, and the `countries` by the month. */
export type YieldGaps = {
  area: YieldStudy['gap']
  /** Still on their way where the page has an `area`, which waits for none of them. */
  countries: GapCountries | Promise<GapCountries>
  /** The first of the countries, where the page has no `area`. */
  opens: { key: string; came: Answer<CountryGap> } | null
}

export type BondsRelated = {
  own: string
  missing: 'no_source' | 'not_monthly' | 'ended' | 'few_countries' | null
  connections: readonly Connection[]
  line: Connection['mini'] | null
  /** Why the last year of its own has no line. */
  recounted?: readonly InstrumentDate[]
  /** The months between which they were compared. */
  from: InstrumentDate | null
  to: InstrumentDate | null
  sources: IndicatorSources
}
