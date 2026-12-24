import bp from './drawn/bp.json'
import fcx from './drawn/fcx.json'
import uhr from './drawn/uhr.json'
import up from './drawn/up.json'

/**
 * What stands on the plates, in the plan's units, counted from the middle of the page as in one/apple/Apple.tsx. The
 * pictures and these files were cut by the same scripts, with the drawing left out under each year, so a change here
 * needs both made again.
 */
export type Year = {
  year: number
  x: number
  y: number
  turn: number
  /** Which way the words go from their end: 1 to the right, -1 to the left. Without it they stand about their middle. */
  side?: number
  /** How far along the line the year is. */
  at?: number
  tick?: string
  /** The strokes the line sends out as it passes, and how long they are. */
  bench?: string[]
  rib?: string
  long?: number | number[]
}

export type Plan = { left: number; width: number; height: number; into: string; years: Year[] }
type Cuts<T> = { desk: Plan & T; narrow: Plan & T }

/** How much of the plan's width, or on a phone of its height, the line has passed after each length of its way. */
type Trail = number[][]

export type Railway = {
  level: number | null
  /** How wide one track's bed is, and how far apart its rails. */
  band: number
  gauge: number
  /** The two tracks from the tunnel round to where the line leaves them, and the one that comes in under them. */
  above: string[]
  below?: string[]
  low?: number[]
  loop: number[]
  tunnel: { d: string; at: number }[]
  portals: { d: string; at: number }[]
  taper: string
  taperAt: number
  /** The railway beyond that point, and from where to where the gold goes out of it. */
  after: { d: string; fade: number[] }
  exit: number[]
  exitAt: number
}
export type Quarry = { cut: number; level: number }
export type Roof = { level: number; way: string; long: number; corner: number[]; trail: Trail }
export type Tanks = { r: number; chain: number[][]; reach: number[]; trail: Trail }

export const UP = up as Cuts<Railway>
export const FCX = fcx as Cuts<Quarry>
export const UHR = uhr as Cuts<Roof>
export const BP = bp as Cuts<Tanks>
