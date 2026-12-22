import type { InstrumentKind } from '@/lib/instruments/kinds'
import type { InstrumentBoard, InstrumentBoards } from '@/lib/qa/instruments/board'
import commodity from './commodity'
import country from './country'
import currency from './currency'
import fund from './fund'
import macro from './macro'
import yields from './yields'

/**
 * Every board, by kind. Each kind has one file here that its page owns and rewrites;
 * this list and the route never change.
 */
export const BOARDS: Record<Exclude<InstrumentKind, 'company'>, InstrumentBoards> = { fund, country, currency, commodity, macro, yields }

export function findBoard(kind: string, slug: string): InstrumentBoard | null {
  const boards = Object.hasOwn(BOARDS, kind) ? BOARDS[kind as keyof typeof BOARDS] : {}
  return Object.hasOwn(boards, slug) ? boards[slug] : null
}
