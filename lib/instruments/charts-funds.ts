import type { InstrumentDate, InstrumentUnit, SeriesPoint } from './view'

/**
 * What the charts first drawn for funds and indices are drawn from. They belong to no one
 * kind of page. As in `view.ts`, every figure arrives; the charts only place it.
 */

/* ---------- MeasureDots ---------- */

export type DotMeasure = { key: string; label: string; unit: InstrumentUnit; signed?: boolean; /** Both ends of its scale. */ from: number; to: number }
export type DotItem = { key: string; name: string; code?: string; href?: string; /** One per measure. */ values: readonly (number | null)[]; missing?: string }

/* ---------- TraitStrips ---------- */

export type TraitStrip = {
  key: string
  label: string
  /** The words at the two ends: "Small", "Large". */
  ends: readonly [low: string, high: string]
  /** Share of the parent market's companies in each step from low to high, in percent. */
  spread: readonly number[]
  /** Where the middle company stands, 0 to 1. */
  middle: number
  middleText: string
  /** By fund key: its place, 0 to 1, and its figure as written. */
  places: Readonly<Record<string, { at: number; text: string }>>
}

/* ---------- PayoutRun ---------- */

export type PayoutSource = {
  key: string
  name: string
  href?: string
  /** The day it goes ex-dividend. */
  date: InstrumentDate
  /** What it adds to one share of the fund, in cents. */
  cents: number
  /** Many small ones on one day, together. */
  rest?: boolean
}

export type PayoutQuarter = {
  key: string
  /** "Dec to Mar 2027". */
  label: string
  from: InstrumentDate
  to: InstrumentDate
  sources: readonly PayoutSource[]
  /** The running total on each day one is added, in cents. */
  running: readonly SeriesPoint[]
  /** What they add up to, in cents. */
  gathered: number
  /** What the fund then paid, in cents, and when; null before it has. */
  paid: { cents: number; date: InstrumentDate } | null
  /** The fund's next ex-dividend day, when announced. */
  due?: InstrumentDate
}

/* ---------- MemberChanges ---------- */

export type MemberChange = {
  key: string
  name: string
  href?: string
  date: InstrumentDate
  side: 'in' | 'out'
  /** "Grew", "Bought", "Shrank", "Failed", "Split off". */
  reason: string
  /** Share of the index on the day, in percent. */
  weight: number
  /** Its shares stopped trading that day. */
  ended?: boolean
  /** The company against the index, in points, by months from the change (−12 to 12). It ends where trading did, or today. */
  around: readonly { month: number; value: number }[]
}

/* ---------- SpanWaterfall ---------- */

export type SpanStop = { date: InstrumentDate; value: number }
/** A period with a button of its own, between two of the stops. */
export type SpanPeriod = { key: string; label: string; from: InstrumentDate; to: InstrumentDate }
export type SpanGrouping = {
  key: string
  label: string
  parts: Readonly<Record<string, { name: string; href?: string; kind?: 'rest' }>>
  /** By "from>to", dates of the stops: the largest parts first, in points, and their total in percent. */
  results: Readonly<Record<string, { parts: readonly (readonly [key: string, value: number])[]; total: number }>>
}

/* ---------- CompareLines ---------- */

export type CompareSeries = { key: string; label: string; href?: string; /** By range key, begun at 0% on its first date. */ byRange: Readonly<Record<string, readonly SeriesPoint[]>> }

/* ---------- Overlap ---------- */

export type OverlapPeer = {
  key: string
  name: string
  code: string
  href?: string
  /** Weight both hold in the same companies, in percent of each. */
  shared: number
  /** The day of its list, when it is far from the other's. */
  listed?: InstrumentDate
  /** How many holdings are in both. */
  names: number
  /** Who issued every bond among the largest, when it is one: their names then leave it out. */
  issuer?: string
  /** The largest of them, with the weight each side gives. */
  largest: readonly { key: string; name: string; href?: string; own: number; other: number }[]
}

export type OverlapData = {
  own: { key: string; name: string; code: string }
  peers: readonly OverlapPeer[]
  /** Every pair, by "a>b", in percent, for the grid. */
  pairs: Readonly<Record<string, number>>
}

/* ---------- MembersTable ---------- */

export type MemberRow = {
  key: string
  name: string
  code?: string
  /** What else a search finds it by: who issued a bond. */
  also?: string
  href?: string
  weight: number
  /** By column key: a number, a word, or null with its reason in `missing`. */
  cells: Readonly<Record<string, number | string | null>>
  missing?: string
}
/** Members a table does not list, counted by the values its filters keep. */
export type MemberOthers = { cells: Readonly<Record<string, string>>; count: number; weight: number }
export type MemberColumn = {
  key: string
  label: string
  /** Shown only from a wide table on; a narrow one opens a row to read it. */
  unit?: InstrumentUnit
  signed?: 'price' | 'neutral'
  /** Its values are days, written "Feb 2055" and put in order by time, the nearest first. */
  date?: boolean
  /** The reader can keep one of its values: a sector, a country, a grade. */
  filter?: boolean
  /** Stands right after the name, before the weight: it is part of what the row is. */
  beside?: boolean
}

/** What a cell says when its value is not known: also one of the values a filter keeps. */
export const NOT_KNOWN = 'Not known'

/**
 * Those a table does not list, from all of them and the ones it does: a filter's count and weight are then
 * the group's, however many rows have arrived. `keys` are the columns with a filter.
 */
export function othersOf(all: readonly MemberOthers[], listed: readonly MemberRow[], keys: readonly string[]): MemberOthers[] {
  const id = (cells: Readonly<Record<string, unknown>>) => JSON.stringify(keys.map((key) => cells[key] ?? NOT_KNOWN))
  const left = new Map<string, { cells: Readonly<Record<string, string>>; count: number; weight: number }>()
  for (const group of all) {
    const held = left.get(id(group.cells))
    left.set(id(group.cells), { cells: group.cells, count: (held?.count ?? 0) + group.count, weight: (held?.weight ?? 0) + group.weight })
  }
  for (const row of listed) {
    const group = left.get(id(row.cells))
    if (group) { group.count -= 1; group.weight -= row.weight }
  }
  return [...left.values()].filter((group) => group.count > 0)
}
