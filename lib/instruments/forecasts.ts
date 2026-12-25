import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { IndicatorSources } from './indicator'
import type { InstrumentDate, InstrumentUnit } from './view'

/**
 * What was expected of a figure, edition by edition, and what followed (`/forecasts`): the shape its blocks draw, and every
 * word about it. The words are for the codes of the answer. Who forecasts what for which page is the backend's to say, so
 * a new survey needs nothing here; a measure or a way of counting without words shows the title the figure came with.
 */

export type Spread = { low: number; high: number }
/** What one edition said of one target. */
export type Said = {
  /** The month its source names it by. */
  edition: InstrumentDate
  /** Its source changed figures of it afterwards. */
  corrected: boolean
  /** The median, the average or the one figure there is. */
  middle: number | null
  /** Without the ends of the range. */
  inner: Spread | null
  /** From the lowest to the highest. */
  outer: Spread | null
}
export type Followed = { value: number; says: FollowedSays; early: boolean }
export type Target = { period: InstrumentDate; /** Oldest first. */ said: readonly Said[]; followed: Followed | null; missing: TargetGap | null }

export type Every = 'year' | 'quarter' | 'month' | 'day'
export type FollowedSays = 'level_at_end' | 'average' | 'change_of_averages'
export type TargetGap = 'not_ended' | 'not_held' | 'not_counted' | 'not_complete' | 'not_known_then'

export type Forecast = {
  key: string
  /** The page is about what it is a forecast of. */
  main: boolean
  /** Taken as given by those who forecast, and no forecast of theirs. */
  assumed: boolean
  /** The path of interest rates behind it is what markets expected. */
  markets: boolean
  /** "PCE inflation". */
  name: string
  /** "fourth quarter to fourth quarter". */
  counted: string | null
  /** The institution they are of, by its short name: "Federal Reserve". */
  whose: string | null
  /** "Participants of the committee", "Survey of professional forecasters". */
  who: string | null
  /** The line its source asks for. */
  credit: string
  /** What its source calls the figure, whole. */
  title: string
  /** What the middle is: "Median". */
  middle: string
  every: Every
  unit: InstrumentUnit
  /** Oldest first. */
  editions: readonly InstrumentDate[]
  /** Oldest first, each with an edition at least. */
  targets: readonly Target[]
  /** Of no date: where the figure settles in the end. */
  longer: readonly Said[]
}

export type InstrumentForecasts = {
  forecasts: readonly Forecast[]
  /** Why there is none: the instrument has none, they are still to be collected, or none was known on that day. */
  missing: 'none' | 'building' | 'then' | null
  /** The past day it is read on. */
  on: string | null
  sources: IndicatorSources
}

/* ---------- Words for the codes ---------- */

const MEASURE: Readonly<Record<string, string>> = {
  policy_rate_forecast: 'Policy rate',
  short_term_rate_assumption: 'Assumed interest rate',
  pce_inflation_forecast: 'PCE inflation',
  core_pce_inflation_forecast: 'PCE inflation without food and energy',
  hicp_inflation_forecast: 'HICP inflation',
  core_hicp_inflation_forecast: 'HICP inflation without energy and food',
  unemployment_rate_forecast: 'Unemployment rate',
}
const COUNTED: Readonly<Record<string, string>> = {
  'q4-on-q4': 'fourth quarter to fourth quarter', 'q4-average': 'average of the fourth quarter', 'year-average': 'average of the year', 'year-end': 'end of the year',
}
const BY: Readonly<Record<string, string>> = { participants: 'Participants of the committee', staff: 'Staff projections', survey: 'Survey' }
/** Which survey it is. One without words is told by the title of its figure. */
const SURVEY: Readonly<Record<string, string>> = { 'market-expectations': 'Survey of market expectations', 'professional-forecasters': 'Survey of professional forecasters' }
const own = (words: Readonly<Record<string, string>>, code: string | null) => (code !== null && Object.hasOwn(words, code) ? words[code] : null)

/** Whose forecasts they are, in one line: "Federal Reserve: participants of the committee". */
export const whoseAre = ({ whose, who }: Pick<Forecast, 'whose' | 'who'>) => (whose && who ? `${whose}: ${who[0].toLowerCase()}${who.slice(1)}` : whose ?? who)
export const whoIn = (by: string | null, survey: string | null) => own(SURVEY, survey) ?? own(BY, by)
/** The name of a forecast and how it is counted. Where either or its survey has no words, the figure's own title, which says all. */
export function namedBy(measure: string, counted: string | null, survey: string | null, title: string): Pick<Forecast, 'name' | 'counted'> {
  const name = own(MEASURE, measure), way = own(COUNTED, counted)
  return name && (way || counted === null) && (survey === null || own(SURVEY, survey)) ? { name, counted: way } : { name: title, counted: null }
}

/** "PCE inflation, fourth quarter to fourth quarter". */
export const measureOf = ({ name, counted }: Forecast) => [name, counted].filter(Boolean).join(', ')
export const middleIs = (key: 'median' | 'average' | 'figure', assumed: boolean) => (key === 'median' ? 'Median' : key === 'average' ? 'Average' : assumed ? 'Assumed' : 'Expected')
export const INNER = 'Central range', OUTER = 'Lowest to highest', FOLLOWED = 'What followed', LONGER = 'Longer run'
export const NO_MIDDLE = 'Not published'
/** What one target is, before the list of them. */
export const TARGET: Readonly<Record<Every, string>> = { year: 'Year', quarter: 'Quarter', month: 'Month', day: 'Date' }

const periodIn = { year: 4, quarter: 0, month: 7, day: 10 } as const
/** A target as the site writes its dates: "2028", "Q2 2028", "Jun 2028", "Jun 17, 2028". */
export const targetDate = (day: string, every: Every): InstrumentDate => (every === 'quarter' ? `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) + 2) / 3)}` : day.slice(0, periodIn[every]))

export const valueIn = (value: number, unit: InstrumentUnit) => formatInstrumentValue(value, unit)
const OUR = { average: 'our average of the months', change_of_averages: 'our average of the months, against the year before' } as const
/** What followed, or why nothing stands there, in one line. */
export function followedWords({ period, followed, missing }: Target, { unit }: Forecast, on: string | null): string {
  const target = formatInstrumentDate(period)
  if (followed) return `${FOLLOWED}: ${valueIn(followed.value, unit)}, ${followed.says === 'level_at_end' ? `the rate at the end of ${target}` : OUR[followed.says]}${followed.early ? ', with an early estimate' : ''}.`
  if (missing === 'not_ended') return on ? `${target} had not ended on ${formatInstrumentDate(on)}.` : `${target} has not ended.`
  if (missing === 'not_complete') return `The published figures do not cover all of ${target}.`
  if (missing === 'not_known_then') return `What followed was not known on ${formatInstrumentDate(on ?? '')}.`
  return missing === 'not_counted' ? 'The published figures cannot be counted in this way.' : 'We hold no figure of this measure to set beside it.'
}

/** The line of a figure that nobody forecast. */
export const assumedWords = ({ assumed, markets, title }: Forecast) => (assumed ? `${markets ? 'Taken as given, from what markets expected. ' : ''}${title}.` : null)
/** Said of an edition whose source changed it. */
export const CORRECTED = 'Corrected by its source since'

/* ---------- What the blocks ask ---------- */

/** Whether the backend has anything to draw: without it the place still waits. */
export const areHeld = (came: InstrumentForecasts | null): came is InstrumentForecasts => came !== null && (came.forecasts.length > 0 || came.missing === 'then')

/** The ones the page is about. */
export const mainOf = ({ forecasts }: InstrumentForecasts) => forecasts.filter(({ main }) => main)
/** The same for the rate path of a bank, which is of its rate alone. */
export const havePath = (came: InstrumentForecasts | null): came is InstrumentForecasts => areHeld(came) && (came.missing === 'then' || mainOf(came).length > 0)

/** What the newest edition says of each target it has. */
export function newestOf({ editions, targets, longer }: Forecast): { edition: InstrumentDate; targets: readonly { target: Target; said: Said }[]; longer: Said | null } {
  const edition = editions[editions.length - 1], of = (said: readonly Said[]) => said.find((one) => one.edition === edition) ?? null
  return { edition, targets: targets.flatMap((target) => { const said = of(target.said); return said ? [{ target, said }] : [] }), longer: of(longer) }
}

/** The target just before those of the newest edition, when a figure followed it. An older one would look as if it were just before. */
export function followedBefore(forecast: Forecast): Target | null {
  const [first] = newestOf(forecast).targets, before = first && forecast.targets[forecast.targets.indexOf(first.target) - 1]
  return before?.followed ? before : null
}

/** The target a history opens on: the last with what followed, else the first still to end, else the last. */
export const openOn = ({ targets }: Forecast): Target => [...targets].reverse().find(({ followed }) => followed) ?? targets.find(({ missing }) => missing === 'not_ended') ?? targets[targets.length - 1]

/** What each past edition said of the targets it had, the newest edition apart. */
export const pathsOf = ({ editions, targets }: Forecast): readonly { edition: InstrumentDate; points: readonly { date: InstrumentDate; value: number }[] }[] => editions.flatMap((edition) => {
  const points = targets.flatMap(({ period, said }) => { const middle = said.find((one) => one.edition === edition)?.middle; return middle === undefined || middle === null ? [] : [{ date: period, value: middle }] })
  return points.length ? [{ edition, points }] : []
})

/** The past edition its paths open on: the last whose targets have all ended, else the one before the newest. */
export function openPath(forecast: Forecast): InstrumentDate | undefined {
  const paths = pathsOf(forecast).slice(0, -1), going = forecast.targets.find(({ missing }) => missing === 'not_ended')?.period
  return ([...paths].reverse().find(({ points }) => !going || points[points.length - 1].date < going) ?? paths[paths.length - 1])?.edition
}

/** Those of one source and one kind of forecaster, in the order they came: the ones a page is about first. */
export function groupsOf(forecasts: readonly Forecast[]): readonly { key: string; title: string | null; credit: string; forecasts: readonly Forecast[] }[] {
  const groups = new Map<string, Forecast[]>()
  for (const forecast of forecasts) groups.set(`${forecast.who} ${forecast.credit}`, [...(groups.get(`${forecast.who} ${forecast.credit}`) ?? []), forecast])
  return [...groups.values()].map((all) => ({ key: all[0].key, title: whoseAre(all[0]), credit: all[0].credit, forecasts: all }))
}

/** A choice of one of several, each by what tells it apart. */
export function choicesOf(forecasts: readonly Forecast[]): readonly { key: string; label: string }[] {
  const apart = (label: (forecast: Forecast) => string) => new Set(forecasts.map(label)).size === forecasts.length
  const label = [({ name }: Forecast) => name, measureOf, ({ name, who }: Forecast) => who ?? name].find(apart) ?? (({ name, credit }: Forecast) => `${name}, ${credit}`)
  return forecasts.map((forecast) => ({ key: forecast.key, label: label(forecast) }))
}
