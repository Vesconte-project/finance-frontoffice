import 'server-only'
import { breaksOf, count, day, each, flag, headOf, holesOf, inPeriods, number, object, oneOf, orNull, periodOf, points, refuse, sourcesIn, words } from './contract'
import { FIRMS, type Balance, type Borrowers, type Lending } from './lending'
import type { InstrumentDate } from './view'

/** The one file that knows how the backend speaks of the standards of bank loans to companies (`/study?line=lending_standards`). */

const LINE = 'lending_standards', QUARTER = 'quarter'
/** A range of fewer quarters than a year and the one before it draws no line worth choosing. The whole of it always stays. */
const WHOLE = 'All', FEWEST = 5
const FIGURES = { [LINE]: 'Bank lending standards' }
const quarter = (value: unknown, where: string): InstrumentDate => periodOf(day(value, where), QUARTER, where)
const SIDE: Readonly<Record<Balance, (value: number) => boolean>> = { tightened: (value) => value > 0, eased: (value) => value < 0, as_many: (value) => value === 0 }

/** Null where there are no figures of it, or none of a borrower that the site has words for. */
export function readLending(payload: unknown, id: string): Lending | null {
  const { raw } = headOf(payload, id, 'credit')
  if (raw.missing !== null) { oneOf('no_source')(raw.missing, 'missing'); return null }
  oneOf(LINE)(raw.line, 'line')
  oneOf(QUARTER)(raw.every, 'every')
  const standards = each(object)(raw.standards, 'standards'), series = each(object)(raw.series, 'series')
  // One of `standards` for each line, in the same order.
  if (standards.length !== series.length) refuse('standards')
  const sizes = standards.flatMap((one, index): Borrowers[] => {
    const where = `standards[${index}]`, at = `series[${index}]`, key = words(one.borrowers, `${where}.borrowers`)
    if (!Object.hasOwn(FIRMS, key)) { console.error('[credit]', `Borrowers without words here are left out: ${key}`); return [] }
    const line = inPeriods(points(series[index].points, `${at}.points`), QUARTER, `${at}.points`), newest = { date: quarter(one.date, `${where}.date`), value: number(one.value, `${where}.value`) }, last = line[line.length - 1]
    const balance = oneOf<Balance>('tightened', 'eased', 'as_many')(one.balance, `${where}.balance`)
    if (last.date !== newest.date || last.value !== newest.value || !SIDE[balance](newest.value)) refuse(where)
    const place = orNull(object)(one.place, `${where}.place`), stretches = each((item, spot) => {
      const stretch = object(item, spot), from = quarter(stretch.from, `${spot}.from`), to = quarter(stretch.to, `${spot}.to`)
      count(stretch.quarters, `${spot}.quarters`)
      return from <= to ? { from, to, ended: flag(stretch.ended, `${spot}.ended`) } : refuse(spot)
    })(one.tightened, `${where}.tightened`), going = stretches.find(({ ended }) => !ended)
    return [{
      key, label: FIRMS[key], points: line, ...breaksOf(series[index], at, QUARTER), newest, balance, gaps: holesOf(series[index].holes, `${at}.holes`, QUARTER).map((gap) => ({ ...gap, series: key })),
      usual: orNull((value, spot) => { const usual = object(value, spot); return { low: number(usual.low, `${spot}.low`), high: number(usual.high, `${spot}.high`) } })(place?.usual ?? null, `${where}.place.usual`),
      years: place ? Math.max(1, Math.round(number(place.years, `${where}.place.years`))) : 0, stretches: stretches.map(({ from, to }) => ({ from, to })), since: going && going.from < newest.date ? going.from : null,
    }]
  })
  const ranges = each((item, where) => { const range = object(item, where); return { key: words(range.key, `${where}.key`), from: quarter(range.from, `${where}.from`), changes: [] } })(raw.ranges, 'ranges')
  if (!ranges.length) refuse('ranges')
  return sizes.length ? { sizes, ranges: ranges.filter(({ key, from }) => key === WHOLE || sizes[0].points.filter(({ date }) => date >= from).length >= FEWEST), sources: sourcesIn(raw.sources, FIGURES) } : null
}
