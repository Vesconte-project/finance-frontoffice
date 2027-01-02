import type { InstrumentKind } from '../../instruments/kinds'

/**
 * Which page of the site can have "Explore this". The Lab is asked by the page's own name, `kind:slug`, and says
 * which measure the page is about. Of what it does not hold it says so (422), and then nothing is drawn.
 */
const KINDS: ReadonlySet<InstrumentKind> = new Set<InstrumentKind>(['company', 'currency', 'commodity', 'crypto', 'index', 'macro', 'yields', 'central-bank', 'country'])

/** The name of a page for the Lab, or null when no question can be about its kind. `slug` is the page's own, and the ticker of a company. */
export function explorePage({ kind, slug }: Readonly<{ kind: InstrumentKind; slug: string }>): string | null {
  const page = `${kind}:${kind === 'company' ? slug.toUpperCase() : slug}`
  return KINDS.has(kind) && /^[a-z-]+:[A-Za-z0-9._-]+$/.test(page) ? page : null
}
