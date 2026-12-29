import { tabHref } from '../../research-tabs'
import type { BeingBuiltKind } from '../being-built'
import { INSTRUMENT_KINDS } from '../kinds'

/** The kinds with an example page. The page of an indicator is real. */
export type Kind = Exclude<BeingBuiltKind, 'macro'>

/**
 * The pages a link on an example page may open, by kind: the other example pages, and only them.
 * Companies, funds and indicators are not among them. Their pages are real and the figures named here are
 * invented, so their names are plain text. tests/instrument-world.test.ts holds the list to the pages that exist.
 */
export const OPEN_PAGES: Record<Kind, readonly string[]> = {
  index: ['sp-500'], country: ['portugal', 'japan'], currency: ['euro'], commodity: ['crude-oil', 'gold', 'wheat'], crypto: ['bitcoin'],
  'central-bank': ['federal-reserve'], yields: ['united-states'], credit: ['united-states'],
}

/** An example page's own address, which is in the gallery: `/qa/instruments/<kind>/<slug>`. */
export const examplePath = (kind: string, slug: string) => `/qa/instruments/${kind}/${slug}`

/** The address of a page, for links between pages. Undefined for one that does not exist: its name is then plain text. */
export function pageHref(kind: Kind, slug: string, tab?: string): string | undefined {
  return OPEN_PAGES[kind].includes(slug) ? tabHref(INSTRUMENT_KINDS[kind].tabs, examplePath(kind, slug), tab ?? 'overview') : undefined
}
