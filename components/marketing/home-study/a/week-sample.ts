import { PICK_READING_CONTENT, type PickReadingKey } from '@/lib/picks-content'
import type { BoardRow } from '@/lib/ranking-board'

/*
 * A made-up week: the ranking's first places, and twelve months of prices to read which companies
 * move together. No company here exists; the names are those of `lib/qa/ranking-sample.ts`. The
 * page marks both panels "Sample". Every score is the weighted mean of its parts, and every order
 * is worked out from what the row draws, so the sample adds up the way the real one does.
 */
export const WEEK = '2026-12-18'

/** Name, then how much each company follows the market, the carriers, the makers and the steady sellers. */
const COMPANIES: Record<string, readonly [name: string, ...follows: number[]]> = {
  QAA: ['Northgate Foods', 0.4, 0, 0, 1.3],
  QAB: ['Alder Rail', 0.7, 1.1, 0.4, 0],
  QAD: ['Copperline Energy', 0.6, 0.3, 1, 0],
  QAE: ['Halden Water', 0.3, 0, 0, 1.1],
  QAH: ['Tamar Shipping', 0.6, 1.3, 0.3, 0],
  QAI: ['Ostrava Steel', 0.7, 0.2, 1.3, 0],
  QAK: ['Harrow Insurance', 0.8, 0, 0, 0.7],
  QAN: ['Vale Orchard', 0.3, 0, 0.2, 1],
  QAO: ['Kestrel Air', 0.8, 1.2, 0, 0],
  QAR: ['Meridian Glass', 0.7, 0, 1.1, 0.2],
  QAV: ['Brightwell Health', 0.4, 0, 0, 0.8],
  QAY: ['Lindqvist Paper', 0.5, 0.3, 0.9, 0.4],
}

export const nameOf = (symbol: string): string => COMPANIES[symbol][0]

const PLACES: Record<PickReadingKey, readonly (readonly [symbol: string, ...parts: number[]])[]> = {
  longTerm: [['QAA', 97, 79, 86], ['QAH', 78, 92, 86], ['QAO', 91, 70, 88], ['QAV', 74, 95, 71], ['QAD', 86, 64, 89]],
  income: [['QAE', 88, 94, 97], ['QAK', 91, 86, 92], ['QAA', 79, 93, 90], ['QAY', 95, 78, 81], ['QAN', 92, 71, 84]],
  shortTerm: [['QAI', 96, 88, 91], ['QAO', 90, 93, 78], ['QAB', 87, 84, 93], ['QAR', 82, 91, 76], ['QAH', 85, 72, 88]],
}

/** The first places of a ranking, best first. A ranking without fixed weights counts its parts equally. */
export function rankingOf(reading: PickReadingKey): BoardRow[] {
  const weights = PICK_READING_CONTENT[reading].measures.map(({ weight }) => (weight ? Number.parseFloat(weight) : 100 / 3))
  return PLACES[reading]
    .map(([symbol, ...parts]) => ({ symbol, name: nameOf(symbol), parts, score: Math.round(parts.reduce((sum, part, index) => sum + part * weights[index], 0) / 100) }))
    .sort((a, b) => b.score - a.score)
}

/* ---- Twelve months, week by week ---- */

const WEEKS = 52
const SYMBOLS = Object.keys(COMPANIES)

/** Repeatable steps around zero, the same on the server and in every browser. */
function steps(seed: number): number[] {
  let state = seed
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  return Array.from({ length: WEEKS }, () => next() + next() + next() + next() - 2)
}

// The seeds are picked: the short term's first places do rise, and the last ties are looser to the eye than the first.
const FORCES = [6286, 6614, 3476, 1997].map(steps)
const MOVES = Object.fromEntries(SYMBOLS.map((symbol, index) => {
  const own = steps(1414 + index * 613)
  const follows = COMPANIES[symbol].slice(1) as number[]
  return [symbol, own.map((step, week) => 0.05 + step * 0.6 + follows.reduce((sum, much, force) => sum + much * FORCES[force][week], 0))]
}))

/** How alike two companies' weeks were, from -1 to 1. */
function alike(a: string, b: string): number {
  const [x, y] = [MOVES[a], MOVES[b]].map((moves) => {
    const mean = moves.reduce((sum, move) => sum + move, 0) / WEEKS
    return moves.map((move) => move - mean)
  })
  const dot = (p: number[], q: number[]) => p.reduce((sum, value, week) => sum + value * q[week], 0)
  return dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y))
}

/** A company's twelve months, from its lowest close (0) to its highest (1). */
export function yearOf(symbol: string): number[] {
  let level = 0
  const closes = [0, ...MOVES[symbol].map((move) => (level += move))]
  const low = Math.min(...closes), high = Math.max(...closes)
  return closes.map((close) => (close - low) / (high - low))
}

/** The companies whose weeks were most like this one's, strongest first. */
export function tiesOf(symbol: string, count: number): string[] {
  return SYMBOLS.filter((other) => other !== symbol)
    .map((other) => ({ other, tie: alike(symbol, other) }))
    .sort((a, b) => b.tie - a.tie)
    .slice(0, count)
    .map(({ other }) => other)
}
