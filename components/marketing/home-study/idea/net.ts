/* A net of 650 knots, one for each company measured: 25 rows of 26. Eighteen of them are tied to nothing. Only that count
   is a figure. Where a knot sits, and which knots are its neighbours, comes from the formulas below and measures nothing. */

const COLUMNS = 26
const ROWS = 25
const STEP = 1000 / (COLUMNS + 0.5)
const RISE = STEP * 0.866

/** The eighteen, scattered: column, row and, for the three the page names, who it is. */
const ALONE: readonly (readonly [number, number, string?])[] = [
  [1, 2], [23, 2], [9, 3], [15, 6], [10, 8, 'Apple'], [21, 8, 'Rivian'], [6, 10], [1, 11], [16, 11],
  [23, 13], [10, 15], [14, 15], [19, 16], [1, 18], [7, 18, 'Electronic Arts'], [11, 20], [17, 21], [21, 21],
]

type Point = readonly [number, number]

const alone = new Set(ALONE.map(([column, row]) => row * COLUMNS + column))
const isAlone = (column: number, row: number) => alone.has(row * COLUMNS + column)

/** An even grid bent by a few slow waves: the rows sag and lean a little, as a net does. */
function hang(column: number, row: number): Point {
  const x = (column + (row % 2 ? 1 : 0.5)) * STEP
  const y = (row + 0.6) * RISE
  return [
    x + 10 * Math.sin(y / 118 + 0.6) + 5 * Math.sin((x + y) / 71),
    y + 13 * Math.sin(x / 158 + 0.4) + 5 * Math.sin((x - y) / 83),
  ]
}

const gaps = ALONE.map(([column, row]) => hang(column, row))

/** The knots around a gap stand back from it a little. */
function place(column: number, row: number): Point {
  let [x, y] = hang(column, row)
  if (isAlone(column, row)) return [x, y]
  for (const [gapX, gapY] of gaps) {
    const away = Math.hypot(x - gapX, y - gapY)
    if (away > STEP * 2.2) continue
    const push = STEP * 0.17 * Math.min(1, 2.2 - away / STEP)
    x += ((x - gapX) / away) * push
    y += ((y - gapY) / away) * push
  }
  return [x, y]
}

const write = ([x, y]: Point) => `${Math.round(x)} ${Math.round(y)}`

/** The next knot along each of the net's three directions. */
const DIRECTIONS = [
  (column: number, row: number): Point => [column + 1, row],
  (column: number, row: number): Point => [column + (row % 2), row + 1],
  (column: number, row: number): Point => [column - 1 + (row % 2), row + 1],
]

const inside = ([column, row]: Point) => column >= 0 && column < COLUMNS && row >= 0 && row < ROWS

function strands() {
  let path = ''
  for (const next of DIRECTIONS) {
    const walked = new Set<number>()
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        let knot: Point = [column, row]
        let open = false
        while (inside(knot) && !walked.has(knot[1] * COLUMNS + knot[0])) {
          walked.add(knot[1] * COLUMNS + knot[0])
          if (isAlone(knot[0], knot[1])) open = false
          else {
            path += `${open ? 'L' : 'M'}${write(place(knot[0], knot[1]))}`
            open = true
          }
          knot = next(knot[0], knot[1])
        }
      }
    }
  }
  return path
}

function knots() {
  let path = ''
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) if (!isAlone(column, row)) path += `M${write(place(column, row))}h0`
  }
  return path
}

/** Along the net's edge, so what lies behind it does not show through. */
function edge() {
  const columns = Array.from({ length: COLUMNS }, (_, column) => column)
  const rows = Array.from({ length: ROWS }, (_, row) => row)
  const around: Point[] = [
    ...columns.map((column): Point => [column, 0]),
    ...rows.map((row): Point => [COLUMNS - 1, row]),
    ...columns.map((column): Point => [COLUMNS - 1 - column, ROWS - 1]),
    ...rows.map((row): Point => [0, ROWS - 1 - row]),
  ]
  return `M${around.map(([column, row]) => write(place(column, row))).join('L')}Z`
}

export const NET = {
  width: 1000,
  height: Math.round((ROWS + 0.4) * RISE),
  edge: edge(),
  strands: strands(),
  knots: knots(),
  /** Each of the eighteen, with the six strands it lets go of, drawn from the neighbour that keeps them. */
  alone: ALONE.map(([column, row, name]) => {
    const [x, y] = place(column, row)
    const lean = row % 2
    const neighbours: Point[] = [
      [column - 1, row], [column + 1, row],
      [column - 1 + lean, row - 1], [column + lean, row - 1],
      [column - 1 + lean, row + 1], [column + lean, row + 1],
    ]
    return {
      name,
      x: Math.round(x),
      y: Math.round(y),
      strands: neighbours.map(([c, r]) => place(c, r).map(Math.round) as unknown as Point),
    }
  }),
}
