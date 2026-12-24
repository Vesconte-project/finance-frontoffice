import { expect, test, type Page, type Route } from '@playwright/test'
import { openByAddress, RUN_ADDRESS, THESIS_ADDRESS } from './fixtures/open-by-address'

/*
 * A click on a link whose own prefetch is still on its way shows the page's loading.tsx, then the
 * page (ENG-710). Next 16.2.12 committed an empty page instead, and could leave it empty for good;
 * 16.3.8 and 16.4.6 left it empty for a while (16.3.8 once for good, in 20 slow runs). Only a
 * production build prefetches, so `next dev` skips this.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.skip(process.env.PLAYWRIGHT_SERVER_MODE?.trim() !== 'production', 'next dev does not prefetch links')

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([{ name: 'model_lab_preview', value: 'thesis=full', url: BASE }])
})

/** Holds the link's loading prefetch and the page's own request until each is let go. */
async function hold(page: Page, path: string) {
  let release = { prefetch: () => {}, page: () => {} }
  const free = {
    prefetch: new Promise<void>((done) => { release = { ...release, prefetch: done } }),
    page: new Promise<void>((done) => { release = { ...release, page: done } }),
  }
  let sent = () => {}
  const prefetching = new Promise<void>((done) => { sent = done })
  await page.route((url) => url.pathname === path, async (route: Route) => {
    const headers = route.request().headers()
    if (!headers.rsc || headers['next-router-segment-prefetch']) return route.continue()
    const kind = headers['next-router-prefetch'] ? 'prefetch' : 'page'
    if (kind === 'prefetch') sent()
    await free[kind]
    await route.continue()
  })
  return { prefetching, release }
}

test('a click while the link is being prefetched shows the skeleton, then the page', async ({ page }) => {
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: /Recent strong performers/ }).first(), THESIS_ADDRESS)
  const { prefetching, release } = await hold(page, '/lab/compare')
  await openByAddress(page, page.getByRole('link', { name: /^Open single run/ }).first(), RUN_ADDRESS)
  const link = page.locator('[data-compare-entry]')
  await link.scrollIntoViewIfNeeded()
  await prefetching
  await link.click()
  release.prefetch()
  await expect(page.getByText('Loading the comparison…')).toBeAttached()
  release.page()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
})
