import type { ReactNode } from 'react'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { tabHref } from '@/lib/research-tabs'

/** One instrument's board: its band, and what each of its tabs draws. */
export type InstrumentBoard = {
  identity: InstrumentIdentity
  /** One page-wide choice in the band (the currency a rate is read against). */
  control?: ReactNode
  /** By tab key, from `lib/instruments/kinds.ts`. A tab left out does not open. */
  tabs: Record<string, () => ReactNode>
}

/** What a file in `app/(app)/qa/instruments/boards/` exports: its instruments, by slug. */
export type InstrumentBoards = Record<string, InstrumentBoard>

/** The address of a board, for links between boards. */
export function boardHref(kind: Exclude<InstrumentKind, 'company'>, slug: string, tab?: string): string {
  const basePath = `/qa/instruments/${kind}/${slug}`
  return tab ? tabHref(INSTRUMENT_KINDS[kind].tabs, basePath, tab) : basePath
}
