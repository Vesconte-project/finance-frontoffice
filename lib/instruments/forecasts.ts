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
  /** The middle part of the range (`Forecast.inner` says which). */
  inner: Spread | null
  /** From the lowest to the highest. */
  outer: Spread | null
}
export type Followed = { value: number; says: FollowedSays; early: boolean }
export type Target = { period: InstrumentDate; /** Oldest first. */ said: readonly Said[]; followed: Followed | null; missing: TargetGap | null }

export type Every = 'year' | 'quarter' | 'month' | 'day'
export type FollowedSays = 'level_at_end' | 'level_after_meeting' | 'average' | 'change_of_averages'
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
  /** "Committee", "Survey". */
  brief: string | null
  /** The line its source asks for. */
  credit: string
  /** What its source calls the figure, whole. */
  title: string
  /** What the middle is: "Median". */
  middle: string
  /** What the part of the range around it is: "Central range". */
  inner: string
  /** What those of a survey were asked for: "Each one named the outcome they hold most likely." */
  asked: string | null
  every: Every
  /** Whole, for a table. */
  unit: InstrumentUnit
  /** As it is drawn and read: a mean of answers has decimals that nobody gave. */
  drawnUnit: InstrumentUnit
  /** Oldest first. */
  editions: readonly InstrumentDate[]
  /** Older targets were left out, and older editions. */
  cut: { targets: boolean; editions: boolean }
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
  policy_rate_assumption: 'Assumed policy rate',
  oil_price_assumption: 'Assumed oil price',
  exchange_rate_assumption: 'Assumed exchange rate',
  real_gdp_growth_forecast: 'Growth of real GDP',
  pce_inflation_forecast: 'PCE inflation',
  core_pce_inflation_forecast: 'PCE inflation without food and energy',
  hicp_inflation_forecast: 'HICP inflation',
  core_hicp_inflation_forecast: 'HICP inflation without energy and food',
  unemployment_rate_forecast: 'Unemployment rate',
}
const COUNTED: Readonly<Record<string, string>> = {
  'q4-on-q4': 'fourth quarter to fourth quarter', 'q4-average': 'average of the fourth quarter', 'year-average': 'average of the year', 'year-end': 'end of the year', 'quarter-end': 'end of the quarter',
}
const BY: Readonly<Record<string, string>> = { participants: 'Participants of the committee', staff: 'Staff projections', survey: 'Survey' }
/** The same in a choice, whose block says the rest. */
const BRIEF: Readonly<Record<string, string>> = { participants: 'Committee', staff: 'Staff', survey: 'Survey' }
/** Which survey it is. One without words is told by the title of its figure. */
const SURVEY: Readonly<Record<string, string>> = { 'market-expectations': 'Survey of market expectations', 'professional-forecasters': 'Survey of professional forecasters' }
/** How far ahead a forecast looks, where that is no matter of its dates. */
const HORIZON: Readonly<Record<string, string>> = { 'longer-run': 'in the longer run', 'longer-term': 'in the longer term' }
const SAYS: Readonly<Record<string, string>> = { 'most-likely': 'Each one named the outcome they hold most likely.' }
const own = (words: Readonly<Record<string, string>>, code: string | null) => (code !== null && Object.hasOwn(words, code) ? words[code] : null)

/** Whose forecasts they are, in one line: "Federal Reserve: participants of the committee". */
export const whoseAre = ({ whose, who }: Pick<Forecast, 'whose' | 'who'>) => (whose && who ? `${whose}: ${who[0].toLowerCase()}${who.slice(1)}` : whose ?? who)
export const whoIn = (by: string | null, survey: string | null): Pick<Forecast, 'who' | 'brief'> => ({ who: own(SURVEY, survey) ?? own(BY, by), brief: own(BRIEF, by) })
type Codes = { measure: string; counted: string | null; by: string | null; survey: string | null; says: string | null; horizon: string | null }
/** The codes that have no words here. */
export const wordless = ({ measure, counted, by, survey, says, horizon }: Codes): string[] =>
  ([['measure', measure, MEASURE], ['counted', counted, COUNTED], ['by', by, BY], ['survey', survey, SURVEY], ['says', says, SAYS], ['horizon', horizon, HORIZON]] as const).flatMap(([field, code, words]) => (code === null || own(words, code) ? [] : [`${field} ${code}`]))
/** The name of a forecast and how it is counted. Where a code that it needs has no words, the figure's own title, which says all. One for a day and counted in no way is of a meeting. */
export function namedBy(codes: Codes, every: Every, title: string): Pick<Forecast, 'name' | 'counted' | 'asked'> {
  if (wordless({ ...codes, by: null }).length) return { name: title, counted: null, asked: null }
  const { measure, counted, says, horizon } = codes
  return { name: [MEASURE[measure], own(HORIZON, horizon)].filter(Boolean).join(' '), counted: own(COUNTED, counted) ?? (every === 'day' ? 'after each meeting' : null), asked: own(SAYS, says) }
}

/** "PCE inflation, fourth quarter to fourth quarter". */
export const measureOf = ({ name, counted }: Forecast) => [name, counted].filter(Boolean).join(', ')
export type Middle = 'median' | 'mean' | 'average' | 'figure'
export const middleIs = (key: Middle, assumed: boolean) => (key === 'median' ? 'Median' : key === 'mean' || key === 'average' ? 'Average' : assumed ? 'Assumed' : 'Expected')
export const CENTRAL = 'Central range', HALF = 'Middle half of the answers', OUTER = 'Lowest to highest', FOLLOWED = 'What followed', LONGER = 'Longer run'
export const NO_MIDDLE = 'Not published'
/** What one target is, before the list of them. */
export const TARGET: Readonly<Record<Every, string>> = { year: 'Year', quarter: 'Quarter', month: 'Month', day: 'Meeting' }
/** The rhythm of a forecast, where its name is that of another. */
const RHYTHM: Readonly<Record<Every, string>> = { year: 'by year', quarter: 'by quarter', month: 'by month', day: 'by meeting' }
const MANY: Readonly<Record<Every, string>> = { year: 'years', quarter: 'quarters', month: 'months', day: 'meetings' }
/** Said under a list that does not go back to the first. */
export const olderTargets = ({ cut, every }: Forecast) => (cut.targets ? `Older ${MANY[every]} are left out.` : null)
/** Said under the newest edition when what it said of dates that have passed since is not drawn. */
const PASSED: Readonly<Record<Every, string>> = { year: 'Years that ended since are left out.', quarter: 'Quarters that ended since are left out.', month: 'Months that ended since are left out.', day: 'Meetings held since are left out.' }
/** The same where nothing is still to come, and all of it is drawn. */
const ALL_PASSED: Readonly<Record<Every, string>> = { year: 'Every year of this edition has ended.', quarter: 'Every quarter of this edition has ended.', month: 'Every month of this edition has ended.', day: 'Every meeting of this edition has been held.' }
export function passedWords(forecast: Forecast): string | null {
  const { targets } = newestOf(forecast)
  if (!targets.some(isAhead)) return ALL_PASSED[forecast.every]
  return stillAhead(forecast).length < targets.length ? PASSED[forecast.every] : null
}
export const olderEditions = ({ cut }: Forecast) => (cut.editions ? 'Older editions are left out.' : null)

const periodIn = { year: 4, quarter: 0, month: 7, day: 10 } as const
/** A target as the site writes its dates: "2028", "Q2 2028", "Jun 2028", "Jun 17, 2028". */
export const targetDate = (day: string, every: Every): InstrumentDate => (every === 'quarter' ? `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) + 2) / 3)}` : day.slice(0, periodIn[every]))

export const valueIn = (value: number, unit: InstrumentUnit) => formatInstrumentValue(value, unit)
const OUR = { average: 'our average of the months', change_of_averages: 'our average of the months, against the year before' } as const
/** What followed, or why nothing stands there, in one line. */
export function followedWords({ period, followed, missing }: Target, { unit, every }: Forecast, on: string | null): string {
  const target = formatInstrumentDate(period)
  if (followed) {
    const what = followed.says === 'level_at_end' ? `the rate at the end of ${target}` : followed.says === 'level_after_meeting' ? `the rate after the meeting of ${target}` : OUR[followed.says]
    return `${FOLLOWED}: ${valueIn(followed.value, unit)}, ${what}${followed.early ? ', with an early estimate' : ''}.`
  }
  if (missing === 'not_ended') {
    const [had, has] = every === 'day' ? ['had not come', 'is still to come'] : ['had not ended', 'has not ended']
    return on ? `${target} ${had} on ${formatInstrumentDate(on)}.` : `${target} ${has}.`
  }
  if (every === 'day' && (missing === 'not_complete' || missing === 'not_counted')) return `The rate after the meeting of ${target} is not known.`
  if (missing === 'not_complete') return `The published figures do not cover all of ${target}.`
  if (missing === 'not_known_then') return `What followed was not known on ${formatInstrumentDate(on ?? '')}.`
  return missing === 'not_counted' ? 'The published figures cannot be counted in this way.' : 'We hold no figure of this measure to set beside it.'
}

/** What is expected is not what is assumed: the one word of every title and of every drawing's name. */
export const saidTo = ({ assumed }: Pick<Forecast, 'assumed'>) => (assumed ? 'Assumed' : 'Expected')
/** The line of a figure that nobody forecast. */
export const assumedWords = ({ assumed, markets, title }: Forecast) => (assumed ? `${markets ? 'Taken as given, from what markets expected. ' : ''}${title}.` : null)
/** Which figure it is, in every other block of the same: the name alone does not tell it from the one the page is about. */
export const assumedTitle = ({ assumed, title }: Forecast) => (assumed ? `${title}.` : null)
/** Said of an edition whose source changed it. */
export const CORRECTED = 'Corrected by its source since'

/* ---------- What the blocks ask ---------- */

/** Whether the backend has anything to draw: without it the place still waits. */
export const areHeld = (came: InstrumentForecasts | null): came is InstrumentForecasts => came !== null && (came.forecasts.length > 0 || came.missing === 'then')

const LENGTH: Readonly<Record<Every, number>> = { day: 0, month: 1, quarter: 2, year: 3 }
/**
 * The one order of forecasts: the publisher's own before a survey, however new the survey is, so that a page opens on the same one all year.
 * Of each, what the page is about before what stands beside it, then the newest edition, then of one measure the shortest targets. A longer horizon is last of all.
 */
export function inOrder<T extends { main: boolean; far: boolean; survey: boolean; edition: string; measure: string; every: Every }>(all: readonly T[]): T[] {
  const measures = [...new Set(all.map(({ measure }) => measure))], rank = ({ main, far, survey, edition, measure, every }: T) => [far ? 1 : 0, survey ? 1 : 0, main ? 0 : 1, -Number(edition.replace('-', '')), measures.indexOf(measure), LENGTH[every]]
  return [...all].sort((one, other) => { const [a, b] = [rank(one), rank(other)], at = a.findIndex((value, index) => value !== b[index]); return at < 0 ? 0 : a[at] - b[at] })
}

/** The ones the page is about. */
export const mainOf = ({ forecasts }: InstrumentForecasts) => forecasts.filter(({ main }) => main)
/** The same for the rate path of a bank, which is of its rate alone. */
export const havePath = (came: InstrumentForecasts | null): came is InstrumentForecasts => areHeld(came) && (came.missing === 'then' || mainOf(came).length > 0)

/** What the newest edition says of each target it has. */
export function newestOf({ editions, targets, longer }: Forecast): { edition: InstrumentDate; targets: readonly { target: Target; said: Said }[]; longer: Said | null } {
  const edition = editions[editions.length - 1], of = (said: readonly Said[]) => said.find((one) => one.edition === edition) ?? null
  return { edition, targets: targets.flatMap((target) => { const said = of(target.said); return said ? [{ target, said }] : [] }), longer: of(longer) }
}

const isAhead = ({ target }: { target: Target }) => target.missing === 'not_ended'
/** One that has ended, whose figure is not there yet: the figures do not reach its last day, or did not on the past day asked for. */
const isAwaited = ({ target }: { target: Target }) => target.missing === 'not_complete' || target.missing === 'not_known_then'
/** What the newest edition says from the first target without its figure on, so that none leaves before the figure that takes its place; all of it when every one has ended. */
export function stillAhead(forecast: Forecast) {
  const { targets } = newestOf(forecast), settled = targets.map((one) => isAhead(one) || isAwaited(one)).lastIndexOf(false)
  return targets.some(isAhead) ? targets.slice(settled + 1) : targets
}

const orderOf = (period: string, every: Every) => (every === 'year' ? Number(period) : Number(period.slice(0, 4)) * (every === 'quarter' ? 4 : 12) + Number(period.slice(every === 'quarter' ? 6 : 5)))
/** The target right before one, when a figure followed it. An older one would look as if it were right before. */
export function followedBefore({ targets, every }: Pick<Forecast, 'targets' | 'every'>, period: InstrumentDate): Target | null {
  const before = targets[targets.findIndex((one) => one.period === period) - 1]
  return before?.followed && (every === 'day' || orderOf(period, every) - orderOf(before.period, every) === 1) ? before : null
}

/** The target a history opens on: the last with what followed, else the first still to end, else the last. */
export const openOn = ({ targets }: Forecast): Target => [...targets].reverse().find(({ followed }) => followed) ?? targets.find(({ missing }) => missing === 'not_ended') ?? targets[targets.length - 1]

/** What each past edition said of the targets it had, the newest edition apart. */
export const pathsOf = ({ editions, targets }: Forecast): readonly { edition: InstrumentDate; points: readonly { date: InstrumentDate; value: number }[] }[] => editions.flatMap((edition) => {
  const points = targets.flatMap(({ period, said }) => { const middle = said.find((one) => one.edition === edition)?.middle; return middle === undefined || middle === null ? [] : [{ date: period, value: middle }] })
  return points.length ? [{ edition, points }] : []
})

/** The meetings that were held, or whose day passed, with no rate known after them: until the next one that has it, nobody knows the rate. */
export const unknownIn = ({ every, targets }: Forecast): readonly InstrumentDate[] => (every === 'day' ? targets.flatMap(({ period, followed, missing }) => (followed || missing === 'not_ended' ? [] : [period])) : [])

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
  const briefOf = ({ name, brief }: Forecast) => brief ?? name, whoOf = ({ name, who }: Forecast) => who ?? name, rhythm = (of: (forecast: Forecast) => string) => (forecast: Forecast) => `${of(forecast)}, ${RHYTHM[forecast.every]}`
  const all = (forecast: Forecast) => [measureOf(forecast), forecast.who, RHYTHM[forecast.every]].filter(Boolean).join(', ')
  const label = [({ name }: Forecast) => name, measureOf, briefOf, rhythm(briefOf), whoOf, rhythm(whoOf), all, ({ name, credit }: Forecast) => `${name}, ${credit}`].find(apart) ?? ((forecast: Forecast) => `${all(forecast)}, ${forecast.credit}`)
  return forecasts.map((forecast) => ({ key: forecast.key, label: label(forecast) }))
}
