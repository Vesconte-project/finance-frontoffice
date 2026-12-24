import { createHash } from 'node:crypto'
import { INSTRUMENT_KINDS } from '../kinds'
import type { PageKind } from '../href'
import { FUND_NAMES } from './companies'

/** A row of the index that opens an example page. `example` keeps an invented ticker out of the lists that work with symbols (`listingsOnly`). */
type ExampleRow = {
  id: string
  kind: PageKind
  /** The last segment of its page's address; a fund's is its ticker. */
  slug?: string
  code: string | null
  name: string
  line: string
  aliases: readonly string[]
  example: true
}

const row = (kind: PageKind, slug: string, name: string, code: string | null = null, aliases: readonly string[] = [], line = INSTRUMENT_KINDS[kind].label): ExampleRow =>
  ({ id: `${kind}:${slug}`, kind, slug, code, name, line, aliases, example: true })
const fund = (symbol: keyof typeof FUND_NAMES): ExampleRow => ({ id: symbol, kind: 'fund', code: symbol, name: FUND_NAMES[symbol], line: 'ETF', aliases: [], example: true })

/** One row for each example page, and none that opens nothing: tests/search-rank.test.ts holds the two lists together. */
export const EXAMPLE_ROWS: readonly ExampleRow[] = [
  fund('QAWLD'),
  fund('QABND'),
  row('index', 'sp-500', 'S&P 500', null, ['SPX', 'US stocks']),
  row('country', 'portugal', 'Portugal', 'PT'),
  row('country', 'japan', 'Japan', 'JP'),
  row('currency', 'euro', 'Euro', 'EUR'),
  row('commodity', 'crude-oil', 'Crude oil', null, ['WTI', 'Brent']),
  row('commodity', 'gold', 'Gold', null, ['XAU']),
  row('commodity', 'wheat', 'Wheat'),
  row('crypto', 'bitcoin', 'Bitcoin', 'BTC'),
  row('macro', 'us-inflation', 'US inflation', null, ['CPI', 'consumer prices'], 'Indicator · monthly'),
  row('central-bank', 'federal-reserve', 'Federal Reserve', null, ['Fed', 'FOMC', 'US interest rates']),
  row('yields', 'united-states', 'US government bonds', null, ['US government yields', 'treasuries', '10 year', 'US 10-year Treasury yield']),
  row('credit', 'united-states', 'US corporate bonds', null, ['corporate debt', 'high yield']),
]

const idOf = (item: unknown) => (item as { id?: unknown } | null)?.id

/** Marks the index's etag with the example rows it was sent with, so a change to them alone is read again. */
const MARK = `+${createHash('sha256').update(JSON.stringify(EXAMPLE_ROWS)).digest('hex').slice(0, 8)}`
const marked = (etag: string) => etag.replace(/"$/, `${MARK}"`)

/** The reader's question as the backend knows it: its own etag, or none when the reader holds other example rows. */
function toBackend(request: Request): Request {
  const held = request.headers.get('if-none-match')
  if (held === null) return request
  const headers = new Headers(request.headers)
  if (held.endsWith(`${MARK}"`)) headers.set('if-none-match', `${held.slice(0, -MARK.length - 1)}"`)
  else headers.delete('if-none-match')
  return new Request(request, { headers })
}

/**
 * The index the backend sends, with a row for each example page it does not list yet. The backend's own
 * row always wins, so an instrument it starts to list needs no change here. An error goes through as it came.
 */
export async function withExamplePages(request: Request, read: (request: Request) => Promise<Response>): Promise<Response> {
  const response = await read(toBackend(request))
  if (response.status !== 200 && response.status !== 304) return response
  const text = response.status === 200 ? await response.text() : null, headers = new Headers(response.headers), etag = headers.get('etag')
  if (etag) headers.set('etag', marked(etag))
  if (text === null) return new Response(null, { status: 304, headers })
  let sent: { items?: unknown } | null = null
  try { sent = JSON.parse(text) } catch { /* Not JSON: the reader of the index says so. */ }
  if (!sent || !Array.isArray(sent.items)) return new Response(text, { status: 200, headers })
  const listed = new Set(sent.items.map(idOf))
  return new Response(JSON.stringify({ ...sent, items: [...sent.items, ...EXAMPLE_ROWS.filter(({ id }) => !listed.has(id))] }), { status: 200, headers })
}
