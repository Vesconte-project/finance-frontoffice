import type { ReactNode } from 'react'
import { INSTRUMENT_KINDS, type InstrumentKind } from '../../instruments/kinds'
import type { InstrumentIdentity } from '../../instruments/view'
import { tabHref } from '../../research-tabs'
import type { ViewParam } from '../../view-params'

/** One instrument's board: its band, and what each of its tabs draws. */
export type InstrumentBoard = {
  identity: InstrumentIdentity
  /** One page-wide choice in the band (the currency a rate is read against). */
  control?: ReactNode
  /** By tab key, from `lib/instruments/kinds.ts`. A tab left out does not open. */
  tabs: Record<string, (view: BoardView) => ReactNode>
}

/** The page-wide choices in the address, for a board whose figures change with them. Read one with `viewValue`. */
export type BoardView = Readonly<Partial<Record<ViewParam, string>>>

/** What a file in `app/(app)/qa/instruments/boards/` exports: its instruments, by slug. */
export type InstrumentBoards = Record<string, InstrumentBoard>

/** The boards that open, by kind. tests/instrument-world.test.ts holds this list to the boards that exist. */
export const OPEN_BOARDS: Record<Exclude<InstrumentKind, 'company'>, readonly string[]> = {
  fund: ['qawld', 'qabnd'], index: ['sp-500'], country: ['portugal', 'japan'], currency: ['euro'], commodity: ['crude-oil', 'gold', 'wheat'], crypto: ['bitcoin'],
  macro: ['us-inflation'], 'central-bank': ['federal-reserve'], yields: ['united-states'], credit: ['united-states'],
}

/** The address of a board, for links between boards. Undefined for one that does not exist: its name is then plain text. */
export function boardHref(kind: Exclude<InstrumentKind, 'company'>, slug: string, tab?: string): string | undefined {
  if (!OPEN_BOARDS[kind].includes(slug)) return undefined
  const basePath = `/qa/instruments/${kind}/${slug}`
  return tab ? tabHref(INSTRUMENT_KINDS[kind].tabs, basePath, tab) : basePath
}
