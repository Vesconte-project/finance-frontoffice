/**
 * Whether Signals are published. They are not: `/screener` shows the
 * `signals.unpublished` page state and `/stocks/{ticker}/signals` the
 * `company.signals.unpublished` one.
 *
 * While this is false, no company page links to its Signals tab (the tab and
 * the overview's "Indicator details" link are hidden), so a reader never meets
 * that dead end from inside the product; the routes still answer by URL.
 * Publishing Signals means building them and turning this on, which brings the
 * tab and the link back.
 */
export const SIGNALS_PUBLISHED = false
