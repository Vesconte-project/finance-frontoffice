import type { PageKind } from '../href'
import type { InstrumentContents, InstrumentSource } from '../page'

/** A source of pages whose figures are invented, so every one of them says so. */
export function exampleSource(kind: PageKind, pages: InstrumentContents): InstrumentSource {
  return {
    kind,
    async find(slug) {
      const key = kind === 'fund' ? slug.toLowerCase() : slug
      return Object.hasOwn(pages, key) ? { ...pages[key], example: true } : null
    },
  }
}
