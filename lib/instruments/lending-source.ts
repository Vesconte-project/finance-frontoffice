import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { reading } from './ask'
import type { Lending } from './lending'
import { readLending } from './lending-reader'

/** What banks said of their loans to companies. Null without figures, from a backend that does not know the line, and when it does not load: its place then waits. */
export const lendingStandards = cache(async (id: string): Promise<Answer<Lending | null>> => {
  const came = await reading('credit', id, 'study?line=lending_standards', readLending)
  return came.state === 'failed' || came.state === 'refused' ? ready(null) : came
})
