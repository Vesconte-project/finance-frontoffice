import ExampleMark from '@/components/instruments/examples/ExampleMark'
import type { PageKind } from '@/lib/instruments/href'
import type { InstrumentContents, InstrumentSource } from '@/lib/instruments/page'

/** A source of drawn pages whose figures are invented, so the band of every one of them says so. Only the gallery reads one. */
export function exampleSource(kind: PageKind, pages: InstrumentContents): InstrumentSource {
  return {
    kind,
    async find(slug) {
      return Object.hasOwn(pages, slug) ? { ...pages[slug], mark: <ExampleMark /> } : null
    },
  }
}
