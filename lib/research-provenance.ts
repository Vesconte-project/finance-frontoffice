/** Only curated, reader-facing source names may appear beside a description. */
export function descriptionSourceLabel(source: string | null | undefined): string | null {
  switch (source) {
    case 'yahoo_finance':
    // The instrument registry keeps the provider's own description, so its source is the provider.
    case 'feature_store.instrument': return 'Yahoo Finance'
    default: return null
  }
}

/** In the place of the name of a source. */
export const SOURCE_UNNAMED = 'Source name not available now'

/**
 * Whose figure it is, for the reader. The backend refuses a source outside the register of sources and sends the name of any
 * other in `sourceName`, so no list is kept here. It sends null while it could not read that register: the figure stays, and
 * these words say that the name is missing. Null for an answer that is not of this contract: its figure is not shown.
 */
export function figureSourceName({ source, sourceName }: Record<string, unknown>): string | null {
  if (typeof source !== 'string' || !source) return null
  if (sourceName === null) return SOURCE_UNNAMED
  return typeof sourceName === 'string' && sourceName.trim() ? sourceName : null
}
