import { instrumentHref, type PageKind } from '../href'

type Kind = Exclude<PageKind, 'fund' | 'macro'>

/**
 * The pages a link on an example page may open, by kind: the other example pages, and only them.
 * Companies, funds and indicators are not among them. Their pages are real and the figures named here are
 * invented, so their names are plain text. tests/instrument-world.test.ts holds the list to the pages that exist.
 */
export const OPEN_PAGES: Record<Kind, readonly string[]> = {
  index: ['sp-500'], country: ['portugal', 'japan'], currency: ['euro'], commodity: ['crude-oil', 'gold', 'wheat'], crypto: ['bitcoin'],
  'central-bank': ['federal-reserve'], yields: ['united-states'], credit: ['united-states'],
}

/** The address of a page, for links between pages. Undefined for one that does not exist: its name is then plain text. */
export function pageHref(kind: Kind, slug: string, tab?: string): string | undefined {
  return OPEN_PAGES[kind].includes(slug) ? instrumentHref(kind, slug, tab) : undefined
}
