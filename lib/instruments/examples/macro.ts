import type { HeatColumn, HeatRow, LaneEvent } from '../charts-time'
import type {
  AfterRelease, AssetReaction, Choices, ClimateEpisode, ClimateRow, CostSince, CountryReading, IndicatorKnown, IndicatorMarkets, IndicatorMentions, IndicatorOverview, IndicatorReleases, IndicatorShares,
  Mention, MovedAsset, NextRelease, ReleaseCalendar, ReleaseReaction, ReleaseRecord,
} from '../economy'
import { formatInstrumentDate, formatInstrumentValue } from '../format'
import { asKnownOn, released } from '../known'
import type { StudyMeasure, StudyView } from '../study'
import type { Connection, InstrumentIdentity, InstrumentSeries, InstrumentUnit, RankedRow, SeriesPoint } from '../view'
import { decisionDays } from './banks'
import { pageHref, stockHref } from './open'
import { FUND_NAMES } from './companies'
import { REAL, US } from './bonds'
import { countryFigures, inflationPath } from './countries'
import { changeOver, rangesFor, standing, STATISTIC_CHANGE, trendOver } from './derive'
import { bell, CORE_12M, EXPECTED_INFLATION, INFLATION_12M, jobsDay, LAST_MONTH, monthlySeries, pricesOutOn, PRICE_INDEX, quantile, releaseDay, seeded, TODAY, UNEMPLOYMENT } from './economy'
import { OIL_PRICE } from './prices'
import { LAST_DAY } from './seed'
import { average, byDate, monthsAfter, round } from './sums'
import { knownOnChoice } from '../view-choices'
import type { TabChoices } from '../../view-params'

/** Example data for US inflation. Every number is invented; what follows from another number is worked out from it. */

const PERCENT: InstrumentUnit = { kind: 'percent' }
const RANGES = ['1Y', '5Y', '10Y', 'All'] as const
const percent = (value: number) => formatInstrumentValue(value, PERCENT)
const last = <T,>(items: readonly T[]) => items[items.length - 1]

/* ---------- What was published, and when it changed ---------- */

type Version = { on: string; value: number }
const PERIODS = Array.from({ length: 120 }, (_, index) => monthsAfter(LAST_MONTH, index - 119))
const final = byDate(INFLATION_12M)

/** The first figure, a correction in the months after it, and one each February, ending at today's value. */
const versions = new Map<string, readonly Version[]>(PERIODS.map((period, index) => {
  const random = seeded(4000 + index)
  const step = (odds: number) => { const roll = random(); return roll < odds ? 0.1 : roll > 1 - odds ? -0.1 : 0 }
  const february = `${Number(period.slice(0, 4)) + (Number(period.slice(5)) >= 1 ? 1 : 0)}-01`
  const changes = [
    { on: releaseDay(monthsAfter(period, 1)), by: step(0.2) },
    { on: releaseDay(monthsAfter(period, 3)), by: step(0.08) },
    { on: releaseDay(february), by: step(0.24) + step(0.08) },
  ].filter((change) => change.on <= TODAY && change.on > releaseDay(period)).sort((a, b) => a.on.localeCompare(b.on))
  let value = round(final.get(period)! - changes.reduce((sum, change) => sum + change.by, 0), 1)
  const list: Version[] = [{ on: releaseDay(period), value }]
  for (const change of changes) if (change.by !== 0) {
    value = round(value + change.by, 1)
    list.push({ on: change.on, value })
  }
  return [period, list]
}))
const valueOn = (period: string, date: string): number => {
  const known = versions.get(period)?.filter((version) => version.on <= date)
  return known?.length ? last(known).value : final.get(period)!
}
/** US inflation as a page of that day prints it. */
export const inflationAsOf = (day: string): SeriesPoint => last(knownBy(day))
const firstOf = (period: string) => versions.get(period)![0].value

const PRINTED = released(INFLATION_12M, releaseDay), CORE_PRINTED = released(CORE_12M, releaseDay)
const PRICE_LEVEL = released(PRICE_INDEX, releaseDay)
/** Months out by a date, as they stood that day. */
const knownBy = (date: string): SeriesPoint[] => asKnownOn(PRINTED, date, (period) => versions.get(period))

/** The index behind those months: a rate not yet revised moves its own month, and the months counted from it. */
function indexOn(date: string): SeriesPoint[] {
  const known = byDate(knownBy(date)), ratio = new Map<string, number>()
  return asKnownOn(PRICE_LEVEL, date).map((point) => {
    const then = known.get(point.date), now = final.get(point.date)
    const times = then === undefined || now === undefined ? 1 : (ratio.get(monthsAfter(point.date, -12)) ?? 1) * ((1 + then / 100) / (1 + now / 100))
    ratio.set(point.date, times)
    return times === 1 ? point : { ...point, value: round(point.value * times, 3) }
  })
}

const SURPRISES = PERIODS.map((period, index) => {
  const random = seeded(5200 + index)
  // The mean of the forecasts has more decimals than the figure that is published.
  const exact = period === LAST_MONTH ? 0.12 : bell(random) * 0.15
  return { period, exact, rounded: round(exact, 1) }
})
const USUAL_SURPRISE = average(SURPRISES.map((item) => Math.abs(item.exact)))

export const RELEASES: readonly ReleaseRecord[] = SURPRISES.map(({ period, rounded }) => ({
  period, releasedOn: releaseDay(period), expected: round(firstOf(period) - rounded, 1), first: firstOf(period), now: final.get(period)!, surprise: rounded,
})).reverse()

/** Past days the whole page can be read on, newest first. */
export const KNOWN_DATES = ['2025-06', '2023-12', '2022-06', '2021-03'].map(releaseDay)

/* ---------- Overview ---------- */

/** Paid by the hour, as a level. */
const PAY = released(monthlySeries('1959-01', {
  seed: 41, noise: 0.5, absolute: true, decimals: 3,
  through: [['1959-01', 3.4], ['1970-01', 6.2], ['1975-01', 7.8], ['1981-01', 9], ['1986-01', 2.8], ['1992-01', 2.6], ['1999-01', 4], ['2005-01', 2.8], ['2012-01', 2], ['2019-06', 3.3], ['2022-03', 5.9], [LAST_MONTH, 3.7]],
}).reduce<SeriesPoint[]>((points, pace) => [...points, { date: pace.date, value: (points.at(-1)?.value ?? 2.2) * (1 + pace.value / 1200) }], []), (month) => jobsDay(monthsAfter(month, 1)))

/** Every country with the day each month of it came out. */
const COUNTRIES: CountryReading[] = ([
    ['us', 'United States', 'Americas', 0, 0, 0], ['ca', 'Canada', 'Americas', 1.6, 8, 2.2], ['mx', 'Mexico', 'Americas', 4.4, 8.6, 3.9], ['br', 'Brazil', 'Americas', 4, 11.6, 4.7], ['cl', 'Chile', 'Americas', 2.4, 13.6, 3.6], ['co', 'Colombia', 'Americas', 3.8, 13.1, 5.2],
    ['pt', 'Portugal', 'Europe', 0.9, 10.1, 2.3], ['es', 'Spain', 'Europe', 1.4, 10.4, 2.9], ['fr', 'France', 'Europe', 1.1, 6.6, 1.1], ['de', 'Germany', 'Europe', 1.5, 9.4, 2.2], ['it', 'Italy', 'Europe', 0.8, 12, 1.4], ['nl', 'Netherlands', 'Europe', 1.5, 13.8, 3],
    ['be', 'Belgium', 'Europe', 1.7, 11.9, 2.1], ['gr', 'Greece', 'Europe', 0.6, 11.7, 2.6], ['ie', 'Ireland', 'Europe', 0.7, 9.1, 2], ['uk', 'United Kingdom', 'Europe', 2.1, 10.9, 3.4], ['ch', 'Switzerland', 'Europe', 0.4, 3.4, 0.3], ['se', 'Sweden', 'Europe', 1.8, 12.1, 0.9],
    ['no', 'Norway', 'Europe', 2.4, 7.3, 2.8], ['pl', 'Poland', 'Europe', 2, 17.6, 3.2], ['hu', 'Hungary', 'Europe', 2.7, 23.8, 4.2], ['jp', 'Japan', 'Asia and Pacific', 0.5, 4.2, 2.7], ['kr', 'South Korea', 'Asia and Pacific', 1.3, 6.2, 2], ['cn', 'China', 'Asia and Pacific', 2, 2.7, 0.4],
    ['in', 'India', 'Asia and Pacific', 4.3, 7.6, 3.7], ['id', 'Indonesia', 'Asia and Pacific', 3.3, 5.9, 2.5], ['au', 'Australia', 'Asia and Pacific', 1.7, 8.1, 3.1], ['nz', 'New Zealand', 'Asia and Pacific', 1.6, 7.3, 2.4],
  ] as const).map(([key, name, group, before, peak, typed], index): CountryReading => {
    const slug = name.toLowerCase().replaceAll(' ', '-'), own = inflationPath(slug)
    // Hungary has no line on the Countries page; every other country ends on its figure there.
    const now = slug === 'hungary' ? typed : countryFigures(slug).inflation
    return {
      key, name, group, href: pageHref('country', slug),
      points: released(own ? own.filter((point) => point.date >= PERIODS[0]) : monthlySeries(PERIODS[0], {
        seed: 600 + index, noise: 0.22, absolute: true, decimals: 1,
        through: [[PERIODS[0], before], ['2019-06', before + 0.3], ['2020-10', before * 0.3], ['2022-10', peak], ['2024-03', now + 0.9], [LAST_MONTH, now]],
      }).map((point) => (point.date === LAST_MONTH ? { ...point, value: now } : point)), (month) => key === 'us' ? releaseDay(month) : pricesOutOn(slug, month)),
    }
  })
/** Change over 12 months of a level, in percent, each month out with the level's own. */
const yearOf = (points: readonly SeriesPoint[]): SeriesPoint[] => points.slice(12).map((point, index) => ({ ...point, value: round((point.value / points[index].value - 1) * 100, 1) }))
const PAY_12M = yearOf(PAY)
/** Services rise faster than all that is not food or energy: goods grow cheap beside them, but for 2021 and 2022. */
const SERVICES = (() => {
  const over = byDate(monthlySeries('1960-01', { seed: 1409, noise: 0.12, absolute: true, decimals: 3, through: [['1960-01', 1.1], ['1975-01', -0.6], ['1983-01', 0.9], ['2003-12', 1.7], ['2012-01', 0.2], ['2016-03', 0.9], ['2020-02', 0.8], ['2021-10', -2.1], ['2022-08', -0.4], ['2023-06', 1.5], ['2024-12', 1], ['2025-08', 0.6], [LAST_MONTH, 0.5]] }))
  return released(CORE_12M.map((point) => ({ date: point.date, value: round(point.value + over.get(point.date)!, 1) })), releaseDay)
})()
/** Energy follows oil: about a third of what a quarter's average price did in a year reaches the bills. */
const ENERGY = (() => {
  const months = new Map<string, number[]>()
  for (const { date, value } of OIL_PRICE) if (date.slice(0, 7) <= LAST_MONTH) months.set(date.slice(0, 7), [...(months.get(date.slice(0, 7)) ?? []), value])
  const oil = [...months].map(([date, values]) => ({ date, value: average(values) })), quarter = oil.slice(2).map(({ date }, index) => ({ date, value: average(oil.slice(index, index + 3).map((point) => point.value)) }))
  return released(quarter.slice(12).map((point, index) => ({ ...point, value: round(((point.value / quarter[index].value) ** 0.35 - 1) * 100, 1) })), releaseDay)
})()
/** Inflation that pays the holder of a 10-year bond the same with and without protection from prices. */
const BOND_PRICED = (() => { const real = byDate(REAL['10y']); return US['10y'].flatMap(({ date, value }) => (real.has(date) ? [{ date, value: round(value - real.get(date)!) }] : [])) })()

const HAPPENED = [
  ['1973-10-17', 'Oil embargo'], ['1979-10-06', 'Rates left free to rise'], ['1990-08-02', 'Iraq invades Kuwait'], ['2008-09-15', 'Banking crisis'], ['2020-03-11', 'Lockdowns'], ['2022-02-24', 'Russia invades Ukraine'], ['2024-09-18', 'First rate cut since 2020'], ['2025-04-03', 'US tariffs'],
] as const
/** The first chapter as it stood on a day: every reading holds only what was out by then. */
function studyOn(day: string, next: NextRelease): StudyView {
  const series: InstrumentSeries[] = [{ key: 'headline', label: 'All prices', points: knownBy(day) }], ranges = rangesFor(series, RANGES, STATISTIC_CHANGE)
  const index = byDate(indexOn(day)), three = [...index].flatMap(([date, value]) => { const before = index.get(monthsAfter(date, -3)); return before === undefined ? [] : [{ date, value: round(((value / before) ** 4 - 1) * 100, 1) }] })
  const reading = (key: string, label: string, name: string, points: readonly SeriesPoint[], rest: Partial<StudyMeasure> = {}): StudyMeasure => ({ key, label, name, unit: PERCENT, points, ...standing(points), ...rest })
  return {
    series, unit: PERCENT, ranges, usualLabel: 'Usual range, 20 years',
    marks: HAPPENED.filter(([date]) => date <= day).map(([date, label]) => ({ key: date, date, label })), next: { label: `${formatInstrumentDate(next.period).slice(0, 3)} prices`, date: next.date, href: pageHref('macro', 'us-inflation', 'releases') },
    measures: [
      reading('core', 'Core', 'Without food and energy, over 12 months', asKnownOn(CORE_PRINTED, day)),
      reading('services', 'Services', 'Services without energy, over 12 months', asKnownOn(SERVICES, day)),
      reading('energy', 'Energy', 'Energy over 12 months', asKnownOn(ENERGY, day)),
      reading('three', 'Last 3 months', 'All prices over 3 months, as a yearly rate', three),
      reading('pay', 'Pay growth', 'Hourly pay over 12 months', asKnownOn(PAY_12M, day)),
      reading('expected', 'Future inflation', 'Inflation priced into 10-year bonds', asKnownOn(BOND_PRICED, day), { href: pageHref('yields', 'united-states') }),
    ],
  }
}

/** Other US figures, by what they are about: why each stands beside inflation, how closely the two moved over one year, and how far one moves for a point of inflation. All are changes over 12 months in percent, but for rates and shares. */
const RELATED = [
  ['producer', 'Producer prices', 'Factory', 'Prices', 'leads shop prices by 3 months', 0.82, 1.6], ['import', 'Import prices', 'Imports', 'Prices', 'what goods from abroad cost', 0.63, 1.9], ['food', 'Food prices', 'Food', 'Prices', 'food is 14% of the index', 0.57, 1.2], ['freight', 'Freight rates', 'Freight', 'Prices', 'what moving goods costs', 0.44, 2.8],
  ['rent', 'Rents', 'Rents', 'Homes', 'leads housing costs by 12 months', 0.49, 0.7], ['homes', 'House prices', 'Houses', 'Homes', 'pull rents up later', 0.27, 0.9],
  ['households', 'Household expectations', 'Expectations', 'Households', 'what households expect for a year', 0.66, 0.6], ['retail', 'Retail sales', 'Retail', 'Households', 'what shops take in', 0.41, 1.5],
  ['unemployment', 'US unemployment', 'Jobless', 'Jobs', 'high unemployment holds pay down', -0.36, 0], ['claims', 'Jobless claims', 'Claims', 'Jobs', 'share of workers claiming support', -0.28, -0.2],
  ['money', 'Money supply', 'Money', 'Money and credit', 'money in accounts and cash', 0.24, 1.1], ['lending', 'Bank lending', 'Lending', 'Money and credit', 'loans that pay for spending', 0.19, 0.8],
] as const
const JOBLESS = released(UNEMPLOYMENT, (month) => jobsDay(monthsAfter(month, 1)))
/** A made-up year of a figure: inflation's own year times `each`, and a wander of its own that grows as the tie weakens. */
function yearBeside(own: readonly SeriesPoint[], tie: number, each: number, seed: number): Pick<Connection, 'mini' | 'change'> {
  const year = own.slice(-13).map((point) => point.value), size = Math.abs(each) * (Math.max(...year) - Math.min(...year)) * (1 - Math.abs(tie)), random = seeded(seed)
  let wander = 0
  const mini = year.map((value, index) => round((value - year[0]) * each + (index ? (wander = wander * 0.7 + (random() - 0.5) * size) : 0), 1))
  return { mini, change: { value: last(mini), period: 'in 1 year', ...STATISTIC_CHANGE } }
}
/** The figures around US inflation as they stood on a day. A tie is that of the year before it. */
const connectionsOn = (day: string, order: number): Connection[] => RELATED.map(([key, name, short, group, basis, usual, each], index) => {
  const tie = round(usual + (order ? (seeded(1500 + order * 40 + index)() - 0.5) * 0.16 : 0))
  return { key, kind: 'macro', name, short, group, basis, href: pageHref('macro', `us-${key}`), tie, ...(each ? yearBeside(knownBy(day), tie, each, 700 + order * 40 + index) : trendOver(asKnownOn(JOBLESS, day), '1Y', STATISTIC_CHANGE)) }
})
export const INFLATION_CONNECTIONS: Choices<readonly Connection[]> = Object.fromEntries([TODAY, ...KNOWN_DATES].map((date, order) => [order ? date : 'today', connectionsOn(date, order)]))

/** The whole overview as it stood on a day: no block of it is cut anywhere else. */
function overviewOn(day: string): IndicatorOverview {
  const headline = knownBy(day), prices = indexOn(day), until = last(headline).date
  const countries = COUNTRIES.map((country) => ({ ...country, points: country.key === 'us' ? headline.filter((point) => point.date >= PERIODS[0]) : asKnownOn(country.points, day) }))
  return {
  cost: (() => {
    const yearly = (points: readonly SeriesPoint[]) => {
      const byYear = new Map<number, number[]>()
      for (const point of points) byYear.set(Number(point.date.slice(0, 4)), [...(byYear.get(Number(point.date.slice(0, 4))) ?? []), point.value])
      return new Map([...byYear].map(([year, values]) => [year, average(values)]))
    }
    const costs = yearly(prices), wages = yearly(asKnownOn(PAY, day).filter((point) => point.date <= until))
    return Object.fromEntries([1970, 1980, 1990, 2000, 2010, 2020].map((from): [string, CostSince] => [String(from), {
      from,
      years: Array.from({ length: Number(until.slice(0, 4)) - from + 1 }, (_, index) => {
        const year = from + index
        return { year, cost: round((costs.get(year)! / costs.get(from)!) * 100, 2), pay: round((wages.get(year)! / wages.get(from)!) * 100, 2) }
      }),
    }]))
  })(),
  countries,
  // It opens on the last month that every country had published by the day.
  countryDates: [...new Set([countries.map((country) => last(country.points).date).sort()[0], '2025-11', '2024-11', '2022-10', '2020-10', '2019-11'])]
    .filter((month) => countries.every((country) => country.points.some((point) => point.date === month))).sort().reverse(),
  }
}
export const INFLATION_OVERVIEWS: Choices<IndicatorOverview> = Object.fromEntries([['today', overviewOn(TODAY)], ...KNOWN_DATES.map((date) => [date, overviewOn(date)] as const)])
export const INFLATION_OVERVIEW = INFLATION_OVERVIEWS.today

function known(knownOn: string | null): IndicatorKnown {
  const day = knownOn ?? TODAY
  const points = knownBy(day)
  const until = last(points).date
  const following = monthsAfter(until, 1)
  const future = SURPRISES.find((item) => item.period === following)
  // For a past day, what was expected of the release that followed it.
  const expected = future ? round(firstOf(following) - future.rounded, 1) : EXPECTED_INFLATION
  const estimate = round(expected + (seeded(Number(until.slice(2, 4)) * 12)() - 0.5) * 0.2, 1)
  const next: NextRelease = {
    date: releaseDay(following), period: following, last: last(points).value, expected,
    forecasts: { count: 46, low: round(expected - 0.3, 1), high: round(expected + 0.2, 1), spread: [2, 7, 12, 15, 8, 2].map((count, index) => ({ value: round(expected - 0.3 + index * 0.1, 1), count })) },
    estimate: { value: estimate, date: knownOn ?? LAST_DAY },
  }
  return { knownOn, until, study: studyOn(day, next), lastYear: trendOver(points, '1Y', STATISTIC_CHANGE).mini, next }
}

export const INFLATION_KNOWN: Choices<IndicatorKnown> = Object.fromEntries([['today', known(null)], ...KNOWN_DATES.map((date) => [date, known(date)] as const)])

const said = (view: IndicatorKnown): Pick<InstrumentIdentity, 'value' | 'change'> => ({
  value: { value: last(view.study.series[0].points).value, unit: PERCENT, dateLabel: 'Month', date: view.until, releasedOn: releaseDay(view.until) },
  change: changeOver(view.study.series[0].points, '1M', STATISTIC_CHANGE),
})

export const INFLATION_IDENTITY: InstrumentIdentity = {
  kind: 'macro', name: 'US inflation', code: null, line: 'Consumer prices', lineEnd: 'change over 12 months',
  ...said(INFLATION_KNOWN.today),
  views: KNOWN_DATES.map((known) => ({ for: { known }, ...said(INFLATION_KNOWN[known]) })),
}

/* ---------- Releases ---------- */

const countsOf = (records: readonly ReleaseRecord[]) => ({
  above: records.filter((record) => record.surprise > 0).length,
  asExpected: records.filter((record) => record.surprise === 0).length,
  below: records.filter((record) => record.surprise < 0).length,
})

function releasesOn(knownOn: string | null): IndicatorReleases {
  const day = knownOn ?? TODAY
  const releases = RELEASES.filter((record) => record.releasedOn <= day).map((record) => ({ ...record, now: valueOn(record.period, day) }))
  return {
    releases,
    counts: Object.fromEntries([24, 60, 120].map((count) => [String(count), countsOf(releases.slice(0, count))])),
    editions: releases.slice(0, 48).map((record) => ({ date: record.releasedOn, points: knownBy(record.releasedOn).slice(-25) })).reverse(),
    revisions: [1, 2, 3, 12].map((months) => {
      const moves = releases.flatMap((record) => {
        const later = releaseDay(monthsAfter(record.period, months))
        return later <= day ? [round(valueOn(record.period, later) - record.first, 1)] : []
      })
      return { months, average: moves.length ? round(average(moves.map(Math.abs)), 2) : 0, count: moves.length }
    }),
  }
}
export const INFLATION_RELEASES: Choices<IndicatorReleases> = Object.fromEntries([['today', releasesOn(null)], ...KNOWN_DATES.map((date) => [date, releasesOn(date)] as const)])

/** The year ahead of a day: dates are announced long before, figures are what was expected then. */
function calendarOn(knownOn: string | null): ReleaseCalendar {
  const today = knownOn ?? TODAY, first = today.slice(0, 7), to = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`
  const { next } = INFLATION_KNOWN[knownOn ?? 'today']
  const events: LaneEvent[] = []
  for (let index = 0; index <= 12; index += 1) {
    const month = monthsAfter(first, index), period = monthsAfter(month, -1)
    events.push({ key: `own-${month}`, lane: 'own', date: releaseDay(period), title: `${formatInstrumentDate(period).slice(0, 3)} prices`, major: true, facts: period === next.period ? [{ label: 'Expected', value: percent(next.expected) }, { label: 'Before', value: percent(next.last) }] : undefined })
    events.push({ key: `jobs-${month}`, lane: 'jobs', date: jobsDay(month), title: 'Jobs' })
    if (['01', '04', '07', '10'].includes(month.slice(5))) events.push({ key: `growth-${month}`, lane: 'growth', date: outputDay(month), title: 'Output' })
  }
  for (const date of decisionDays('USD')) events.push({ key: `fed-${date}`, lane: 'fed', date, title: 'Rate decision', href: pageHref('central-bank', 'federal-reserve'), major: true })
  const from = `${first}-01`
  return {
    from, today, to,
    lanes: [{ key: 'own', label: 'US inflation' }, { key: 'jobs', label: 'Jobs' }, { key: 'fed', label: 'Federal Reserve' }, { key: 'growth', label: 'Growth' }],
    events: events.filter((event) => event.date >= from && event.date <= to).sort((a, b) => a.date.localeCompare(b.date)),
  }
}
/** Output comes out on the last Thursday of the month after a quarter. */
const outputDay = (month: string): string => {
  let day = 31
  while (new Date(`${month}-${day}T00:00:00Z`).getUTCMonth() + 1 !== Number(month.slice(5)) || new Date(`${month}-${day}T00:00:00Z`).getUTCDay() !== 4) day -= 1
  return `${month}-${day}`
}
export const INFLATION_CALENDARS: Choices<ReleaseCalendar> = Object.fromEntries([['today', calendarOn(null)], ...KNOWN_DATES.map((date) => [date, calendarOn(date)] as const)])

/* ---------- Markets ---------- */

/** What one usual surprise moves on the day, how much else moves it, and how the weeks after drift. */
const ASSETS: readonly (MovedAsset & { move: number; noise: number; drift: number })[] = [
  { key: 'two', name: '2-year yield', href: pageHref('yields', 'united-states'), unit: 'points', move: 0.048, noise: 0.045, drift: 0.0015 },
  { key: 'ten', name: '10-year yield', href: pageHref('yields', 'united-states'), unit: 'points', move: 0.036, noise: 0.045, drift: 0.001 },
  { key: 'dollar', name: 'US dollar', href: pageHref('currency', 'us-dollar'), unit: 'percent', move: 0.24, noise: 0.32, drift: 0.01 },
  { key: 'fund', name: FUND_NAMES.QAWLD, href: pageHref('fund', 'qawld'), unit: 'percent', move: -0.52, noise: 0.75, drift: 0.02 },
  { key: 'gold', name: 'Gold', href: pageHref('commodity', 'gold'), unit: 'percent', move: -0.34, noise: 0.7, drift: 0.03 },
  { key: 'banks', name: 'Banks', unit: 'percent', move: 0.31, noise: 0.8, drift: 0.01 },
  { key: 'qaq', name: 'Qa Fifteen Years of Quarters', href: stockHref('QAQ'), unit: 'percent', move: -0.85, noise: 1.3, drift: 0.02 },
]
/** Shares of the world first: the page opens on them. */
export const MOVED_ASSETS: readonly MovedAsset[] = [...ASSETS].sort((a, b) => Number(b.key === 'fund') - Number(a.key === 'fund')).map(({ key, name, href, unit }) => ({ key, name, href, unit }))

const REACTIONS = new Map(ASSETS.map((asset, order) => [asset.key, SURPRISES.map((item, index) => {
  const random = seeded(8000 + order * 400 + index)
  const surprise = item.exact / USUAL_SURPRISE
  const move = round(asset.move * surprise + bell(random) * asset.noise, 2)
  const pull = Math.sign(surprise) * asset.drift * Math.sign(asset.move)
  let level = move
  const days = [move, ...Array.from({ length: 20 }, () => {
    level += pull + bell(random) * asset.noise * 0.55
    return round(level, 2)
  })]
  return { period: item.period, releasedOn: releaseDay(item.period), side: item.rounded > 0 ? 'above' as const : item.rounded < 0 ? 'below' as const : null, surprise, move, days }
})]))

function fitOf(dots: readonly ReleaseReaction[]) {
  const mx = average(dots.map((dot) => dot.surprise)), my = average(dots.map((dot) => dot.move))
  const slope = dots.reduce((sum, dot) => sum + (dot.surprise - mx) * (dot.move - my), 0) / dots.reduce((sum, dot) => sum + (dot.surprise - mx) ** 2, 0)
  const spread = Math.sqrt(average(dots.map((dot) => (dot.move - my - slope * (dot.surprise - mx)) ** 2)))
  const ends = [Math.min(...dots.map((dot) => dot.surprise)), Math.max(...dots.map((dot) => dot.surprise))]
  return { label: 'Middle two thirds', points: ends.map((x) => { const y = my + slope * (x - mx); return { x, y: round(y, 4), low: round(y - spread, 4), high: round(y + spread, 4) } }) }
}

const SECTORS = [
  ['energy', 'Energy', 0.55, 0.9, 1], ['banks', 'Banks', 0.31, 0.8, 1], ['health', 'Health care', -0.12, 0.5, 1], ['staples', 'Consumer staples', -0.16, 0.45, 1], ['industry', 'Industry', -0.28, 0.6, 1], ['utilities', 'Utilities', -0.62, 0.6, 1],
  ['technology', 'Technology', -0.74, 0.9, 1], ['property', 'Property', -0.95, 0.8, 0.14],
] as const
/** Under this many releases on either side an average says nothing: for sectors and for companies alike. */
export const LEAST_RELEASES = 12
const HORIZONS = { '1': 1, '5': 1.25, '20': 1.1 } as const

const COMPANY_SECTORS = [['energy', 'Energy', 0.6], ['banks', 'Banks', 0.3], ['technology', 'Technology', -0.8], ['utilities', 'Utilities', -0.6]] as const
const COMPANY_WORDS: Record<string, readonly string[]> = {
  energy: ['Northern Oil', 'Basin Drilling', 'Pipeline Trust', 'Refining', 'Coastal Gas', 'Solar Fields', 'Wind Power', 'Fuel Cells'],
  banks: ['Harbour Bank', 'Prairie Savings', 'Card Services', 'City Trust', 'Mortgage Lenders', 'Brokerage', 'Student Loans', 'River Bank'],
  technology: ['Cloud Works', 'Chip Foundry', 'Payments', 'Search', 'Robotics', 'Memory', 'Storage', 'Antivirus'],
  utilities: ['Grid', 'Water Works', 'Valley Power', 'Gas Networks', 'Nuclear', 'Heat', 'Metering', 'Hydro'],
}
/** The ones that other pages name too; the rest get a code of their own. */
const LISTED_CODES: Record<string, string> = { 'Northern Oil': 'QANO', 'Harbour Bank': 'QAHBR', Memory: 'QAMY', Grid: 'QAGD', Medical: 'QAM' }
const codeOf = (word: string) => LISTED_CODES[word] ?? `QAX${word.split(' ').map((part) => part.slice(0, 2)).join('').toUpperCase()}`
const nameOf = (word: string) => (word === 'Northern Oil' ? 'Qa Northern Oil plc' : `Qa ${word}`)
const COMPANIES = COMPANY_SECTORS.flatMap(([sector, sectorName, base], order) => COMPANY_WORDS[sector].map((word, index) => {
  const random = seeded(9000 + order * 20 + index)
  const move = base * 0.7 + (random() - 0.5) * 2.4
  // Most were listed through all the releases; the others came later, and have only their own.
  return { key: codeOf(word), name: nameOf(word), since: SURPRISES.length - [120, 120, 104, 120, 58, 120, 76, 22][(index + order * 3) % 8], sector, sectorName, large: index < 4, move: { above: move, below: -0.7 * move + (random() - 0.5) * 0.9 } }
}))

function marketsOn(knownOn: string | null): IndicatorMarkets {
  const day = knownOn ?? TODAY
  const out = SURPRISES.filter((item) => releaseDay(item.period) <= day)
  // A surprise is measured against the usual size of the ones seen by then.
  const usual = USUAL_SURPRISE / average(out.map((item) => Math.abs(item.exact)))
  /** Whether that many trading days after a release were over by the page's day. */
  const over = (releasedOn: string, tradingDays: number) => Date.parse(releasedOn) + Math.ceil((tradingDays * 7) / 5) * 86_400_000 <= Date.parse(day)
  const sided = { above: out.filter((item) => item.rounded > 0), below: out.filter((item) => item.rounded < 0) }
  return {
    assets: Object.fromEntries(ASSETS.map(({ key, unit }): [string, AssetReaction] => {
      const seen = REACTIONS.get(key)!.filter((item) => item.releasedOn <= day)
      const after: AfterRelease[] = seen.flatMap((item) => (item.side && over(item.releasedOn, 20) ? [{ period: item.period, side: item.side, days: item.days }] : [])).slice(-24)
      const middleOf = (side: 'above' | 'below') => Array.from({ length: 21 }, (_, step) => round(quantile(after.filter((item) => item.side === side).map((item) => item.days[step]), 0.5), unit === 'points' ? 3 : 2))
      return [key, {
        sameDay: Object.fromEntries([['5', 60], ['10', 120]].map(([years, count]) => {
          const dots = seen.slice(-Number(count)).map(({ period, surprise, move }) => ({ period, surprise: round(surprise * usual, 2), move }))
          return [years, { dots, fit: fitOf(dots) }]
        })),
        after,
        middle: { above: middleOf('above'), below: middleOf('below') },
      }]
    })),
    sectors: Object.fromEntries(Object.entries(HORIZONS).map(([days, grows], horizon) => [days, SECTORS.map(([key, name, move, noise, covered], order) => {
      const from = out.length - Math.round(out.length * covered), since = (side: 'above' | 'below') => sided[side].filter((item) => out.indexOf(item) >= from)
      const averageOf = (side: readonly (typeof out)[number][]) => {
        const moves = side.filter((item) => over(releaseDay(item.period), Number(days) - 1)).map((item) => (item.exact / USUAL_SURPRISE) * move * grows + bell(seeded(20_000 + order * 1000 + horizon * 300 + out.indexOf(item))) * noise * Math.sqrt(Number(days)) * 0.7)
        return moves.length ? round(average(moves)) : 0
      }
      const releases = { above: since('above').length, below: since('below').length }, enough = Math.min(releases.above, releases.below) >= LEAST_RELEASES
      return { key, name, releases, above: enough ? averageOf(since('above')) : null, below: enough ? averageOf(since('below')) : null }
    }).sort((a, b) => (b.above ?? -99) - (a.above ?? -99))])),
    companies: Object.fromEntries(['all', ...COMPANY_SECTORS.map(([key]) => key)].flatMap((sector) => (['any', 'large'] as const).map((size) => {
      const most = (side: 'above' | 'below') => COMPANIES.filter((company) => (sector === 'all' || company.sector === sector) && (size === 'any' || company.large)).flatMap((company): RankedRow[] => {
        const count = sided[side].filter((item) => SURPRISES.indexOf(item) >= company.since).length
        return count < LEAST_RELEASES ? [] : [{ key: company.key, name: company.name, href: stockHref(company.key), value: round(company.move[side] * (1 + (out.length % 7) / 40), 1), basis: `${company.sectorName} · ${count} releases` }]
      }).sort((a, b) => Math.abs(b.value!) - Math.abs(a.value!)).slice(0, 5).sort((a, b) => b.value! - a.value!)
      return [`${sector}:${size}`, { higher: most('above'), lower: most('below') }]
    }))),
  }
}
export const INFLATION_MARKETS: Choices<IndicatorMarkets> = Object.fromEntries([['today', marketsOn(null)], ...KNOWN_DATES.map((date) => [date, marketsOn(date)] as const)])

/* ---------- Who names it ---------- */

const YEARS = Array.from({ length: 11 }, (_, index) => 2016 + index)
const PHRASES = [['inflation', 'Inflation', 1], ['prices', 'Price increases', 0.8], ['wages', 'Wage costs', 0.62]] as const
const NAMING = [['staples', 'Consumer staples', 48, 'Pantry Brands'], ['industry', 'Industry', 39, 'Machine Tools'], ['energy', 'Energy', 30, 'Northern Oil'], ['utilities', 'Utilities', 33, 'Water Works'], ['health', 'Health care', 21, 'Medical'], ['property', 'Property', 27, 'Office Towers'], ['materials', 'Materials', 35, 'Steel Mill'], ['retail', 'Retail', 44, 'Corner Shops'], ['banks', 'Banks', 36, 'Harbour Bank'], ['technology', 'Technology', 16, 'Chip Foundry']] as const
const SHAPE = [0.32, 0.34, 0.4, 0.38, 0.36, 0.82, 1.55, 1.3, 1, 0.86, 0.9]
const WORDS: Record<string, readonly string[]> = {
  inflation: ['Inflation raised our input costs by 4% in the year.', 'Margins held as inflation in freight and packaging eased.', 'We expect inflation in our markets to stay near 3%.', 'Lower inflation let us hold prices for a second year.'],
  prices: ['Price increases added 3 points to sales growth.', 'Volumes fell 1% after two price increases in the spring.', 'No further price increases are planned for the first half.', 'Two in five price increases were given back as discounts.'],
  wages: ['Wage costs rose 5%, more than the prices we charge.', 'New contracts fix wage costs for three years.', 'Wage costs are 38% of our expenses.', 'Higher wage costs were met by fewer hours.'],
}

const MENTIONS: IndicatorMentions = {
  years: YEARS.map((year): HeatColumn => ({ key: String(year), label: String(year), short: `'${String(year).slice(2)}`, date: String(year) })),
  phrases: Object.fromEntries(PHRASES.map(([key, label, weight], phrase) => [key, {
    label,
    rows: NAMING.map(([sector, name, level], order): HeatRow => ({
      key: sector, label: name,
      cells: YEARS.map((year, index) => {
        const random = seeded(30_000 + phrase * 1000 + order * 50 + index)
        return { value: Math.round(Math.min(96, level * weight * SHAPE[index] * (0.88 + random() * 0.24))) }
      }),
    })),
  }])),
  passages: Object.fromEntries(PHRASES.map(([phrase], at) => [phrase, Object.fromEntries(NAMING.map(([sector, , , company], order) => [sector, WORDS[phrase].map((words, index): Mention => ({
    key: `${phrase}-${sector}-${index}`,
    company: index === 0 ? nameOf(company) : `Qa ${company} ${['Holdings', 'Group', 'Partners'][index - 1]}`,
    href: stockHref(`${codeOf(company)}${['', 'XH', 'XG', 'XP'][index]}`),
    filing: index === 1 ? 'Quarterly report' : 'Yearly report',
    date: `2026-${['11', '10', '08', '05'][index]}-${String(6 + ((order * 3 + at * 5) % 20)).padStart(2, '0')}`,
    words,
  }))]))])),
}

/** By the reports out on a day: a year counts once it is over, and so are the words quoted from it. */
function mentionsOn(day: string): IndicatorMentions {
  const shown = MENTIONS.years.flatMap((year, index) => (day === TODAY || year.key < day.slice(0, 4) ? [index] : []))
  return {
    years: shown.map((index) => MENTIONS.years[index]),
    phrases: Object.fromEntries(Object.entries(MENTIONS.phrases).map(([key, phrase]) => [key, { ...phrase, rows: phrase.rows.map((row) => ({ ...row, cells: shown.map((index) => row.cells[index]) })) }])),
    passages: Object.fromEntries(Object.entries(MENTIONS.passages).map(([key, sectors]) => [key, Object.fromEntries(Object.entries(sectors).map(([sector, items]) => [sector, items.filter((item) => item.date <= day)]))])),
  }
}
export const INFLATION_MENTIONS: Choices<IndicatorMentions> = Object.fromEntries([['today', mentionsOn(TODAY)], ...KNOWN_DATES.map((date) => [date, mentionsOn(date)] as const)])

/* ---------- What each climate brought ---------- */

const CLIMATE_ASSETS = [['Shares', [9.5, 7.4, 0.4], 13], ['Government bonds', [4.6, 2.2, -2.6], 6.5], ['Gold', [1.4, 1.8, 9.2], 14], ['Cash', [1.6, 0.8, -1.2], 1.6]] as const
const LEVELS = ['low', 'middle', 'high'] as const

/** What followed low and high inflation, by the months, the figures and the limits of a day. */
function climatesOn(day: string): { limits: { low: number; high: number }; rows: Choices<readonly ClimateRow[]> } {
  const points = knownBy(day), values = points.map((point) => point.value), until = last(points).date
  const limits = { low: round(quantile(values, 1 / 3), 1), high: round(quantile(values, 2 / 3), 1) }
  const levelOf = (value: number) => (value < limits.low ? 'low' : value < limits.high ? 'middle' : 'high')
  const episodes: { level: (typeof LEVELS)[number]; from: string; to: string; rising: boolean }[] = []
  points.forEach((point, index) => {
    const level = levelOf(point.value)
    const open = episodes.at(-1)
    if (open?.level === level) open.to = point.date
    else episodes.push({ level, from: point.date, to: point.date, rising: index > 0 ? point.value > points[index - 1].value : false })
  })
  // A stretch of under half a year is a crossing, not a climate.
  const long = episodes.filter((episode) => monthsAfter(episode.from, 5) <= episode.to && monthsAfter(episode.from, 12) <= until)
  const rowsFor = (way: string): ClimateRow[] => CLIMATE_ASSETS.flatMap(([asset, middles, wide], order) => LEVELS.map((level, at) => {
    const results = long.map((episode): ClimateEpisode & { level: string; rising: boolean } => ({
      level: episode.level, rising: episode.rising, from: episode.from, to: monthsAfter(episode.from, 12),
      value: round(middles[at] + (episode.rising ? -1 : 1) * wide * 0.12 + bell(seeded(40_000 + order * 5000 + Number(episode.from.slice(0, 4)) * 12 + Number(episode.from.slice(5)))) * wide * 0.75, 1),
    })).filter((episode) => episode.level === level && episode.to <= until && (way === 'all' || episode.rising === (way === 'rising')))
    return { asset, level, episodes: results.map(({ from, to, value }) => ({ from, to, value })), middle: results.length ? round(quantile(results.map((episode) => episode.value), 0.5), 1) : 0 }
  }))
  return { limits, rows: Object.fromEntries(['all', 'rising', 'falling'].map((way) => [way, rowsFor(way)])) }
}
export const INFLATION_CLIMATES = Object.fromEntries([['today', climatesOn(TODAY)], ...KNOWN_DATES.map((date) => [date, climatesOn(date)] as const)])

/* ---------- What it meant for shares ---------- */

/** The overview's block on shares: the fund's releases and the past periods of Markets, read again. */
function sharesOn(key: string): IndicatorShares {
  const fund = MOVED_ASSETS[0], { sameDay, middle } = INFLATION_MARKETS[key].assets[fund.key], { limits, rows } = INFLATION_CLIMATES[key]
  const dots = sameDay['10'].dots, moves = new Map(dots.map((dot) => [dot.period, dot.move]))
  return {
    name: fund.name, href: fund.href,
    usualMove: round(quantile(dots.map((dot) => Math.abs(dot.move)), 0.5), 1),
    after: [0, 5, 20].map((days) => ({ days, higher: middle.above[days], lower: middle.below[days] })),
    nextYear: { limits, levels: rows.all.filter((row) => row.asset === 'Shares').map((row) => ({ level: row.level, value: row.middle, periods: row.episodes.length })) },
    recent: INFLATION_RELEASES[key].releases.slice(0, 3).map(({ period, expected, first }) => ({ period, expected, first, move: moves.get(period)! })),
  }
}
export const INFLATION_SHARES: Choices<IndicatorShares> = Object.fromEntries(['today', ...KNOWN_DATES].map((key) => [key, sharesOn(key)]))

export const INFLATION_KNOWN_ON = knownOnChoice(KNOWN_DATES)
export const INFLATION_CHOICES: TabChoices = { overview: [INFLATION_KNOWN_ON], releases: [INFLATION_KNOWN_ON], markets: [INFLATION_KNOWN_ON] }
