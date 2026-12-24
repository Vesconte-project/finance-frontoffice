import { instrumentHref, type PageKind } from '../href'

type Kind = Exclude<PageKind, 'fund'>

/**
 * The pages a link on an example page may open, by kind. A page stays here when its figures become
 * real, so the links to it do not change. Funds and companies are not among them: theirs are real and the
 * ones named here are invented, so their names are plain text. tests/instrument-world.test.ts holds the list to the pages that exist.
 */
export const OPEN_PAGES: Record<Kind, readonly string[]> = {
  index: ['sp-500'], country: ['portugal', 'japan'], currency: ['euro'], commodity: ['crude-oil', 'gold', 'wheat'], crypto: ['bitcoin'],
  macro: ['us-inflation'], 'central-bank': ['federal-reserve'], yields: ['united-states'], credit: ['united-states'],
}

/** The address of a page, for links between pages. Undefined for one that does not exist: its name is then plain text. */
export function pageHref(kind: Kind, slug: string, tab?: string): string | undefined {
  return OPEN_PAGES[kind].includes(slug) ? instrumentHref(kind, slug, tab) : undefined
}
