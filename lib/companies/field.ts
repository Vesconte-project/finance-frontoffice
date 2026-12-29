/**
 * Every company as one dot: by letter first, then in the reader's order, with those that miss a
 * figure after a gap. Pure geometry; `components/companies/DotField.tsx` draws it.
 */
export type Dot = readonly [x: number, y: number, radius: number]
export type FieldSeats = { dots: readonly Dot[]; height: number }

export const LETTER_LINE = 24
const LETTER_ROOM = 22
const LETTER_PITCH = 6
const LETTER_DOT = 1.8
/** In the order, on a computer, the dots fill columns of this many. */
const COLUMN = 25
const LARGEST_PITCH = 7.6
const DOT = 0.3
/** Between the order and the companies without a position, in dots. */
const BREAK = 0.7

/** The letters the list has, in its order. */
export const lettersOf = (names: readonly string[]) => [...new Set(names.map(initialOf))]
export const initialOf = (name: string) => name.charAt(0).toUpperCase()

/** A to Z, a line of the field for each letter. */
export function seatsByLetter(names: readonly string[], width: number): FieldSeats {
  const letters = lettersOf(names)
  const perLine = Math.max(1, Math.floor((width - LETTER_ROOM) / LETTER_PITCH))
  const counts = new Map<string, number>()
  for (const name of names) counts.set(initialOf(name), (counts.get(initialOf(name)) ?? 0) + 1)
  const seen = new Map<string, number>()
  const dots = names.map((name): Dot => {
    const letter = initialOf(name)
    const turn = seen.get(letter) ?? 0
    seen.set(letter, turn + 1)
    const lines = Math.ceil(counts.get(letter)! / perLine)
    return [
      LETTER_ROOM + ((turn % perLine) + 0.5) * LETTER_PITCH,
      letters.indexOf(letter) * LETTER_LINE + LETTER_LINE / 2 + (Math.floor(turn / perLine) - (lines - 1) / 2) * LETTER_PITCH,
      LETTER_DOT,
    ]
  })
  return { dots, height: letters.length * LETTER_LINE }
}

/** In columns, top to bottom: the order first, then the companies without a position. */
export function seatsInColumns(order: readonly number[], rest: readonly number[], width: number): FieldSeats {
  const first = Math.ceil(order.length / COLUMN)
  const last = Math.ceil(rest.length / COLUMN)
  const pitch = Math.min(LARGEST_PITCH, width / (first + last + (last ? BREAK : 0)))
  const dots: Dot[] = []
  const seat = (from: number) => (company: number, turn: number) => {
    dots[company] = [(from + Math.floor(turn / COLUMN) + 0.5) * pitch, ((turn % COLUMN) + 0.5) * pitch, pitch * DOT]
  }
  order.forEach(seat(0))
  rest.forEach(seat(first + BREAK))
  return { dots, height: COLUMN * pitch }
}

/** In lines, left to right, across the width of a small screen. */
export function seatsInLines(order: readonly number[], rest: readonly number[], width: number, room: number): FieldSeats {
  const perLine = Math.max(1, Math.floor(width / room))
  const pitch = width / perLine
  const first = Math.ceil(order.length / perLine)
  const gap = rest.length ? BREAK : 0
  const dots: Dot[] = []
  const seat = (from: number) => (company: number, turn: number) => {
    dots[company] = [((turn % perLine) + 0.5) * pitch, (from + Math.floor(turn / perLine) + 0.5) * pitch, pitch * DOT]
  }
  order.forEach(seat(0))
  rest.forEach(seat(first + gap))
  return { dots, height: (first + gap + Math.ceil(rest.length / perLine)) * pitch }
}
