import { wrappedLines, type Rect } from '@/lib/instruments/parts'
import { SALES_BY_SECTOR, type SalesCompany } from '../companies-by-sales'

/**
 * Where each company stands on the sales map, worked out once on the server. There is one drawing
 * for each range of page widths. Sectors stand in bands and a band is as tall as its sales, so a
 * tile's area is its sales on one scale for the whole drawing. A drawing keeps only the companies
 * whose tile has room for a name and a figure.
 */

/** Its filed "revenue" leaves out interest income, so it is not the company's sales. */
const LEFT_OUT = new Set(['AXP'])

/** What a tile writes where the whole name has no room: a shorter name in everyday use. */
const SHORT: Record<string, string> = {
  'Berkshire Hathaway': 'Berkshire',
  'Cardinal Health': 'Cardinal',
  'ConocoPhillips': 'Conoco',
  'CVS Health': 'CVS',
  'GE Aerospace': 'GE',
  'General Motors': 'GM',
  'Johnson & Johnson': 'J&J',
  'JPMorgan Chase': 'JPMorgan',
  'Lockheed Martin': 'Lockheed',
  'Marathon Petroleum': 'Marathon',
  'Procter & Gamble': 'P&G',
  'T-Mobile US': 'T-Mobile',
}

type Drawing = {
  /** The narrowest the drawing gets; names are fitted to it. */
  width: number
  height: number
  /** The smallest sales a company is drawn with, USD billions. */
  from: number
  /** Page between two sectors. */
  between: number
  bands: readonly (readonly string[])[]
}

/** The names everyone knows come first. The stylesheet shows each drawing at its own page widths. */
export const DRAWINGS = {
  wide: {
    width: 1232, height: 815, from: 45, between: 14,
    bands: [['Shops and consumer', 'Technology', 'Media and telecoms'], ['Health', 'Finance', 'Industry', 'Energy']],
  },
  medium: {
    width: 720, height: 1090, from: 74, between: 14,
    bands: [['Shops and consumer', 'Technology'], ['Media and telecoms', 'Health'], ['Finance', 'Industry', 'Energy']],
  },
  phone: {
    width: 320, height: 995, from: 140, between: 12,
    bands: [['Shops and consumer'], ['Technology'], ['Media and telecoms'], ['Health'], ['Finance'], ['Industry', 'Energy']],
  },
} as const satisfies Record<string, Drawing>
export type DrawingName = keyof typeof DRAWINGS

/** Page left between two tiles. Every box here carries it on its right and at its foot. */
const GAP = 3
/** The room of a sector's name over its tiles, and the page under a band. */
const HEAD = 28
const UNDER = 18

export const billions = (value: number) => `$${Math.round(value)}B`

/** Advance widths of Plex Sans Medium, in hundredths of the type size. */
const ADVANCE: Record<string, number> = {
  A: 66, B: 66, C: 63, D: 68, E: 59, F: 57, G: 70, H: 71, I: 42, J: 53, K: 66, L: 51, M: 81, N: 71, O: 71, P: 63, Q: 71, R: 65, S: 60, T: 58, U: 69, V: 63, W: 93, X: 64, Y: 62, Z: 59,
  a: 55, b: 59, c: 51, d: 59, e: 56, f: 34, g: 54, h: 58, i: 26, j: 26, k: 55, l: 28, m: 88, n: 58, o: 56, p: 59, q: 59, r: 38, s: 49, t: 36, u: 58, v: 51, w: 80, x: 53, y: 51, z: 49, '&': 71, '-': 40, '’': 28,
}
const advance = (text: string, size: number) => ([...text].reduce((sum, letter) => sum + (ADVANCE[letter] ?? 60), 0) * size) / 100

/** Type sizes in pixels, and the tile area each starts from. */
const STEPS = [
  { name: 23, figure: 17, from: 32_000 },
  { name: 17, figure: 14, from: 11_500 },
  { name: 14, figure: 13, from: 5_600 },
  { name: 13, figure: 12, from: 0 },
  { name: 12, figure: 12, from: 0 },
] as const
/** As in the stylesheet: the line's height, and one inset for every tile, whatever its size. */
const LINE = 1.2, INSET = { x: 8, y: 7 }

/** `lines` is one or two; a name on one line is never broken, not even at its hyphen. */
export type Label = { text: string; lines: number; name: number; figure: number }

function labelOf({ name, sales }: SalesCompany, width: number, height: number): Label | null {
  const room = width - INSET.x * 2, tall = height - INSET.y * 2
  for (const text of name in SHORT ? [name, SHORT[name]] : [name]) {
    for (const step of STEPS) {
      if (width * height < step.from) continue
      if (Math.max(...text.split(' ').map((word) => advance(word, step.name)), billions(sales).length * step.figure * 0.6) > room) continue
      const whole = advance(text, step.name)
      // Words break where the browser breaks them; the ratio turns pixels into letters of this name.
      const lines = whole <= room ? 1 : wrappedLines(text, Math.floor((room / whole) * text.length))
      if (lines <= 2 && lines * step.name * LINE + 1 + step.figure * LINE <= tall) return { text, lines, name: step.name, figure: step.figure }
    }
  }
  return null
}

export type Tile = { company: SalesCompany; box: Rect; label: Label | null }
export type SectorPlace = { name: string; box: Rect; tiles: readonly Tile[] }

/** How many tiles a row may hold, and how many unfinished layouts are carried on from each company. */
const ROW = 6, KEPT = 240
type Layout = { left: Rect; tiles: readonly Tile[]; cost: number }

/**
 * Tiles in rows along either side of the box, largest first, as `squarify` lays them; but of the
 * layouts tried, the one that leaves no tile without its name and figure, and then the squarest.
 */
function pack(companies: readonly SalesCompany[], box: Rect): readonly Tile[] {
  const perBillion = (box.width * box.height) / companies.reduce((sum, { sales }) => sum + sales, 0)
  const from: Layout[][] = companies.map(() => [])
  let best: Layout | null = null
  from[0].push({ left: box, tiles: [], cost: 0 })
  from.forEach((layouts, start) => {
    for (const { left, tiles, cost } of layouts.sort((a, b) => a.cost - b.cost).slice(0, KEPT)) {
      for (const stacked of [true, false]) {
        for (let end = start + 1; end <= Math.min(companies.length, start + ROW); end += 1) {
          const row = companies.slice(start, end)
          const side = stacked ? left.height : left.width
          const deep = (row.reduce((sum, { sales }) => sum + sales, 0) * perBillion) / side
          let along = 0, added = cost
          const placed = row.map((company) => {
            const long = (company.sales * perBillion) / deep
            const tile = stacked
              ? { x: left.x, y: left.y + along, width: deep, height: long }
              : { x: left.x + along, y: left.y, width: long, height: deep }
            const label = labelOf(company, tile.width - GAP, tile.height - GAP)
            along += long
            // A little wider than tall suits a name best, and the large tiles are the ones the eye compares.
            added += Math.log(tile.width / tile.height / 1.2) ** 2 * (0.5 + (12 * company.sales * perBillion) / (box.width * box.height)) + (label ? (label.text === company.name ? 0 : 0.6) : 1000)
            return { company, box: tile, label }
          })
          const rest = stacked
            ? { ...left, x: left.x + deep, width: left.width - deep }
            : { ...left, y: left.y + deep, height: left.height - deep }
          const layout = { left: rest, tiles: [...tiles, ...placed], cost: added }
          if (end < companies.length) from[end].push(layout)
          else if (!best || added < best.cost) best = layout
        }
      }
    }
  })
  return best!.tiles
}

const companiesOf = (sector: string, from: number) =>
  SALES_BY_SECTOR.find(({ name }) => name === sector)!.companies.filter(({ ticker, sales }) => sales >= from && !LEFT_OUT.has(ticker))

/** Boxes are in per cent of the drawing's width and in pixels of its height. */
function drawMap(drawing: DrawingName): readonly SectorPlace[] {
  const { height, from, between, bands }: Drawing = DRAWINGS[drawing]
  const width = DRAWINGS[drawing].width + GAP
  const rows = bands.map((band) => band.map((name) => {
    const companies = companiesOf(name, from)
    return { name, companies, sales: companies.reduce((sum, { sales }) => sum + sales, 0) }
  }))
  // Billions per pixel of width in each band; a band as tall as its share gives every tile the same area per dollar.
  const shares = rows.map((row) => row.reduce((sum, { sales }) => sum + sales, 0) / (width - between * (row.length - 1)))
  const unit = (height + GAP - HEAD * rows.length - UNDER * (rows.length - 1)) / shares.reduce((sum, share) => sum + share, 0)
  const across = (value: number) => (value / width) * 100
  let y = 0
  return rows.flatMap((row, index) => {
    const high = shares[index] * unit, top = y
    y += HEAD + high + UNDER
    let x = 0
    return row.map(({ name, companies, sales }) => {
      const wide = sales / shares[index], left = x
      x += wide + between
      return {
        name,
        box: { x: across(left), y: top, width: across(wide), height: HEAD },
        tiles: pack(companies, { x: left, y: top + HEAD, width: wide, height: high })
          .map((tile) => ({ ...tile, box: { ...tile.box, x: across(tile.box.x), width: across(tile.box.width) } })),
      }
    })
  })
}

export const MAPS = { wide: drawMap('wide'), medium: drawMap('medium'), phone: drawMap('phone') }

/** The first and the last day on which a company of the widest drawing closed its year. */
export const YEAR_ENDS = (() => {
  const ends = DRAWINGS.wide.bands.flat().flatMap((name) => companiesOf(name, DRAWINGS.wide.from).map(({ end }) => end)).sort()
  return { first: ends[0], last: ends[ends.length - 1] }
})()
