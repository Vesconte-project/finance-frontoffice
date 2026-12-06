import { formatDay } from '../format-date'

/*
 * One search box for runs (round-3 Runs board "Search theses, tickers or dates", and the
 * Compare picker's "Search runs"), read by the form of what is typed. finance-backend
 * `GET /v1/model-lab/runs` (REQ-053, ENG-369) takes three kinds of search, never together
 * from this box:
 *
 * - a day or a range of days, ISO only (`2026-11-28`, `2026-11-01..2026-11-30`, also with
 *   ` to ` or a spaced dash between the days): `from` and `to`, inclusive, on the day the run
 *   was made (UTC). One day is `from` = `to`.
 * - a ticker as the platform writes it: capitals, digits and `. ^ = -`, with a letter
 *   (`AAPL`, `BRK.B`, `^GSPC`); or any case after a `$` (`$aapl`). Matched exactly (`ticker`).
 * - anything else: `q`, the thesis title and the run's sentence, without case.
 *
 * A text that has the shape of a date but is not a real day (`2026-13-01`, `2026/11/01`), or a
 * range that ends before it starts, is `invalid`: the box says why, and the backend is never
 * asked with it (it would answer 422). A lower-case word is text, never a ticker.
 */

/** The longest search the frontoffice sends (the backend takes 200). */
export const MAX_RUN_SEARCH = 100

export type RunSearch =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'text'; q: string }>
  | Readonly<{ kind: 'ticker'; ticker: string }>
  | Readonly<{ kind: 'days'; from: string; to: string }>
  | Readonly<{ kind: 'invalid'; reason: 'not_a_day' | 'range_reversed' | 'too_long' }>

/** The query keys a search adds to a run index read. */
export type RunSearchFilter = Readonly<{ q?: string; ticker?: string; from?: string; to?: string }>

/** The platform's ticker form (`POST /runs`, `GET /runs?ticker=`). */
export const RUN_TICKER = /^[A-Z0-9.^=-]{1,32}$/
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/
/** Something written as a date: digits in three groups with a dash, slash or dot. */
const DATE_LIKE = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/
const RANGE = /^(\S+)\s*(?:\.\.|\s+to\s+|\s+[-–—]\s+)\s*(\S+)$/i

/** A real calendar day written `YYYY-MM-DD` (0001-01-01 to 9999-12-31). */
export function isIsoDay(text: string): boolean {
  const m = ISO_DAY.exec(text)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (y < 1 || mo < 1 || mo > 12 || d < 1) return false
  const days = [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]
  return d <= days
}

const dateLike = (text: string) => DATE_LIKE.test(text)

/** What a typed search asks for. */
export function readRunSearch(raw: string | null | undefined): RunSearch {
  const text = (raw ?? '').trim()
  if (!text) return { kind: 'none' }
  if (text.length > MAX_RUN_SEARCH) return { kind: 'invalid', reason: 'too_long' }
  const range = RANGE.exec(text)
  if (range && (dateLike(range[1]) || dateLike(range[2]))) {
    const [from, to] = [range[1], range[2]]
    if (!isIsoDay(from) || !isIsoDay(to)) return { kind: 'invalid', reason: 'not_a_day' }
    return from <= to ? { kind: 'days', from, to } : { kind: 'invalid', reason: 'range_reversed' }
  }
  if (dateLike(text)) return isIsoDay(text) ? { kind: 'days', from: text, to: text } : { kind: 'invalid', reason: 'not_a_day' }
  if (text.startsWith('$')) {
    const ticker = text.slice(1).toUpperCase()
    return RUN_TICKER.test(ticker) && /[A-Z]/.test(ticker) ? { kind: 'ticker', ticker } : { kind: 'text', q: text }
  }
  if (RUN_TICKER.test(text) && /[A-Z]/.test(text)) return { kind: 'ticker', ticker: text }
  return { kind: 'text', q: text }
}

/** The run index keys for a search; none for `none` and `invalid`, which are never sent. */
export function runSearchFilter(search: RunSearch): RunSearchFilter {
  switch (search.kind) {
    case 'text':
      return { q: search.q }
    case 'ticker':
      return { ticker: search.ticker }
    case 'days':
      return { from: search.from, to: search.to }
    default:
      return {}
  }
}

/** True when the search narrows the list. */
export const searches = (search: RunSearch): boolean => search.kind === 'text' || search.kind === 'ticker' || search.kind === 'days'

/** The chip for an active search: `“momentum”`, `Ticker AAPL`, `Nov 28` or `Nov 1 – Nov 30`. */
export function runSearchChip(search: RunSearch): string | null {
  if (search.kind === 'text') return `“${search.q.length > 24 ? `${search.q.slice(0, 23)}…` : search.q}”`
  if (search.kind === 'ticker') return `Ticker ${search.ticker}`
  if (search.kind === 'days') {
    const from = formatDay(search.from) ?? search.from
    return search.from === search.to ? `Made ${from}` : `Made ${from} – ${formatDay(search.to) ?? search.to}`
  }
  return null
}

/** Why a search was not run, in the box's words. */
export const RUN_SEARCH_PROBLEM: Readonly<Record<Extract<RunSearch, { kind: 'invalid' }>['reason'], string>> = {
  not_a_day: 'Not a date. Write days as 2026-11-28.',
  range_reversed: 'The range ends before it starts.',
  too_long: 'Search with 100 characters or fewer.',
}
