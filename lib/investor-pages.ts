import 'server-only'

import list from './investor-pages.json'

/*
 * The front page of a company's own investor section, by symbol as the site writes it (BRK.B, EDP.LS).
 * The list is kept by hand (DATA_SOURCE_POLICY.md, "Investor pages") and stays on the server: a page
 * is sent its own company's address and no other.
 */
const PAGES = new Map<string, string>(Object.entries(list.pages))

/** The company's investor page, or null when the list has none. */
export function investorPageOf(ticker: string): string | null {
  return PAGES.get(ticker.trim().toUpperCase()) ?? null
}
