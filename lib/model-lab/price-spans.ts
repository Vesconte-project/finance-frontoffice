import type { CapabilityAvailability } from './capabilities'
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
  /**
   * The axis's first and last day: the earliest served first day, and the cutoff (else the latest
   * served last day). Null when no chosen stock has a served first day: the rows then read their
   * days and served reasons in words, on no axis (ENG-888).
   */
  start: string | null
  end: string | null
  /** The years the run uses, from `end` back, clipped to the axis; null when the history is not set. */
  used: Readonly<{ from: number; to: number; years: number }> | null
  /** Year starts inside the axis, for the ticks. */
  years: readonly Readonly<{ year: number; at: number }>[]
}>

const ms = (day: string) => Date.parse(`${day}T00:00:00Z`)
const minusYears = (day: string, years: number) => `${String(Number(day.slice(0, 4)) - years).padStart(4, '0')}${day.slice(4)}`

/**
 * Where the answer for the stocks on screen stands: still asked (`waiting`), failed, answered
 * with the resolution's `resolved.price_spans` (null when the platform sends none), or answered
 * without a list because the kind is not available, with its served reason (`unavailable`).
 */
export type SpansAnswer = Readonly<
  { phase: 'waiting' } | { phase: 'failed' } | { phase: 'answered'; spans: readonly PriceSpan[] | null } | { phase: 'unavailable'; availability: CapabilityAvailability }
>

/**
 * What "Prices on file" draws (ENG-879, ENG-888), told apart from the run and the served data:
 * - `no-stocks`: the run has no stock (none picked by hand, or a rule not built yet), so there is
 *   nothing to ask prices for: an empty state;
 * - `loading`: the stocks' spans are still asked;
 * - `failed`: the ask failed: an error with Try again;
 * - `none-on-file`: answered, and none of the chosen stocks is in the research data: an empty state;
 * - `unavailable`: answered without a list, the kind not available: its served tag and reason. Never
 *   Being built: the platform serves the spans, the list kind is what it does not offer (ENG-974);
 * - `not-served`: answered by a platform that serves no `resolved.price_spans`: "Being built";
 * - `drawn`: the rows, on one axis when a first day is served, else in words with their reasons.
 * An answer on screen for stocks still chosen is drawn while the next one is asked.
 */
export type PricesOnFileState = Readonly<{ state: 'drawn'; view: PricesOnFileView } | { state: 'no-stocks' } | { state: 'loading' } | { state: 'failed' } | { state: 'none-on-file' } | { state: 'unavailable'; availability: CapabilityAvailability } | { state: 'not-served' }>

export function pricesOnFileState(answer: SpansAnswer, spans: readonly PriceSpan[] | null, assets: readonly string[], cutoff: string | null, historyYears: number | null): PricesOnFileState {
  if (assets.length === 0) return { state: 'no-stocks' }
  const view = pricesOnFile(spans, assets, cutoff, historyYears)
  if (view) return { state: 'drawn', view }
  if (answer.phase === 'waiting') return { state: 'loading' }
  if (answer.phase === 'failed') return { state: 'failed' }
  if (answer.phase === 'unavailable') return { state: 'unavailable', availability: answer.availability }
  return answer.spans === null ? { state: 'not-served' } : { state: 'none-on-file' }
}

/**
 * The rows for the stocks in the run (in its order), on one axis; with no served first day among
 * them, the rows alone (no axis). Null when no chosen stock has a span in the answer.
 */
export function pricesOnFile(spans: readonly PriceSpan[] | null, assets: readonly string[], cutoff: string | null, historyYears: number | null): PricesOnFileView | null {
  if (!spans) return null
  const byTicker = new Map(spans.map((s) => [s.ticker, s]))
  const chosen = assets.map((t) => byTicker.get(t)).filter((s): s is PriceSpan => s !== undefined)
  const firsts = chosen.map((s) => s.firstDay).filter((d): d is string => d !== null)
  const lasts = chosen.map((s) => s.lastDay).filter((d): d is string => d !== null)
  if (!chosen.length) return null
  const reason = (why: string | undefined) => ({ word: reasonWord(why ?? 'not_recorded'), detail: reasonText(why ?? 'not_recorded') })
  const start = firsts.length ? firsts.reduce((a, b) => (a < b ? a : b)) : null
  const end = cutoff ?? (lasts.length ? lasts.reduce((a, b) => (a > b ? a : b)) : null)
  if (!start || !end || end <= start) {
    // No axis to place them on: each row reads its days and served reasons in words.
    const words = (day: string | null, why: string | undefined): SpanEnd => (day ? { day, at: 0 } : { day: null, ...reason(why) })
    return {
      rows: chosen.map((s) => ({ ticker: s.ticker, first: words(s.firstDay, s.unavailable.first_day), last: words(s.lastDay, s.unavailable.last_day) })),
      start: null,
      end: null,
      used: null,
      years: [],
    }
  }
  const span = ms(end) - ms(start)
  const at = (day: string) => Math.max(0, Math.min(1, (ms(day) - ms(start)) / span))
  const side = (day: string | null, why: string | undefined): SpanEnd => (day ? { day, at: at(day) } : { day: null, ...reason(why) })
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
