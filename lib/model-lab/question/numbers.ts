import { formatFullDay, formatMonth } from '../../format-date'
import { linkValue, wholeOf100 } from '../../instruments/links'
import type { Piece, RowIs, Unit } from './types'

/**
 * How the Lab writes a number that the server sent. It is rounded once, here, and nowhere else:
 * 0.36497 is written 0.36. No other file of a question rounds or adds.
 */
const MINUS = '−'
const PLACES: Readonly<Record<string, number>> = { percent: 2, points: 2, 'points of chance': 1, in_100: 0, link: 2, index: 1, month: 0, times: 0, 'working days': 0, ratio: 2, count: 0, probability: 3 }

export type WrittenUnit = Unit | 'month' | 'times' | 'working days' | 'ratio' | 'count' | 'probability'

const grouped = (digits: string): string => {
  const [whole, part] = digits.split('.')
  const parted = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return part ? `${parted}.${part}` : parted
}

/** The digits alone. A null unit is money whose currency is not known, or in more than one: it has no sign of its own. `signed` writes + too; `places` is for the one list or axis whose lines need more or fewer. */
export function drawn(value: number, unit: WrittenUnit | null, { signed = false, places = (unit === null ? undefined : PLACES[unit]) ?? 2 }: Readonly<{ signed?: boolean; places?: number }> = {}): string {
  // A link has one way of being written on the whole site (`lib/instruments/links.ts`).
  if (unit === 'link' && signed && places === PLACES.link) return linkValue(value)
  // Half goes away from zero, on the number as it was sent and not on its binary neighbour.
  const digits = (Math.round(Number((Math.abs(value) * 10 ** places).toPrecision(12))) / 10 ** places).toFixed(places)
  const zero = Number(digits) === 0
  const sign = zero ? '' : value < 0 ? MINUS : signed ? '+' : ''
  return sign + grouped(digits)
}

const SYMBOL: Readonly<Record<string, string>> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥' }

/** The number with its unit, as it stands alone: `3.31%`, `0.39 points`, `$1.06`. */
export function written(value: number, unit: WrittenUnit | null, options: Readonly<{ signed?: boolean; places?: number }> = {}): string {
  const text = drawn(value, unit, options)
  if (unit === null) return text
  if (unit === 'percent') return `${text}%`
  if (unit === 'points' || unit === 'points of chance' || unit === 'working days') return `${text} ${unit}`
  if (unit === 'month') return `${text} ${text === '1' ? 'month' : 'months'}`
  if (unit in SYMBOL) return /^[+−]/.test(text) ? `${text[0]}${SYMBOL[unit]}${text.slice(1)}` : `${SYMBOL[unit]}${text}`
  if (/^[A-Z]{3}$/.test(unit)) return `${text} ${unit}`
  return text
}

/** A share of 100: whole, and `under 1` for what is not zero and would be written 0. */
export const inHundred = (value: number): string => (value > 0 && value < 1 ? 'under 1' : wholeOf100(value))
export const timesInHundred = (value: number): string => (inHundred(value) === '1' || inHundred(value) === 'under 1' ? 'time in 100' : 'times in 100')

/** An amount of coins to its last decimal, as the run takes it: rounded, a price that changed could read the same. */
export const coinsAmount = (value: number): string => drawn(value, 'ratio', { places: [0, 1, 2].find((places) => Math.abs(value * 10 ** places - Math.round(value * 10 ** places)) < 1e-6) ?? 3 })

export const count = (value: number): string => drawn(value, 'count')

/** A day of a row: the month when each row is a month, else the whole day. */
export const rowDay = (day: string, rowIs: RowIs | null): string => (rowIs === 'month' ? formatMonth(day) : rowIs === 'year' ? day.slice(0, 4) : formatFullDay(day)) ?? day

/** One piece of a sentence of the server, with its number or its day written. */
export function pieceText(piece: Piece): Readonly<{ text: string; strong: boolean }> {
  if ('text' in piece) return { text: piece.text, strong: false }
  if ('day' in piece) return { text: formatFullDay(piece.day) ?? piece.day, strong: false }
  return { text: piece.unit === 'in_100' ? inHundred(piece.number) : written(piece.number, piece.unit), strong: true }
}
export const sentenceText = (pieces: readonly Piece[]): string => pieces.map((p) => pieceText(p).text).join('')

const STEPS = [1, 2, 3, 5, 10] as const
/** The end of a scale with zero in its middle: the next round number that holds both ends. A link is never on a shorter one than 0.3. */
export function scaleEnd(low: number, high: number, unit: Unit | null): number {
  const most = Math.max(Math.abs(low), Math.abs(high), unit === 'link' ? 0.27 : 0) * 1.05 || 1
  const power = 10 ** Math.floor(Math.log10(most))
  return Number((STEPS.find((s) => s * power >= most)! * power).toPrecision(2))
}
