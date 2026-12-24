import type { SavedCompany } from '../watched/order'

/*
 * Made-up watchlists for `/qa/watchlist`: signing in needs Clerk, which browser QA does not run.
 * The companies are invented ones the fixture backend has figures for (`e2e/fixtures/companies.mjs`),
 * the last one added first.
 */
const SAVED: readonly SavedCompany[] = [
  ['QSLS', 'Silverbeck Shipping'], ['QHOH', 'Harrowdene Health'], ['QKRE', 'Kestrelholm Energy'], ['QIEO', 'Inverlock Orchards'],
  ['QESS', 'Eastvane Software'], ['QMIF', 'Meridew Foods'], ['QBIR', 'Brindlow Rail'], ['QAAE', 'Aldermoss Health'],
  ['QNTH', 'Netherquay Homes'], ['QCAG', 'Corvanda Glass'], ['QLNI', 'Lindqvale Insurance'],
].map(([ticker, name]) => ({ ticker: ticker!, name: name! }))

/** One saved by another of its listings, whose name only the figures know, and one that no company answers to: a fund, or a new listing. */
const UNUSUAL: readonly SavedCompany[] = [{ ticker: 'QANI.CO', name: null }, { ticker: 'QAFND', name: 'Qa Broad Market Fund' }]

export const SAMPLE_WATCHLISTS = {
  many: SAVED,
  unusual: [...UNUSUAL, ...SAVED.slice(0, 4)],
  one: SAVED.filter(({ ticker }) => ticker === 'QBIR'),
  none: [],
} as const satisfies Record<string, readonly SavedCompany[]>
