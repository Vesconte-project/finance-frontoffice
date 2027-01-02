import 'server-only'

import type { EarningsHistoryRow, NextEarningsRow } from './ticker-data'
import { readWhen, type When } from './when'

export type SafeEarningsObservation = {
  resultId: string | null
  earningsDate: string
  daySourceName: string | null
  figuresSourceName: string | null
  fiscalPeriod: string | null
  epsActual: number | null
  epsEstimate: number | null
  epsSurprisePct: number | null
  revenueActual: number | null
  revenueEstimate: number | null
  revenueSurprisePct: number | null
}

export type EarningsHistoryNormalization = {
  rows: SafeEarningsObservation[]
  duplicateKeys: string[]
  rawRows: number
}

function finiteNumber(value: number | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** One result: by its name, or by its day and its period in an answer without names. */
const keyOf = (row: Pick<EarningsHistoryRow, 'resultId' | 'earningsDate' | 'fiscalPeriod'>) => row.resultId ?? `${row.earningsDate!.slice(0, 10)}|${row.fiscalPeriod ?? ''}`

export function normalizeEarningsHistory(rows: EarningsHistoryRow[]): EarningsHistoryNormalization {
  const duplicateKeys = new Set<string>()
  const seen = new Set<string>()
  const normalized = rows.flatMap((row) => {
    if (!row.earningsDate || Number.isNaN(Date.parse(row.earningsDate))) return []
    const key = keyOf(row)
    // The same one twice means we cannot tell which row is
    // authoritative for that quarter, so that quarter is dropped. It used to
    // discard the entire history instead: one conflicting quarter and eleven
    // clean ones disappeared together, which is why nobody ever saw this.
    if (seen.has(key)) {
      duplicateKeys.add(key)
      return []
    }
    seen.add(key)
    return [{
      resultId: row.resultId ?? null,
      earningsDate: row.earningsDate,
      daySourceName: row.daySourceName ?? null,
      figuresSourceName: row.figuresSourceName ?? null,
      fiscalPeriod: row.fiscalPeriod,
      epsActual: finiteNumber(row.epsActual),
      epsEstimate: finiteNumber(row.epsEstimate),
      epsSurprisePct: finiteNumber(row.epsSurprisePct),
      revenueActual: finiteNumber(row.revenueActual),
      revenueEstimate: finiteNumber(row.revenueEstimate),
      revenueSurprisePct: finiteNumber(row.revenueSurprisePct),
    }]
  })

  normalized.sort((left, right) => Date.parse(right.earningsDate) - Date.parse(left.earningsDate))

  return {
    rows: normalized.filter((row) => !duplicateKeys.has(keyOf(row))),
    duplicateKeys: [...duplicateKeys],
    rawRows: rows.length,
  }
}

/** When the next results are, from the summary: the backend names the ones that are next. Null when none are to come. */
export function nextResults(row: NextEarningsRow | null): When | null {
  const when = readWhen(row?.when, row)
  return when?.state === 'to_come' ? when : null
}

/** Whether the Events tab has filings to list: documents already filed, each with its address. */
export function hasFilings(rows: readonly { domain: string; documentUrl?: string | null; occursAt: string | null }[]): boolean {
  const today = new Date().toISOString().slice(0, 10)
  return rows.some((row) => row.domain === 'filings' && row.documentUrl && row.occursAt && row.occursAt.slice(0, 10) <= today)
}

/** The results that left the calendar of their source, until their day ends. The backend names them only where none are to come. */
export function takenOutResults(row: NextEarningsRow | null | undefined): When | null {
  const when = readWhen(row?.when, row)
  return when?.state === null && when.plan?.off ? when : null
}
