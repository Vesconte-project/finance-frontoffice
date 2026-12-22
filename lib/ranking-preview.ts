/**
 * A ranking that does not exist: the rows drawn, blurred, behind a locked ranking's prompt
 * (`PromptPanel` `overlay`, `docs/design/design-system.md`, "States").
 *
 * Everything here is made up from a fixed seed, in the browser. This module reads nothing,
 * imports no ranking module and never sees a real name, order, score or count, so a reader
 * who edits the page's JavaScript or removes the blur finds Latin placeholder words and
 * symbols no exchange can list: every symbol carries a middle dot (`·`), which no ticker
 * format uses. The real rows above a reader's cut are never requested for that reader
 * (`lib/picks-resolution.ts`), and the number of rows drawn here is fixed, so it says
 * nothing about the real ranking either.
 */

export type PreviewPart = { label: string; score: number }

export type PreviewRow = {
  rank: number
  symbol: string
  name: string
  meta: string
  parts: PreviewPart[]
  score: number
}

/** Always this many rows, whatever the ranking behind the gate holds. */
export const PREVIEW_ROW_COUNT = 12

/** The middle dot that makes every symbol impossible as a real ticker. */
export const PREVIEW_SYMBOL_MARK = '·'

/** Two letters, the mark, two letters: "QX·RZ". */
export const PREVIEW_SYMBOL_PATTERN = /^[A-Z]{2}·[A-Z]{2}$/

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'
const NAMES = [
  'Lorem ipsum',
  'Dolor sit amet',
  'Consectetur',
  'Adipiscing elit',
  'Sed do eiusmod',
  'Tempor incididunt',
  'Labore et dolore',
  'Magna aliqua',
] as const
const METAS = ['Ut enim minim', 'Quis nostrud', 'Exercitation', 'Ullamco laboris', 'Nisi ut aliquip', 'Commodo'] as const
const PART_LABELS = ['Lorem', 'Ipsum', 'Dolor'] as const

/** FNV-1a: a string seed to 32 bits. */
function hash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193)
  }
  return value >>> 0
}

/** mulberry32: small, fast and the same in every browser for the same seed. */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function between(next: () => number, low: number, high: number): number {
  return Math.round(low + next() * (high - low))
}

function pick<T>(next: () => number, items: readonly T[]): T {
  return items[Math.floor(next() * items.length) % items.length]!
}

/** Fisher–Yates on a copy: the same order for the same draws in every engine. */
function shuffled<T>(next: () => number, items: readonly T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1))
    ;[copy[index], copy[other]] = [copy[other]!, copy[index]!]
  }
  return copy
}

function symbol(next: () => number): string {
  const letter = () => pick(next, LETTERS.split(''))
  return `${letter()}${letter()}${PREVIEW_SYMBOL_MARK}${letter()}${letter()}`
}

/**
 * The same rows for the same seed, every time: a ranking's label ("Long term") keeps
 * each ranking's picture distinct without reading anything.
 */
export function previewRows(seed: string): PreviewRow[] {
  const next = random(hash(`vesconte-locked-preview:${seed}`))
  const names = shuffled(next, NAMES)
  const scores = Array.from({ length: PREVIEW_ROW_COUNT }, () => between(next, 46, 91)).sort((a, b) => b - a)
  return scores.map((score, index) => ({
    rank: index + 1,
    symbol: symbol(next),
    name: names[index % names.length]!,
    meta: pick(next, METAS),
    parts: PART_LABELS.map((label) => ({ label, score: between(next, 18, 96) })),
    score,
  }))
}
