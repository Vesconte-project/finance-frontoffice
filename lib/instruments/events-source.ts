import 'server-only'
import { cache } from 'react'
import { BackendDataError } from '../backend'
import { ready, type Answer } from './answer'
import { ask, later, reading } from './ask'
import type { InstrumentEvents } from './events'
import { readInstrumentEvents } from './events-reader'

/** Reads the events of an instrument: once for a page, however many of its blocks list them. */

const ID = /^[a-z-]+:[a-z0-9]+(-[a-z0-9]+)*$/, DAY = /^\d{4}-\d{2}-\d{2}$/

/** A backend from before a kind of event refuses the word. */
const unsaid = (error: unknown) => error instanceof BackendDataError && error.status === 422
type Sent = { more?: unknown; events?: { date?: unknown }[]; sources?: unknown[] }
/** No instrument has this many times what one answer holds. */
const PARTS = 5
/**
 * Every event, though one answer holds the newest few hundred alone: the older are asked for up to the oldest day that came, which
 * may have come in part. What cannot be had leaves `more` as it was, and the lists say that older ones are left out.
 */
const wholly: typeof ask = async (id, end, context) => {
  let all = await ask(id, end, context) as Sent
  for (let part = 1; part < PARTS && all?.more === true && Array.isArray(all.events); part += 1) {
    const oldest = all.events[0]?.date
    if (typeof oldest !== 'string' || !DAY.test(oldest)) break
    const older = await ask(id, `${end}${end.includes('?') ? '&' : '?'}to=${oldest}`, context).catch(() => null) as Sent | null
    if (!Array.isArray(older?.events) || !(String(older.events[0]?.date) < oldest)) break
    const sources = new Map([...(all.sources ?? []), ...(older.sources ?? [])].map((one) => [JSON.stringify(one), one]))
    all = { ...all, more: older.more, events: [...older.events, ...all.events.filter(({ date }) => date !== oldest)], sources: [...sources.values()] }
  }
  return all
}
const WEEKS_4 = 28 * 86_400_000
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10)
/**
 * `on` is the past day the page is read on. `due` asks for the four weeks from then alone, for a page that lists no other day; `meetings` for the
 * meetings from then on, which also say whether the instrument has any.
 * Null from a backend that does not know the question: the site can be live before it.
 */
export const instrumentEvents = cache(async (id: string, on: string | null, which: 'all' | 'due' | 'meetings' = 'all'): Promise<Answer<InstrumentEvents | null>> => {
  if (!ID.test(id) || (on !== null && !DAY.test(on))) return ready(null)
  const from = on ?? dayOf(Date.now())
  const query = [...(which === 'due' ? [`from=${from}&to=${dayOf(Date.parse(from) + WEEKS_4)}`] : which === 'meetings' ? [`kind=meeting&from=${from}`] : []), ...(on ? [`known_on=${on}`] : [])].join('&')
  const came = await reading('events', id, query ? `events?${query}` : 'events', readInstrumentEvents, which === 'all' ? { asks: wholly } : which === 'meetings' ? { none: unsaid } : {})
  return on && came.state === 'ready' && came.data === null ? { state: 'unkept', day: on } : came
})

/** How long a list waits for its auctions, once it is asked for: then it is drawn without them, and says so, and they do not come into it under the reader's eyes. */
const AUCTIONS_MS = 2_500
/**
 * The auctions of a government's bonds from a day on: the backend sends them only by name, as they would push the other events out of
 * an answer. Null from a backend that does not know the word.
 */
export const instrumentAuctions = cache(async (id: string, on: string | null, from: string): Promise<Answer<InstrumentEvents | null>> => {
  if (!ID.test(id) || !DAY.test(from) || (on !== null && !DAY.test(on))) return ready(null)
  let unknown = false
  const asked = reading('events', id, `events?kind=auction&from=${from}${on ? `&known_on=${on}` : ''}`, readInstrumentEvents, { none: (error) => (unknown = unsaid(error)) })
    .then((came): Answer<InstrumentEvents | null> => (on && !unknown && came.state === 'ready' && came.data === null ? { state: 'unkept', day: on } : came))
  return Promise.race([asked, later(AUCTIONS_MS).then((): Answer<never> => ({ state: 'failed' }))])
})

/** How long a page that has all else waits for them before it is laid out. */
const SETTLE_MS = 200
/** The answer when it is here as the page is laid out: a place for what will never come is then not on it. Null while it is on its way. */
export const inHand = <T,>(answer: Promise<T>): Promise<T | null> => Promise.race([answer, later(SETTLE_MS).then(() => null)])
