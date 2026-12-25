import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { later, reading } from './ask'
import type { InstrumentEvents } from './events'
import { readInstrumentEvents } from './events-reader'

/** Reads the events of an instrument: one request for a page, however many of its blocks list them. */

const ID = /^[a-z-]+:[a-z0-9]+(-[a-z0-9]+)*$/, DAY = /^\d{4}-\d{2}-\d{2}$/

const WEEKS_4 = 28 * 86_400_000
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10)
/**
 * `on` is the past day the page is read on. `due` asks for the reports of the four weeks from then alone, for a page that lists no others.
 * Null from a backend that does not know the question: the site can be live before it.
 */
export const instrumentEvents = cache(async (id: string, on: string | null, which: 'all' | 'due' = 'all'): Promise<Answer<InstrumentEvents | null>> => {
  if (!ID.test(id) || (on !== null && !DAY.test(on))) return ready(null)
  const from = on ?? dayOf(Date.now())
  const query = [...(which === 'due' ? [`kind=release&from=${from}&to=${dayOf(Date.parse(from) + WEEKS_4)}`] : []), ...(on ? [`known_on=${on}`] : [])].join('&')
  const came = await reading('events', id, query ? `events?${query}` : 'events', readInstrumentEvents)
  return on && came.state === 'ready' && came.data === null ? { state: 'unkept', day: on } : came
})

/** How long a page that has all else waits for them before it is laid out. */
const SETTLE_MS = 200
/** The answer when it is here as the page is laid out: a place for what will never come is then not on it. Null while it is on its way. */
export const inHand = <T,>(answer: Promise<T>): Promise<T | null> => Promise.race([answer, later(SETTLE_MS).then(() => null)])
