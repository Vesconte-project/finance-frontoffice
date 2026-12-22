/**
 * What a browser tab says. A tab shows a title's first few characters, so the page comes
 * first and the brand last, and the brand is added here only: the root layout's template
 * puts it after every page's own title. `tests/page-titles.test.ts` fails when a page that
 * draws something has no title, or writes the brand itself.
 */
export const PAGE_TITLE_TEMPLATE = '%s · Vesconte'

/** The homepage's title: the brand alone (founder, 2026-12-22). */
export const HOME_TITLE = 'Vesconte'

/** What a shared link to the homepage says, and what search engines can read beside the short title. */
export const HOME_SHARE_TITLE = 'Vesconte · Market research, signals, and context'

/** A title with the brand, for the places the template does not reach: Open Graph and the root 404. */
export function brandedTitle(page: string): string {
  return `${page} · Vesconte`
}

/** The ticker in a company address, as the company pages write it. */
export function tickerFromParam(param: string): string {
  try {
    return decodeURIComponent(param).trim().toUpperCase()
  } catch {
    return param.trim().toUpperCase()
  }
}

/** What the tab says until a page's own title arrives: the ticker on a company's pages, the brand elsewhere. */
export function waitingTitle(pathname: string): string {
  const ticker = /^\/stocks\/([^/]+)/.exec(pathname)?.[1]
  return ticker ? brandedTitle(tickerFromParam(ticker)) : HOME_TITLE
}

/** A company's tabs: "AMZN Financials · Vesconte". The page's title is only the tab's name. */
export function companyTabTemplate(ticker: string): string {
  return `${ticker} ${PAGE_TITLE_TEMPLATE}`
}

/**
 * Only endings that are never part of the name itself. "Corp" and "Corporation" stay, as in "News Corp",
 * and so does the second half of a double form, as in "Carnival Corporation & plc".
 */
const LEGAL_FORM = /(?<!&|\band),?\s+(?:inc|incorporated|ltd|limited|plc)\.?$/i

/**
 * A company's overview: "AMZN · Amazon.com stock". The ticker leads because it always fits a
 * narrow tab and tells two shares of one company apart. A legal form such as "Inc." is left out. "stock" is
 * written only when the registry says the instrument is one, never for a fund or a guess.
 */
export function companyTitle({ ticker, name, assetType }: { ticker: string; name?: string | null; assetType?: string | null }): string {
  const shown = (name ?? '').trim().replace(LEGAL_FORM, '')
  const isStock = ['equity', 'adr'].includes((assetType ?? '').trim().toLowerCase())
  if (!shown || shown.toUpperCase() === ticker) return isStock ? `${ticker} stock` : ticker
  const suffix = isStock && !/\b(?:stock|shares?)$/i.test(shown) ? ' stock' : ''
  return `${ticker} · ${shown}${suffix}`
}
