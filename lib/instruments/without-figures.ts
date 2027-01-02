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

/**
 * The rows the backend sends, with one for each page being built that it does not list yet, and the mark of one on
 * each row of a kind without figures. The row of a currency gets its code, which its page and a pair of codes are found by. The backend's own row always wins, so an instrument it starts to list needs no change here.
 */
export function withPagesBeingBuilt(items: readonly unknown[]): unknown[] {
  const listed = new Set(items.map(idOf)), rows = (items as (Record<string, unknown> | null)[]).map((item) => {
    const code = item?.kind === 'currency' ? currencyCode(item) : null
    return WAITING.includes(item?.kind as string) ? { ...item, beingBuilt: true } : code ? { ...item, code } : item
  })
  return [...rows, ...WITHOUT_FIGURES.filter(({ id }) => !listed.has(id))]
}
