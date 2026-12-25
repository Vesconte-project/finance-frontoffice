import { createHash } from 'node:crypto'
import type { PageKind } from './href'
import { INSTRUMENT_KINDS } from './kinds'
import type { BeingBuiltKind } from './being-built'

/** An instrument whose page is there and whose figures are not: its row in the search. Its name, code and aliases are true. */
type WithoutFigures = {
  id: string
  kind: PageKind & BeingBuiltKind
  /** The last segment of its page's address. */
  slug: string
  code: string | null
  name: string
  line: string
  aliases: readonly string[]
  beingBuilt: true
}

const row = (kind: WithoutFigures['kind'], slug: string, name: string, code: string | null = null, aliases: readonly string[] = []): WithoutFigures =>
  ({ id: `${kind}:${slug}`, kind, slug, code, name, line: INSTRUMENT_KINDS[kind].label, aliases, beingBuilt: true })

/**
 * The instruments whose pages say «Being built» in the place of each block. A line here is the page and its
 * row in the search; what the page will show is its kind's, in `being-built.ts`. A line goes when the
 * instrument has figures and the backend lists it.
 */
export const WITHOUT_FIGURES: readonly WithoutFigures[] = [
  row('index', 'sp-500', 'S&P 500', null, ['SPX', 'US stocks']),
  row('country', 'portugal', 'Portugal', 'PT'),
  row('country', 'japan', 'Japan', 'JP'),
  row('currency', 'euro', 'Euro', 'EUR'),
  row('commodity', 'crude-oil', 'Crude oil', null, ['WTI', 'Brent']),
  row('commodity', 'gold', 'Gold', null, ['XAU']),
  row('commodity', 'wheat', 'Wheat'),
  row('crypto', 'bitcoin', 'Bitcoin', 'BTC'),
  row('central-bank', 'federal-reserve', 'Federal Reserve', null, ['Fed', 'FOMC', 'US interest rates']),
  row('yields', 'united-states', 'US government bonds', null, ['US government yields', 'treasuries', '10 year', 'US 10-year Treasury yield']),
  row('credit', 'united-states', 'US corporate bonds', null, ['corporate debt', 'high yield']),
]

const idOf = (item: unknown) => (item as { id?: unknown } | null)?.id

/** Marks the index's etag with the rows of ours it was sent with, so a change to them alone is read again. */
const MARK = `+${createHash('sha256').update(JSON.stringify(WITHOUT_FIGURES)).digest('hex').slice(0, 8)}`
const marked = (etag: string) => etag.replace(/"$/, `${MARK}"`)

/** The reader's question as the backend knows it: its own etag, or none when the reader holds other rows of ours. */
function toBackend(request: Request): Request {
  const held = request.headers.get('if-none-match')
  if (held === null) return request
  const headers = new Headers(request.headers)
  if (held.endsWith(`${MARK}"`)) headers.set('if-none-match', `${held.slice(0, -MARK.length - 1)}"`)
  else headers.delete('if-none-match')
  return new Request(request, { headers })
}

/**
 * The index the backend sends, with a row for each page being built that it does not list yet. The backend's own
 * row always wins, so an instrument it starts to list needs no change here. An error goes through as it came.
 */
export async function withPagesBeingBuilt(request: Request, read: (request: Request) => Promise<Response>): Promise<Response> {
  const response = await read(toBackend(request))
  if (response.status !== 200 && response.status !== 304) return response
  const text = response.status === 200 ? await response.text() : null, headers = new Headers(response.headers), etag = headers.get('etag')
  if (etag) headers.set('etag', marked(etag))
  if (text === null) return new Response(null, { status: 304, headers })
  let sent: { items?: unknown } | null = null
  try { sent = JSON.parse(text) } catch { /* Not JSON: the reader of the index says so. */ }
  if (!sent || !Array.isArray(sent.items)) return new Response(text, { status: 200, headers })
  const listed = new Set(sent.items.map(idOf))
  return new Response(JSON.stringify({ ...sent, items: [...sent.items, ...WITHOUT_FIGURES.filter(({ id }) => !listed.has(id))] }), { status: 200, headers })
}
