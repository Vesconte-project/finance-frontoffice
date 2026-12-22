import type { InstrumentKind } from '@/lib/instruments/kinds'
import type { InstrumentBoard, InstrumentBoards } from '@/lib/qa/instruments/board'
import centralBank from './central-bank'
import commodity from './commodity'
import country from './country'
import credit from './credit'
import crypto from './crypto'
import currency from './currency'
import fund from './fund'
import equityIndex from './equity-index'
import macro from './macro'
import yields from './yields'

/**
 * Every board, by kind. Each kind has one file here that its page owns and rewrites;
 * this list and the route never change.
 */
export const BOARDS: Record<Exclude<InstrumentKind, 'company'>, InstrumentBoards> = {
  fund, index: equityIndex, country, currency, commodity, crypto, macro, 'central-bank': centralBank, yields, credit,
}

export function findBoard(kind: string, slug: string): InstrumentBoard | null {
  const boards = Object.hasOwn(BOARDS, kind) ? BOARDS[kind as keyof typeof BOARDS] : {}
  return Object.hasOwn(boards, slug) ? boards[slug] : null
}
