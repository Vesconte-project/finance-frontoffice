import type { ViewChoice } from '../view-params'
import type { CountryMeasure, CountryRow, CountrySet } from './country'
import type { ScatterAxis, ScatterItem } from './charts-time'
import type { IndicatorSources } from './indicator'
import type { InstrumentChange, InstrumentDate, InstrumentSeries, InstrumentUnit, InstrumentValue, SeriesGap } from './view'
import type { StudyView } from './study'

/** What the pages of countries are drawn from, once their answers are read (`country-reader.ts`), and what each figure is called. */

export const FIGURE_KEYS = ['output', 'growth', 'inflation', 'unemployment', 'policy_rate', 'house_prices', 'government_debt', 'household_debt', 'debt_service', 'current_account', 'population', 'manufacturing', 'services'] as const
export type FigureKey = (typeof FIGURE_KEYS)[number]
/** The columns of the table that have figures, in their order. */
export const REAL_SETS = ['Economy', 'Rates', 'Debt', 'Sectors'] as const satisfies readonly CountrySet[]
export type RealSet = (typeof REAL_SETS)[number]

type Figure = {
  label: string
  /** Over its own chart, where the label alone says too little. */
  title?: string
  /** What is counted. The way of counting that the answer names comes after it. */
  counts: string
  /** The same in the band, where the whole of it takes two lines of a phone. The chapter has it whole. */
  brief?: string
  set: RealSet
}
export const FIGURES: Readonly<Record<FigureKey, Figure>> = {
  output: { label: 'Output', title: 'Economic output', counts: '', set: 'Economy' },
  growth: { label: 'Growth', title: 'Economic growth', counts: 'Change in a year', set: 'Economy' },
  inflation: { label: 'Inflation', counts: 'Change of consumer prices in 12 months', set: 'Economy' },
  unemployment: { label: 'Unemployment', counts: 'Share of the labour force', set: 'Economy' },
  policy_rate: { label: 'Policy rate', counts: '', brief: 'Set by the central bank', set: 'Rates' },
  house_prices: { label: 'House prices', counts: 'Change in 12 months', set: 'Rates' },
  government_debt: { label: 'Government debt', counts: 'Share of output', set: 'Debt' },
  household_debt: { label: 'Household debt', counts: 'Share of output', set: 'Debt' },
  debt_service: { label: 'Debt payments', counts: 'Share of the income of households and companies', brief: 'Share of income', set: 'Rates' },
  current_account: { label: 'Current account', counts: 'Share of output', set: 'Debt' },
  population: { label: 'Population', counts: 'People, in the middle of the year', set: 'Economy' },
  manufacturing: { label: 'Manufacturing', counts: 'Share of output', set: 'Sectors' },
  services: { label: 'Services', counts: 'Share of output', set: 'Sectors' },
}
export const isFigure = (key: string): key is FigureKey => Object.hasOwn(FIGURES, key)
export const figuresOf = (set: RealSet): FigureKey[] => FIGURE_KEYS.filter((key) => FIGURES[key].set === set)
/** The two that have a chart of their own on the page of a country. */
export const SECTORS: readonly FigureKey[] = ['services', 'manufacturing']

/** "Figure": what the first chapter of a country is about. Every figure, until the country has said which are its own. */
export const figureChoice = (lines: readonly FigureKey[] = FIGURE_KEYS): ViewChoice => ({ param: 'figure', label: 'Figure', options: FIGURE_KEYS.filter((key) => lines.includes(key)).map((key) => ({ value: key, label: FIGURES[key].label })) })

export type CountryStudy = {
  name: string
  /** The figures this country has. None: no source has any. */
  lines: readonly FigureKey[]
  /** The one the answer is about. Null when the country has none. */
  figure: FigureKey | null
  title: string
  /** What is counted and how, for the band and under the figure. */
  line: string
  counts: string
  /** Null, with `view`, where this country has none of it. */
  value: InstrumentValue | null
  change: InstrumentChange | null
  view: StudyView | null
  sources: IndicatorSources
}
export type LatestFigure = { key: FigureKey; label: string; value: number; unit: InstrumentUnit; /** The period it is of, or the day of a rate. */ of: InstrumentDate; counts: string }
export type CountryLatest = { rows: readonly LatestFigure[]; sources: IndicatorSources }
export type CountrySectors = { series: readonly InstrumentSeries[]; gaps: readonly SeriesGap[]; sources: IndicatorSources }
/** `href` is null for one that has no page. */
export type CountryLink = { key: string; kind: string; name: string; href: string | null; reason: string }
export type CountryLinks = { links: readonly CountryLink[] }

export type CountriesTable = { set: RealSet; years: readonly InstrumentDate[]; measures: readonly CountryMeasure[]; rows: readonly CountryRow[]; /** How each measure is counted. */ counts: readonly string[]; sources: IndicatorSources }
export type CountriesPair = { x: ScatterAxis; y: ScatterAxis; items: readonly ScatterItem[]; /** How both are counted, and of which day of a year. */ notes: readonly string[]; sources: IndicatorSources }

type Asked = Readonly<Record<string, string | readonly string[] | undefined>>
export type CountriesAsked = { set: RealSet; x: FigureKey; y: FigureKey }
const OPENS = { x: 'government_debt', y: 'household_debt' } as const
/** What the address of all countries asks for. */
export function countriesAsked(asked: Asked): CountriesAsked {
  const one = (name: string) => { const value = asked[name]; return typeof value === 'string' ? value : value?.[0] ?? '' }
  const known = (name: 'x' | 'y') => { const key = one(name); return isFigure(key) ? key : null }
  const x = known('x') ?? (known('y') === OPENS.x ? OPENS.y : OPENS.x), y = known('y')
  return { set: REAL_SETS.find((set) => set.toLowerCase() === one('columns')) ?? 'Economy', x, y: y && y !== x ? y : x === OPENS.y ? OPENS.x : OPENS.y }
}
/** The address that asks for it. What the page opens on is not written; the rest of `from`, a query, is kept. */
export function countriesHref({ set, x, y }: CountriesAsked, from = ''): string {
  const query = new URLSearchParams(from), opens = countriesAsked({})
  for (const [name, value, first] of [['columns', set, opens.set], ['x', x, opens.x], ['y', y, opens.y]]) {
    if (value === first) query.delete(name)
    else query.set(name, value.toLowerCase())
  }
  // Commas are kept, so that the address can be read.
  return `/countries${query.size ? `?${query.toString().replaceAll('%2C', ',')}` : ''}`
}
