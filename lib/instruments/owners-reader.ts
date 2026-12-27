import 'server-only'
import { breaksOf, day, each, flag, headOf, holesOf, number, object, oneOf, periodOf, points, refuse, sourcesIn, unitOf, words, type Read } from './contract'
import { missingIn } from './market-reader'
import type { Owners, OwnersChange } from './owners'

/** The one place that knows how the backend sends who holds the listed shares of a country's companies (`/study?line=listed_shares`). An answer of another shape is refused whole. */

const year: Read<string> = (value, where) => periodOf(day(value, where), 'year', where)
const FIGURES = { listed_shares: 'Listed shares', holders: 'Holders', shares_of_holders: 'Shares of each holder' }

/** Null for a country without these figures. */
export function readOwners(payload: unknown, id: string): Owners | null {
  const { raw } = headOf(payload, id, 'country')
  if (missingIn(raw)) return null
  const said = object(raw.value, 'value'), sent = object(raw.owners, 'owners'), newest = year(sent.date, 'owners.date')
  oneOf('year')(raw.every, 'every')
  oneOf('percent')(object(raw.unit, 'unit').kind, 'unit.kind')
  oneOf('money-compact')(object(said.unit, 'value.unit').kind, 'value.unit.kind')
  if (year(said.date, 'value.date') !== newest) refuse('owners.date')
  const holders = each((item, at) => { const one = object(item, at); return { key: words(one.key, `${at}.key`), amount: number(one.amount, `${at}.amount`), share: number(one.share, `${at}.share`) } })(sent.holders, 'owners.holders')
  const lines = each((item, at) => {
    const one = object(item, at), holes = holesOf(one.holes, `${at}.holes`, 'year')
    return { key: words(one.key, `${at}.key`), holes, shares: new Map(points(one.points, `${at}.points`).map(({ date, value }) => [year(date, `${at}.points`), value])) }
  })(raw.series, 'series')
  if (!holders.length || new Set(holders.map(({ key }) => key)).size !== holders.length || lines.length !== holders.length || holders.some(({ key, share }, at) => lines[at].key !== key || lines[at].shares.get(newest) !== share)) refuse('owners.holders')
  const list = (key: 'provisionalYears' | 'leftOut') => each(year)(sent[key], `owners.${key}`), provisional = list('provisionalYears'), { breaks = [] } = breaksOf(sent, 'owners', 'year'), leftOut = list('leftOut')
  if (flag(sent.provisional, 'owners.provisional') !== provisional.includes(newest)) refuse('owners.provisional')
  const known = lines.flatMap(({ shares }) => [...shares.keys()]).sort(), first = Number(known[0]), last = Number(known[known.length - 1])
  if (known[known.length - 1] !== newest) refuse('series.points')
  const all = Array.from({ length: last - first + 1 }, (_, at) => `${first + at}`)
  // The way of counting that a year without figures began is seen from the first year that has them.
  const recounted = new Set(breaks.flatMap((from) => all.find((one) => one >= from && known.includes(one)) ?? []))
  return {
    whole: { value: number(said.value, 'value.value'), unit: unitOf(said.unit, 'value.unit') ?? refuse('value.unit') }, year: newest, holders,
    years: all.map((one) => ({ year: one, provisional: provisional.includes(one), recounted: recounted.has(one), shares: lines.map(({ shares }) => shares.get(one) ?? null) })),
    incomplete: leftOut.filter((one) => one > newest),
    ranges: each((item, at) => {
      const range = object(item, at)
      return { key: words(range.key, `${at}.key`), from: year(range.from, `${at}.from`), changes: each((sentChange, where): OwnersChange => {
        const change = object(sentChange, where), key = words(change.series, `${where}.series`)
        oneOf('points')(change.unit, `${where}.unit`)
        return holders.some((one) => one.key === key) ? { key, value: number(change.value, `${where}.value`), from: year(change.from, `${where}.from`), to: year(change.to, `${where}.to`) } : refuse(`${where}.series`)
      })(range.changes, `${at}.changes`) }
    })(raw.ranges, 'ranges'),
    sources: sourcesIn(raw.sources, FIGURES),
  }
}
