/** Only curated, reader-facing source names may appear beside a description. */
export function descriptionSourceLabel(source: string | null | undefined): string | null {
  switch (source) {
    case 'yahoo_finance':
    // The instrument registry keeps the provider's own description, so its source is the provider.
    case 'feature_store.instrument': return 'Yahoo Finance'
    default: return null
  }
}
