import type { PageKind } from '../href'
import type { InstrumentContents, InstrumentSource } from '../page'

/** A source of pages whose figures are invented, so every one of them says so. */
export function exampleSource(kind: PageKind, pages: InstrumentContents): InstrumentSource {
  return {
    kind,
    async find(slug) {
      return Object.hasOwn(pages, slug) ? { ...pages[slug], example: true } : null
    },
  }
}
