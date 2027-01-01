import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { reading, unsupportedMoney } from './ask'
import type { Times } from './times'
import { readTimes, type TimesKind } from './times-reader'

/**
 * The falls of shares and the periods of one instrument, in the money of its own line. Null from a backend that does not
 * know the question or the line yet: the two blocks then say what they will show. `title`: what its page calls the block of
 * periods, where that is not the title of its kind.
 */
export const timesOf = cache((kind: TimesKind, id: string, line: string | null = null, title?: string): Promise<Answer<Times | null>> =>
  reading('times', id, line ? `times?line=${encodeURIComponent(line)}` : 'times', (payload) => readTimes(payload, id, kind, title), { none: unsupportedMoney }))
