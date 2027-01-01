import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { reading, unsupportedMoney } from './ask'
import type { Times } from './times'
import { readTimes } from './times-reader'
import type { InstrumentKind } from './kinds'

/**
 * The falls of shares and the periods of one instrument, in the money of its own line. Null from a backend that does not
 * know the question or the line yet: the two blocks then say what they will show.
 */
export const timesOf = cache((kind: InstrumentKind, id: string, line: string | null = null): Promise<Answer<Times | null>> =>
  reading('times', id, line ? `times?line=${encodeURIComponent(line)}` : 'times', (payload) => readTimes(payload, id, kind), { none: unsupportedMoney }))
