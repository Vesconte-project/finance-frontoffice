import { expect, type Page } from '@playwright/test'

/** Review folds what repeats behind its lines while prepared tests are open: opens each line there is, none otherwise. */
export async function openReviewFolds(page: Page) {
  await expect(page.locator('[data-composer-step="review"]')).toBeVisible()
  await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
  const closed = page.locator('[data-review-fold][aria-expanded="false"]')
  while ((await closed.count()) > 0) await closed.first().click()
}
