import { createHash } from 'node:crypto'
import type { PageKind } from './href'
import { INSTRUMENT_KINDS } from './kinds'
import { BEING_BUILT, type BeingBuiltKind } from './being-built'
import { currencyCode } from './currency-code'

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
 * The instruments without figures that the backend does not list yet. A line here is the page and its row in the
 * search; one the backend lists needs none (`listed-page.ts`). What the page will show is its kind's, in
 * `being-built.ts`. A line goes once the backend in production lists the instrument, never when the page only learns
 * to read figures: until then the page would not exist and nobody would find it (FV-140).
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
  row('macro', 'us-inflation', 'US inflation', null, ['CPI', 'US consumer prices']),
  row('macro', 'euro-area-inflation', 'Euro area inflation', null, ['HICP', 'eurozone inflation']),
  row('macro', 'us-unemployment', 'US unemployment', null, ['US unemployment rate', 'unemployment rate', 'United States unemployment', 'American unemployment', 'USA unemployment', 'US jobless rate', 'jobless rate', 'US joblessness']),
  row('macro', 'euro-area-unemployment', 'Euro area unemployment', null, ['euro area unemployment rate', 'eurozone unemployment', 'eurozone unemployment rate', 'euro zone unemployment', 'euro area jobless rate', 'eurozone jobless rate']),
  row('credit', 'united-states', 'US corporate bonds', null, ['corporate debt', 'high yield']),
]

/**
 * The kinds whose page asks the backend for figures. A row of theirs that the backend sends does not say «Being built» in the
 * search: its list does not say which instruments have figures, and only the answer to a block does, so there the page says it, block by
 * block. This is what the code can read, never which pages are finished: tests/being-built.test.ts holds it to the files in
 * `components/instruments/pages/`.
 */
export const KINDS_READ: readonly string[] = ['macro', 'yields', 'central-bank', 'country', 'currency', 'index', 'crypto', 'commodity', 'credit']
const WAITING = Object.keys(BEING_BUILT).filter((kind) => !KINDS_READ.includes(kind))

const idOf = (item: unknown) => (item as { id?: unknown } | null)?.id

/** Marks the index's etag with the rows of ours it was sent with, so a change to them alone is read again. */
const MARK = `+${createHash('sha256').update(JSON.stringify([WITHOUT_FIGURES, WAITING])).digest('hex').slice(0, 8)}`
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

const PIECE_BYTES = 64 * 1024

/** A body sent as a stream: Vercel refuses an answer of more than 4.5 MB that is not one. */
function streamed(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text)
  let sent = 0
  return new ReadableStream({
    pull(controller) {
      if (sent < bytes.length) controller.enqueue(bytes.subarray(sent, sent + PIECE_BYTES))
      sent += PIECE_BYTES
      if (sent >= bytes.length) controller.close()
    },
  })
}

/**
 * The index the backend sends, with a row for each page being built that it does not list yet, and the mark of one on
 * each row of a kind without figures. The row of a currency gets its code, which its page and a pair of codes are found by. The backend's own row always wins, so an instrument it starts to list needs no change here. An error goes through as it came.
 * The list is read whole before its first byte leaves, so a connection that breaks on the way here is an error and never a part of a list.
 */
export async function withPagesBeingBuilt(request: Request, read: (request: Request) => Promise<Response>): Promise<Response> {
  const response = await read(toBackend(request))
  if (response.status !== 200 && response.status !== 304) return response
  const text = response.status === 200 ? await response.text() : null, headers = new Headers(response.headers), etag = headers.get('etag')
  if (etag) headers.set('etag', marked(etag))
  if (text === null) return new Response(null, { status: 304, headers })
  let sent: { items?: unknown } | null = null
  try { sent = JSON.parse(text) } catch { /* Not JSON: the reader of the index says so. */ }
  if (!sent || !Array.isArray(sent.items)) return new Response(streamed(text), { status: 200, headers })
  const listed = new Set(sent.items.map(idOf)), rows = sent.items.map((item) => {
    const code = item?.kind === 'currency' ? currencyCode(item) : null
    return WAITING.includes(item?.kind) ? { ...item, beingBuilt: true } : code ? { ...item, code } : item
  })
  return new Response(streamed(JSON.stringify({ ...sent, items: [...rows, ...WITHOUT_FIGURES.filter(({ id }) => !listed.has(id))] })), { status: 200, headers })
}
