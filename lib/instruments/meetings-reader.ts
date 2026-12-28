import 'server-only'
import { day, each, flag, number, object, orNull, refuse, words, type Read } from './contract'
import { wayOf, type Did, type Meeting, type Moved, type NoOutcome, type Unvoted } from './meetings'
import { rateName } from './rates-reader'
import { isToCome, type When } from '../when'

/** How the backend speaks of a meeting of a central bank (`meeting` of an event). */

/** A word of a closed list. One that the site does not have yet is `unknown`: it says less, and takes no list away. */
const said = <T extends string>(...known: readonly T[]): Read<T | 'unknown'> => (value, where) => { const word = words(value, where); return known.includes(word as T) ? word as T : 'unknown' }
const DIDS: readonly string[] = ['raised', 'cut', 'unchanged', 'mixed'] satisfies Did[]
const stateIn = said('tentative', 'scheduled', 'held', 'cancelled')
const unvoted: Read<Unvoted> = said('not_published', 'not_held', 'not_known', 'in_the_minutes')
const noOutcome: Read<NoOutcome> = said('not_held', 'not_reached', 'not_proven', 'no_rate')
const count: Read<number> = (value, where) => { const read = number(value, where); return Number.isInteger(read) && read >= 0 ? read : refuse(where) }

const movedIn: Read<Moved> = (value, where) => {
  const raw = object(value, where), before = number(raw.before, `${where}.before`), after = number(raw.after, `${where}.after`), inForce = orNull(day)(raw.inForce, `${where}.inForce`)
  if ((before === after) !== (inForce === null)) refuse(`${where}.inForce`)
  return { rate: rateName({ name: raw.rate, mainFrom: null }, `${where}.rate`).full, before, after, inForce }
}
/** One word for the meeting and a line for each rate it moved, which have to agree. */
const outcomeIn: Read<Meeting['outcome'] | 'unknown'> = (value, where) => {
  const raw = object(value, where), did = words(raw.did, `${where}.did`), rates = each(movedIn)(raw.rates, `${where}.rates`), ways = new Set<Did>(rates.map(wayOf))
  if (!rates.length) refuse(`${where}.rates`)
  if (!DIDS.includes(did)) return 'unknown'
  const fits = did === 'mixed' ? ways.size > 1 && !ways.has('unchanged') : ways.size === 1 && ways.has(did as Did) && (did !== 'unchanged' || rates.length === 1)
  return fits ? { did: did as Did, rates } : refuse(`${where}.did`)
}

/** `whenIn` reads its moment, and is told what an answer without the block says of it here. `today` is the day the page is read on. */
export function meetingIn(value: unknown, where: string, date: string, whenIn: (older: Partial<When>) => When, today: string): Meeting {
  const raw = object(value, where), state = stateIn(raw.state, `${where}.state`)
  const votes = orNull((one, at) => { const cast = object(one, at); return { for: count(cast.for, `${at}.for`), against: count(cast.against, `${at}.against`), absent: orNull(count)(cast.absent, `${at}.absent`) } })(raw.votes, `${where}.votes`)
  const votesMissing = orNull(unvoted)(raw.votesMissing, `${where}.votesMissing`), outcome = orNull(outcomeIn)(raw.outcome, `${where}.outcome`), outcomeMissing = orNull(noOutcome)(raw.outcomeMissing, `${where}.outcomeMissing`)
  if ((votes === null) !== (votesMissing !== null)) refuse(`${where}.votesMissing`)
  if ((outcome === null) !== (outcomeMissing !== null)) refuse(`${where}.outcomeMissing`)
  const when = whenIn({ ...(state === 'held' ? { state: 'out' } : state === 'cancelled' ? { state: null } : {}), dayIs: state === 'tentative' && date >= today ? state : null })
  return {
    date, when, coming: isToCome(when, today), state, votes, votesMissing, startsOn: orNull(day)(raw.startsOn, `${where}.startsOn`), unscheduled: flag(raw.unscheduled, `${where}.unscheduled`),
    against: each((one, at) => { const person = object(one, at); return { name: words(person.name, `${at}.name`), side: words(person.side, `${at}.side`), wanted: orNull(words)(person.wanted, `${at}.wanted`) } })(raw.names, `${where}.names`).flatMap(({ name, side, wanted }) => (side === 'against' ? [{ name, wanted }] : [])),
    namesMissing: orNull(unvoted)(raw.namesMissing, `${where}.namesMissing`),
    ...(outcome === 'unknown' ? { outcome: null, outcomeMissing: 'unknown' } : { outcome, outcomeMissing }),
  }
}
