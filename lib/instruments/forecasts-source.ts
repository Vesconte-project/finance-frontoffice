import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { later, reading } from './ask'
import { areHeld, type InstrumentForecasts } from './forecasts'
import { readInstrumentForecasts } from './forecasts-reader'

/** Reads the forecasts of an instrument: one request for a page, however many of its blocks draw them. */

const ID = /^[a-z-]+:[a-z0-9]+(-[a-z0-9]+)*$/, DAY = /^\d{4}-\d{2}-\d{2}$/

/** `on` is the past day the page is read on. Null from a backend that does not know the question: the site can be live before it. */
export const instrumentForecasts = cache(async (id: string, on: string | null): Promise<Answer<InstrumentForecasts | null>> => {
  if (!ID.test(id) || (on !== null && !DAY.test(on))) return ready(null)
  const came = await reading('forecasts', id, on ? `forecasts?known_on=${on}` : 'forecasts', readInstrumentForecasts)
  return on && came.state === 'ready' && came.data === null ? { state: 'unkept', day: on } : came
})

/** Whether the page has a tab for them, which is an answer of today. The tab is there when they do not load. */
export const hasForecasts = async (id: string): Promise<boolean> => { const came = await instrumentForecasts(id, null); return came.state !== 'ready' || areHeld(came.data) }

const SETTLE_MS = 200
/** The answer when it is here as the page is laid out. Null while it is on its way. */
export const inHand = <T,>(answer: Promise<T>): Promise<T | null> => Promise.race([answer, later(SETTLE_MS).then(() => null)])
