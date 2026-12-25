export type CityId = 'tokyo' | 'seoul' | 'hong-kong' | 'singapore' | 'abu-dhabi' | 'paris' | 'london' | 'sao-paulo' | 'new-york'

/** One company on a map: its name at x, y (written towards the left when `end`), and a line from the name to its office. */
export type Place = {
  /** Its page here, or the one it will have. */
  symbol: string
  name: string
  /** The site has no page for it yet: it stands on the map, but leads nowhere. The day it has one, this goes. */
  waits?: true
  /**
   * What the line under the title says while the reader rests on the name: an amount, ` in `, what it is, and its year. In every
   * city that is `sales`; for the companies of the financial sector, which sell no goods, `revenue`; and for an insurer that
   * gives its premiums instead, that word.
   */
  says: string
  x: number
  y: number
  width: number
  /** From the name to the office, which is the last point. */
  tie: readonly (readonly [number, number])[]
  end?: true
  /** One of the city's largest yearly profits: written in the accent, and last to come. */
  great?: true
  /** The name stands on the lit land, not on water or on the far shore. */
  inland?: true
  /** A narrower edge about the letters, where a street or a square runs close. */
  halo?: number
  /** How far the target goes above and below the name, where two names stand closer than a row. */
  reach?: readonly [number, number]
}

/**
 * A point a company's line passes on its way to the number, in the drawing's units, or by the words: `beside` them at their
 * left, `number` just before the number and at the height of its middle, `after` just behind it.
 */
export type Turn = readonly [x: number | 'beside' | 'number' | 'after', y: number | 'number']

/**
 * A city from its files: this one, with the names for a wide screen and those for a narrow one, and
 * `public/home-study/next-city-<id>-<cut>-<theme>.avif` (the relief) and `…-<cut>-lines-<theme>.svg` (the ruled lines).
 * One unit is one CSS pixel at 1440 and at 390. Every city has the same frames, so that one can stand in for another.
 */
export type City = {
  id: CityId
  name: string
  zone: string
  /** What the companies on the map have in common, after their number, where it is not `companies with sales above $5 billion` (sources/drawings.tsx). */
  rule?: string
  /** The way the names come: down the picture, or along it. */
  along: 'x' | 'y'
  /** On a wide screen the words stand at the right foot of the picture, or at its left one. */
  words?: 'left'
  /** The company whose amount stands under the title, and the way of its line there from its name. */
  number: { symbol: string; way: Readonly<Record<'desk' | 'phone', readonly Turn[]>> }
  /**
   * For a page where the gold of the names, their profits, must not be read into the number, which is sales: the number has the
   * colour of the text, the sentence names the map, and a name that waits for its page stands a step behind those that open.
   */
  plain?: true
  desk: readonly Place[]
  phone: readonly Place[]
}
