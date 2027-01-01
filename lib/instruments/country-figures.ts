import type { Answer } from './answer'
import { formatInstrumentDate, listed } from './format'
import { instrumentHref } from './href'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentSeries, InstrumentUnit, RankedRow, SeriesGap } from './view'

/**
 * The figures of a country that are read one way: as a line of its own, most of them beside the EU, and as a list of
 * countries. A figure is one entry of `COUNTRY_FIGURES`, with every word about it; `country-figures-reader.ts` reads
 * them and `components/instruments/blocks/country-figures.tsx` draws them.
 */

/** The backend does not know the figure yet: its block then keeps saying what it will show. Null is another thing: none of the sources has it for the country. */
export const NOT_YET = 'not-yet'
export type Known<T> = T | null | typeof NOT_YET
/** Others can publish it: what is known is that the sources used here have none. */
export const NO_FIGURES = 'No figures', NO_FIGURES_HERE = 'None of the sources used here has this for the country.'

type Rhythm = 'quarter' | 'half_year' | 'year'
type Kept = {
  /** One or two words, in the choice of measures. */
  label: string
  /** What is counted: "Per kWh, taxes included". */
  counts: string
  /** As the backend says it. */
  every: Rhythm
  basis: string | null
  unit: { kind: 'percent' | 'index'; decimals: number } | { kind: 'money'; decimals: number; per: string }
  /** A change, written with its sign. */
  signed?: true
  /** What the period of a list is the end of: "Ten years to ". */
  opens?: string
  /** What has to be known of a list of countries. */
  among?: string
}
/** What a figure has that is drawn over time too. */
type Drawn = Kept & {
  /** What the chart is, for one who does not see it. */
  title: string
  /** What the chart counts, where its two lines count different things. */
  meta?: string
  /** What has to be known of it, under the chart. */
  note: string
  /** The line that the backend draws with it. */
  beside: { key: string; label: string }
  /** The one level that the figure is against. */
  reference?: { value: number; label: string }
}

const EU = { key: 'eu_average', label: 'EU average' } as const
const PER_KWH = { kind: 'money', decimals: 3, per: 'kWh' } as const, OF_OUTPUT = { counts: 'Of the country’s output', every: 'year', basis: null, unit: { kind: 'percent', decimals: 1 } } as const
/** The source converts them itself, at the average rate of the half-year. */
const IN_EUROS = 'Prices in other currencies are converted to euros.'
const HOUSING = 'Housing, water and energy'
export const LINE_FIGURES = {
  public_investment: { ...OF_OUTPUT, label: 'Public investment', title: 'Public investment', beside: EU, note: 'What the state spent on roads, schools, hospitals and other lasting things.' },
  property_taxes: { ...OF_OUTPUT, label: 'Property taxes', title: 'Property taxes', beside: EU, note: 'Yearly taxes on land and buildings, as collected. Not the rate an owner pays.' },
  price_level: {
    label: 'All prices', counts: 'All that households use, EU average = 100', every: 'year', basis: 'eu_average', unit: { kind: 'index', decimals: 1 }, title: 'Prices against the EU average', meta: 'EU average = 100',
    beside: { key: 'price_level_housing', label: HOUSING }, reference: { value: 100, label: EU.label }, note: 'Compares what the same things cost in each country, with the health care and schools that the state pays for. It is not inflation.',
  },
  electricity_homes: { label: 'Electricity, homes', counts: 'Per kWh, taxes included', every: 'half_year', basis: 'taxes_included', unit: PER_KWH, title: 'Electricity prices for homes', beside: EU, among: IN_EUROS, note: `Homes that use 2,500 to 5,000 kWh a year. ${IN_EUROS}` },
  electricity_companies: { label: 'Electricity, companies', counts: 'Per kWh, without VAT and other taxes that companies get back', meta: 'Per kWh, without VAT', every: 'half_year', basis: 'without_vat', unit: PER_KWH, title: 'Electricity prices for companies', beside: EU, among: IN_EUROS, note: `Companies that use 500 to 2,000 MWh a year. Other taxes that companies get back are left out too. ${IN_EUROS}` },
  gas_homes: { label: 'Gas, homes', counts: 'Per kWh, taxes included', every: 'half_year', basis: 'taxes_included', unit: PER_KWH, title: 'Gas prices for homes', beside: EU, among: IN_EUROS, note: `Homes that use 20 to 200 GJ a year, about 5,600 to 55,600 kWh. ${IN_EUROS}` },
} as const satisfies Record<string, Drawn>
export type LineFigure = keyof typeof LINE_FIGURES
/** Every figure that countries are listed by. */
export const COUNTRY_FIGURES = {
  house_price_index_real_10y: { label: 'House prices', counts: 'Change in 10 years, after inflation', every: 'quarter', basis: 'after_inflation', unit: { kind: 'percent', decimals: 0 }, signed: true, opens: 'Ten years to ' },
  price_level_housing: { label: 'Housing', counts: `${HOUSING}, EU average = 100`, every: 'year', basis: 'eu_average', unit: { kind: 'index', decimals: 1 } },
  ...LINE_FIGURES,
} as const satisfies Record<string, Kept>
export type CountryFigure = keyof typeof COUNTRY_FIGURES
export const lineFigure = (figure: LineFigure): Drawn => LINE_FIGURES[figure]
export const countryFigure = (figure: CountryFigure): Kept => COUNTRY_FIGURES[figure]

/** The measures that countries are compared on, by tab, the first one shown first. */
export const PROPERTY_MEASURES = ['house_price_index_real_10y', 'public_investment', 'property_taxes'] as const satisfies readonly CountryFigure[]
export const COST_MEASURES = ['price_level', 'price_level_housing', 'electricity_homes', 'electricity_companies', 'gas_homes'] as const satisfies readonly CountryFigure[]

/* ---------- Over time ---------- */

/** A figure over time: the country first, then the line that the backend draws with it, where it has one. */
export type CountryLine = {
  series: readonly InstrumentSeries[]
  unit: InstrumentUnit
  gaps: readonly SeriesGap[]
  /** What its scale has to hold, for two that stand beside each other. */
  domain?: readonly [low: number, high: number]
  sources: IndicatorSources
}

/** What is said under the chart. A second line that is of the country too and begins later says when. */
export function lineNote(figure: LineFigure, { series: [own, beside] }: Pick<CountryLine, 'series'>): string {
  const { note } = lineFigure(figure), first = beside?.points[0].date
  return beside && beside.key !== EU.key && first! > own.points[0].date ? `${note} ${beside.label} begin in ${formatInstrumentDate(first!)}.` : note
}

/** Two figures in one money on one scale, so that the higher line is the higher price. */
export function onOneScale(lines: readonly [Answer<Known<CountryLine>>, Answer<Known<CountryLine>>]): typeof lines {
  const [one, other] = lines.map((line) => (line.state === 'ready' && line.data !== null && line.data !== NOT_YET ? line.data : null))
  if (!one || !other || JSON.stringify(one.unit) !== JSON.stringify(other.unit)) return lines
  const values = [...one.series, ...other.series].flatMap(({ points }) => points.map(({ value }) => value)), domain = [Math.min(...values), Math.max(...values)] as const
  return [{ state: 'ready', data: { ...one, domain } }, { state: 'ready', data: { ...other, domain } }]
}

/** Whether a tab has one of its figures: true with the first that is not known to be missing, false when none of the sources has any for the country. */
export const hasAny = (lines: readonly Promise<Answer<unknown>>[]): Promise<boolean> => new Promise((say) => {
  void Promise.all(lines.map((line) => line.then((came) => { const has = came.state !== 'ready' || came.data !== null; if (has) say(true) }))).then(() => say(false))
})

/* ---------- Country by country ---------- */

export type ByCountry = {
  /** The newest period that nearly all of the countries have. */
  period: InstrumentDate
  unit: InstrumentUnit
  /** By their value, the largest first. */
  rows: readonly { id: string; name: string; value: number }[]
  /** Those without a figure of that period, by name. */
  without: readonly string[]
  sources: IndicatorSources
}
/** The measures that the backend answers, each with its own answer. */
export type Compared = readonly { figure: CountryFigure; answer: Answer<ByCountry> }[]

/** What a list offers. A measure that the backend does not know yet, or that no country has, is not one; where none has come, it is said once for all. */
export function comparedOf(asked: readonly { figure: CountryFigure; answer: Answer<Known<ByCountry>> }[]): Answer<Known<Compared>> {
  const offered = asked.flatMap(({ figure, answer }): Compared[number][] => (answer.state !== 'ready' ? [{ figure, answer }] : answer.data === null || answer.data === NOT_YET ? [] : [{ figure, answer: { state: 'ready', data: answer.data } }]))
  if (!offered.length) return { state: 'ready', data: asked.some(({ answer }) => answer.state === 'ready' && answer.data === NOT_YET) ? NOT_YET : null }
  const [{ answer: first }] = offered
  return first.state !== 'ready' && offered.every(({ answer }) => answer.state !== 'ready') ? first : { state: 'ready', data: offered }
}

const PERIOD: Readonly<Record<Rhythm, string>> = { quarter: 'quarter', half_year: 'half-year', year: 'year' }
/** Every country but the one of the page, which is the line across their bars. Each opens on the same tab. `name` null: the page has said already that its country has none. */
export function besideCountry(figure: CountryFigure, { rows, period, without }: Pick<ByCountry, 'rows' | 'period' | 'without'>, id: string, name: string | null, tab?: string): { own: { name: string; value: number } | null; rows: RankedRow[]; note: string } {
  const { every, opens = '', among } = countryFigure(figure), own = rows.find((row) => row.id === id) ?? null, others = without.filter((one) => one !== name)
  return {
    own, rows: rows.filter((row) => row !== own).map((row) => ({ key: row.id, name: row.name, value: row.value, href: instrumentHref('country', row.id.split(':')[1], tab) })),
    note: `${opens}${formatInstrumentDate(period)}, of the ${rows.length} countries with that ${PERIOD[every]}.${own || !name ? '' : ` ${name} is not among them.`}${others.length ? ` Without it: ${listed(others)}.` : ''}${among ? ` ${among}` : ''}`,
  }
}
