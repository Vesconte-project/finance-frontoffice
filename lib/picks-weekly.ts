/**
 * The weekly free ranking: one reading, one sector, ten names, open to everyone.
 *
 * The backend picks the pair from the date (`GET /v1/screener/rankings/weekly`, no
 * parameters) and says which one it served. The rotation lives there and is not
 * repeated here, so a heading can never disagree with the list under it.
 *
 * Deliberately free of `server-only` and I/O so the reading of the answer is unit-tested.
 */

import { PICK_READING_KEYS, type PickReadingKey } from './picks-content'

export const WEEKLY_CUT_SIZE = 10

export type WeeklyCut = {
  reading: PickReadingKey
  sector: string
  /** Monday the list is for, as YYYY-MM-DD in UTC. */
  weekStart: string
}

/**
 * Which list the answer is. Null when it does not say, or when a row is from another
 * sector: a list must never be shown under a heading it does not match.
 */
export function readWeeklyCut(raw: unknown): WeeklyCut | null {
  if (!raw || typeof raw !== 'object') return null
  const { reading, sector, weekStart, items } = raw as Record<string, unknown>
  const key = PICK_READING_KEYS.find((candidate) => candidate === reading)
  if (!key || typeof sector !== 'string' || !sector.trim()) return null
  if (typeof weekStart !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) return null
  if (!Array.isArray(items) || !items.every((item) => item?.sector === sector)) return null
  return { reading: key, sector: sector.trim(), weekStart }
}
