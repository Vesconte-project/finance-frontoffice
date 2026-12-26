import 'server-only'
import { count, day, each, headOf, holesOf, number, object, oneOf, orNull, PERIOD, points, refuse, sourcesIn, words, type Raw } from './contract'
import type { InstrumentKind } from './kinds'
import { missingIn } from './market-reader'
import { changeOf, sinceDay } from './moving-reader'
import type { Holder, Positions } from './positions'

/**
 * The one file that knows how the backend speaks of positions in futures: `/study?line=positions` of an instrument of any kind.
 * It sends codes and figures; the words are written here.
 */

const HOLDERS: Readonly<Record<string, readonly [name: string, who: string]>> = {
  producer: ['Producers and users', 'Make it, use it or trade it'],
  swap_dealer: ['Swap dealers', 'Banks that pass on clients’ bets'],
  managed_money: ['Hedge funds', 'And funds that follow trends'],
  dealer: ['Dealers', 'Banks that serve clients on both sides'],
  asset_manager: ['Asset managers', 'Pension and mutual funds, insurers'],
  leveraged_fund: ['Hedge funds', 'And funds that follow trends'],
  other_reportable: ['Other large holders', 'Large, and none of the others'],
  small: ['Small holders', 'Too small to report'],
}
/** A share that rounds to all of the reports, or to none of them, is of neither: this report is one of them. */
const standingOf = (below: number, years: string) => (below >= 100 ? `More than 99% of reports in ${years} were lower` : below < 1 ? `Less than 1% of reports in ${years} were lower` : `Higher than ${below}% of reports in ${years}`)

/** Null for an instrument whose futures nobody reports on. */
export function readPositions(payload: unknown, id: string, kind: InstrumentKind): Positions | null {
  const { raw } = headOf(payload, id, kind)
  if (missingIn(raw)) return null
  const said = object(raw.value, 'value'), sent = object(raw.positions, 'positions'), date = day(sent.date, 'positions.date'), series = each(object)(raw.series, 'series'), ranges = each(object)(raw.ranges, 'ranges')
  oneOf('open_interest')(said.says, 'value.says')
  if (said.date !== date) refuse('positions.date')
  const read = each((item, where) => holderOf(object(item, where), where, { series, ranges, date }))(sent.holders, 'positions.holders'), holders = read.map(({ holder }) => holder), ranged = read.find(({ holder }) => holder.usual)
  if (!holders.length || series.length !== holders.length) refuse('positions.holders')
  return {
    title: words(raw.title, 'title').replace(/: open contracts$/, ''), open: count(said.value, 'value.value'), date, released: orNull(day)(sent.released, 'positions.released'),
    years: ranged?.years ?? null, holders, sources: sourcesIn(raw.sources, { open_interest: 'Futures positions', net_share: 'Net positions' }),
  }
}

function holderOf(raw: Raw, where: string, { series, ranges, date }: { series: readonly Raw[]; ranges: readonly Raw[]; date: string }): { holder: Holder; years: string } {
  const key = oneOf(...Object.keys(HOLDERS))(raw.key, `${where}.key`), [name, who] = HOLDERS[key], share = number(raw.netShare, `${where}.netShare`), week = orNull(object)(raw.weekChange, `${where}.weekChange`)
  const place = object(raw.place, `${where}.place`), usual = orNull(object)(place.usual, `${where}.place.usual`), below = orNull(number)(raw.below, `${where}.below`), low = number(place.low, `${where}.place.low`), high = number(place.high, `${where}.place.high`)
  const own = series.find((one) => one.key === key) ?? refuse(`${where}.key`), line = points(own.points, `series ${key}`), whole = Math.max(1, Math.round(number(place.years, `${where}.place.years`))), years = `${whole} ${whole === 1 ? 'year' : 'years'}`
  if (line[line.length - 1].date !== date || line[line.length - 1].value !== share || (usual === null) !== (below === null)) refuse(`${where}.netShare`)
  const long = count(raw.long, `${where}.long`), short = count(raw.short, `${where}.short`)
  if (long - short !== raw.net) refuse(`${where}.net`)
  return { years, holder: {
    key, name, who, long, short, share, points: line, gaps: holesOf(own.holes ?? [], `series ${key}`),
    week: week && { from: day(week.from, `${where}.weekChange.from`), net: number(week.net, `${where}.weekChange.net`) },
    usual: usual && { low: number(usual.low, `${where}.place.usual.low`), high: number(usual.high, `${where}.place.usual.high`) },
    // The newest report is one of those counted, so the highest there ever was is just under 100 and never 100.
    standing: below === null ? null : share === high ? `The highest in ${years}` : share === low ? `The lowest in ${years}` : standingOf(Math.round(below), years),
    ranges: ranges.map((range, index) => {
      const at = `ranges[${index}]`, label = words(range.key, `${at}.key`)
      const changes = each(object)(range.changes, `${at}.changes`).filter((one) => one.series === key)
      return { key: label, from: day(range.from, `${at}.from`), changes: changes.map((one) => ({ ...changeOf(one, at, (from) => (Object.hasOwn(PERIOD, label) ? PERIOD[label as keyof typeof PERIOD] : sinceDay(from)), { unit: 'points', naming: () => refuse(at) }).change, series: key })) }
    }),
  } }
}
