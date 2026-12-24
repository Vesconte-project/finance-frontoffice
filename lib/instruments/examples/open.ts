import { instrumentHref, type PageKind } from '../href'

/**
 * The pages a link on an example page may open, by kind. A page stays here when its figures become
 * real, so the links to it do not change. tests/instrument-world.test.ts holds the list to the pages that exist.
 */
export const OPEN_PAGES: Record<PageKind, readonly string[]> = {
  fund: ['qawld', 'qabnd'], index: ['sp-500'], country: ['portugal', 'japan'], currency: ['euro'], commodity: ['crude-oil', 'gold', 'wheat'], crypto: ['bitcoin'],
  macro: ['us-inflation'], 'central-bank': ['federal-reserve'], yields: ['united-states'], credit: ['united-states'],
}

/** The address of a page, for links between pages. Undefined for one that does not exist: its name is then plain text. */
export function pageHref(kind: PageKind, slug: string, tab?: string): string | undefined {
  return OPEN_PAGES[kind].includes(slug) ? instrumentHref(kind, slug, tab) : undefined
}

/** The page of a listing, by its ticker. The companies here are invented, so only the example funds have one. */
export const stockHref = (code: string): string | undefined => pageHref('fund', code.toLowerCase())
