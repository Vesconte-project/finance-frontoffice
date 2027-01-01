import { expect, type Page } from '@playwright/test'

/**
 * Waits until the page has come to its end and React has moved every streamed Suspense segment into place.
 *
 * A page with a `loading.tsx` streams its content into a hidden `<div id="S:n">` and reveals it
 * in batches, up to about 300 ms after the previous reveal. Hydration can draw the content in
 * place before that, so for a moment the hidden segment holds a second copy that every selector
 * also matches (CI saw `[data-run-report]` resolve to two elements, one inside `#S:0`).
 * Readers never see that copy. A segment that stays hidden fails here, and a copy that stays
 * in the page still fails the strict locator that follows.
 * One that holds nothing but the place of a part is no copy: a page that turns out not to exist leaves it there.
 */
export async function streamed(page: Page) {
  await page.waitForLoadState()
  await expect(page.locator('div[hidden][id^="S:"]:has(> :not(template))')).toHaveCount(0)
}
