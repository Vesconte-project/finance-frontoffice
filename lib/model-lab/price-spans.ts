import type { PriceSpan } from './universes'
import { reasonText, reasonWord } from './results'

/*
 * Composer2 "Prices on file" and the composer's "Prices to" stamp, from the resolved research
 * dataset (finance-backend #207, REQ-043: `resolved.dataset.cutoff` and `resolved.price_spans`).
 * Served days are placed on one time axis; nothing is estimated. A null day keeps its served
 * reason; the years the run uses are outlined from the dataset's last day back.
 */

export type SpanEnd = Readonly<{ day: string; at: number }> | Readonly<{ day: null; word: string; detail: string }>
export type SpanRow = Readonly<{ ticker: string; first: SpanEnd; last: SpanEnd }>
export type PricesOnFileView = Readonly<{
  rows: readonly SpanRow[]
  /** The axis's first and last day: the earliest served first day, and the cutoff (else the latest served last day). */
  start: string
  end: string
  /** The years the run uses, from `end` back, clipped to the axis; null when the history is not set. */
  used: Readonly<{ from: number; to: number; years: number }> | null
  /** Year starts inside the axis, for the ticks. */
  years: readonly Readonly<{ year: number; at: number }>[]
}>

const ms = (day: string) => Date.parse(`${day}T00:00:00Z`)
const minusYears = (day: string, years: number) => `${String(Number(day.slice(0, 4)) - years).padStart(4, '0')}${day.slice(4)}`

/**
 * What "Prices on file" draws (ENG-879), told apart from the run and the served data:
 * - `no-stocks`: the run has no stock (none picked by hand, or a rule not built yet), so there is
 *   nothing to ask prices for: an empty state, not "Being built";
 * - `not-served`: the run has stocks but no span to place: "Being built". That is an older
 *   platform that serves no `resolved.price_spans`, and also, for now, the wait for the
 *   resolver's answer, its failure, and chosen stocks with no served first day (ENG-888);
 * - `drawn`: the rows on one axis.
 */
export type PricesOnFileState = Readonly<{ state: 'drawn'; view: PricesOnFileView } | { state: 'no-stocks' } | { state: 'not-served' }>

export function pricesOnFileState(spans: readonly PriceSpan[] | null, assets: readonly string[], cutoff: string | null, historyYears: number | null): PricesOnFileState {
  if (assets.length === 0) return { state: 'no-stocks' }
  const view = pricesOnFile(spans, assets, cutoff, historyYears)
  return view ? { state: 'drawn', view } : { state: 'not-served' }
}

/**
 * The rows for the stocks in the run (in its order), on one axis; null when no stock has a
 * served day to place.
 */
export function pricesOnFile(spans: readonly PriceSpan[] | null, assets: readonly string[], cutoff: string | null, historyYears: number | null): PricesOnFileView | null {
  if (!spans) return null
  const byTicker = new Map(spans.map((s) => [s.ticker, s]))
  const chosen = assets.map((t) => byTicker.get(t)).filter((s): s is PriceSpan => s !== undefined)
  const firsts = chosen.map((s) => s.firstDay).filter((d): d is string => d !== null)
  const lasts = chosen.map((s) => s.lastDay).filter((d): d is string => d !== null)
  if (!firsts.length) return null
  const start = firsts.reduce((a, b) => (a < b ? a : b))
  const end = cutoff ?? (lasts.length ? lasts.reduce((a, b) => (a > b ? a : b)) : null)
  if (!end || end <= start) return null
  const span = ms(end) - ms(start)
  const at = (day: string) => Math.max(0, Math.min(1, (ms(day) - ms(start)) / span))
  const side = (day: string | null, why: string | undefined): SpanEnd => (day ? { day, at: at(day) } : { day: null, word: reasonWord(why ?? 'not_recorded'), detail: reasonText(why ?? 'not_recorded') })
  const used = historyYears && historyYears > 0 ? { from: at(minusYears(end, historyYears)), to: 1, years: historyYears } : null
  const years: { year: number; at: number }[] = []
  for (let y = Number(start.slice(0, 4)) + 1; y <= Number(end.slice(0, 4)); y++) years.push({ year: y, at: at(`${y}-01-01`) })
  return {
    rows: chosen.map((s) => ({ ticker: s.ticker, first: side(s.firstDay, s.unavailable.first_day), last: side(s.lastDay, s.unavailable.last_day) })),
    start,
    end,
    used,
    years,
  }
}
