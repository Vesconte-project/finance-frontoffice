import type { Page } from '@playwright/test'

/**
 * The page has stopped asking for things, or ten seconds have passed. Now and then the browser
 * never reports a quiet page although every request has ended, and a test must not wait for that
 * report until its own time is over: what it checks next says whether the page is ready.
 */
export async function quiet(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch((error: Error) => {
    if (error.name !== 'TimeoutError') throw error
  })
}
