import type { Quota, Quote } from './contract'

/**
 * A run block that does not exist: the picture drawn, blurred, behind the composer's Pro
 * prompt on a Free account (`PromptPanel` `overlay`, `docs/design/design-system.md`, "States").
 *
 * Everything here is a fixed constant. This module reads nothing and imports only types, so
 * the bundle carries no request and no reader's data: a Free reader is never priced (the
 * composer asks for no quote on Free), and a reader who edits the page's JavaScript or removes
 * the blur finds Latin placeholder words and invented amounts in a unit no plan uses. The
 * picture is the same for every reader and every draft, so it says nothing about either.
 */

/** The made-up unit: no plan counts in it. */
export const PREVIEW_UNIT = { one: 'lorem', many: 'lorems' } as const

/** The run block's quote, as the real one is drawn: steps, a price by step and one note to read. */
export const PREVIEW_QUOTE: Quote = {
  unit: PREVIEW_UNIT,
  lines: [
    { label: 'Lorem ipsum', amount: 4.2, note: null },
    { label: 'Dolor sit', amount: 2.6, note: null },
    { label: 'Amet elit', amount: 1.1, note: null },
  ],
  total: 7.9,
  naiveTotal: 7.9,
  variants: 6,
  trainings: 3,
  ruleSets: 6,
  simulations: 12,
  findings: [{ severity: 'warn', title: 'Lorem ipsum dolor', detail: 'Sed do eiusmod tempor.', fix: null }],
}

/** The allowance the picture draws the run against, with no renewal date. */
export const PREVIEW_QUOTA: Quota = { kind: 'credits', unit: PREVIEW_UNIT, remaining: 31, limit: 40, periodEndsAt: null, status: 'available', reason: null }
