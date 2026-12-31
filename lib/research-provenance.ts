/** Only curated, reader-facing source names may appear beside a description. */
export function descriptionSourceLabel(source: string | null | undefined): string | null {
  switch (source) {
    case 'yahoo_finance':
    // The instrument registry keeps the provider's own description, so its source is the provider.
    case 'feature_store.instrument': return 'Yahoo Finance'
    default: return null
  }
}

/**
 * Whose figure it is, for the reader. The backend refuses a source outside the register of sources and sends the name of any
 * other in `sourceName`, so no list is kept here. Before contract 2026-12-30.17 it sent no name, and Yahoo Finance alone.
 * Null when nobody can be named: the figure is not shown.
 */
export function figureSourceName({ source, sourceName }: Record<string, unknown>): string | null {
  if (typeof source !== 'string' || !source) return null
  if (sourceName === undefined) return source === 'yahoo_finance' ? 'Yahoo Finance' : null
  return typeof sourceName === 'string' && sourceName.trim() ? sourceName : null
}
