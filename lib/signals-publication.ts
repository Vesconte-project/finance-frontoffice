/**
 * Whether Signals are published. They are not: `/screener` shows the
 * `signals.unpublished` page state.
 *
 * While this is false, no company page links to its Signals tab (the tab and
 * the overview's "Indicator details" link are hidden), and every URL that would
 * open one (`/stocks/{ticker}/signals` and the old `signal-history`,
 * `performance` and `indicators` paths) opens the company overview instead
 * (a 307 in `next.config.ts`, and the pages themselves for client navigations).
 * Publishing Signals means building that page and turning this on, which brings
 * the tab, the link and the old paths' permanent redirects back.
 */
export const SIGNALS_PUBLISHED = false
