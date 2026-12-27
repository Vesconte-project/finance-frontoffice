import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { reading } from './ask'
import type { Chances } from './probabilities'
import { readProbabilities } from './probabilities-reader'

/** Reads the chances a survey gives to a bank's rate. Its place waits for as long as there is nothing to draw in it, whatever the reason. */

const ID = /^[a-z-]+:[a-z0-9]+(-[a-z0-9]+)*$/, DAY = /^\d{4}-\d{2}-\d{2}$/
const asked = cache((id: string, end: string): Promise<Answer<Chances | null>> => reading('probabilities', id, end, readProbabilities))

/** `on` is the past day the page is read on. Null without a survey, from a backend that does not know the question, and when it does not load. */
export const rateProbabilities = cache(async (id: string, on: string | null): Promise<Answer<Chances | null>> => {
  if (!ID.test(id) || (on !== null && !DAY.test(on))) return ready(null)
  const came = await asked(id, on ? `probabilities?known_on=${on}` : 'probabilities')
  if (came.state === 'failed' || came.state === 'refused') return ready(null)
  // A day before the first is told from a backend without the question by what it has today.
  const kept = on && came.state === 'ready' && came.data === null ? await asked(id, 'probabilities') : null
  return on && kept?.state === 'ready' && kept.data ? { state: 'unkept', day: on } : came
})
