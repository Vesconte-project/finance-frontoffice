import { expect, test } from '@playwright/test'

// The backend summary of QAS holds a rating and price targets of other firms. The site shows neither.
// No price of QAS comes near these targets, so one of them on a page can only be the target.
const SENT = /analystConsensus|analyst_consensus|analystOpinionCount|medianUpside|401\.37|402\.91|411\.53|483\.29/
const TABS = ['', 'fundamentals', 'financials', 'valuation', 'rankings', 'events', 'relationships', 'business', 'ownership', 'ai-research', 'methodology']

for (const tab of TABS) {
  test(`${tab || 'overview'} shows and sends no analyst rating or price target`, async ({ page }) => {
    const response = await page.goto(`/stocks/QAS${tab && `/${tab}`}`)
    expect(response?.status()).toBe(200)
    expect(await response!.text()).not.toMatch(SENT)
    await expect(page.locator('main')).toBeVisible()
    await expect(page.locator('main')).not.toContainText(/price target|median target|strong buy|strong sell|analyst opinions|401\.37|402\.91|411\.53|483\.29/i)
    await expect(page.locator('#analysts')).toHaveCount(0)
  })
}

test('the card of a company sends no analyst rating or price target', async ({ request }) => {
  const response = await request.get('/api/stocks/QAS/card')
  expect(response.status()).toBe(200)
  expect(await response.text()).not.toMatch(SENT)
})
