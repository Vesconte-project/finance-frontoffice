import { expect, test } from '@playwright/test'

/** What the browser tab says, as Next resolves it from the root template and each page's own title. */
const TITLES: ReadonlyArray<readonly [path: string, title: string]> = [
  ['/', 'Vesconte'],
  ['/calendar', 'Calendar · Vesconte'],
  ['/calendar/earnings', 'Earnings calendar · Vesconte'],
  ['/pricing', 'Pricing · Vesconte'],
  ['/faq', 'FAQ · Vesconte'],
  ['/picks/weekly', "This week's ranking · Vesconte"],
  ['/markets/network', 'Correlation · Vesconte'],
  ['/picks/income', 'Income ranking · Vesconte'],
  // The overview shares the layout's segment, so it writes its ticker itself; the tabs take it from the layout.
  ['/stocks/QAS', 'QAS · Qa Short stock · Vesconte'],
  ['/stocks/qas/financials', 'QAS Financials · Vesconte'],
  ['/stocks/QAM/valuation', 'QAM Valuation · Vesconte'],
  ['/stocks/QAS/relationships', 'QAS Relationships · Vesconte'],
  // One address, three jobs: the tab says the same as the heading.
  ['/lab/new', 'New thesis · Vesconte'],
  ['/lab/new?thesis=none&edit=1', 'Edit thesis · Vesconte'],
  ['/lab/new?again=none', 'Test again · Vesconte'],
  ['/calendar/no-such-kind', 'Not found · Vesconte'],
  ['/no-such-page', 'Not found · Vesconte'],
]

for (const [path, title] of TITLES) {
  test(`${path} is titled "${title}"`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
  })
}

test('the title follows the reader from one company tab to the next', async ({ page }) => {
  await page.goto('/stocks/QAS')
  await expect(page).toHaveTitle('QAS · Qa Short stock · Vesconte')
  await page.locator('a[href="/stocks/QAS/financials"]').first().click()
  await expect(page).toHaveURL(/\/stocks\/QAS\/financials$/)
  await expect(page).toHaveTitle('QAS Financials · Vesconte')
})

test('Open Graph carries the brand too, and the homepage says there what the site is', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Vesconte · Market research, signals, and context')
  await page.goto('/faq')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'FAQ · Vesconte')
})
