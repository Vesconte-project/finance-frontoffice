import { expect, test } from '@playwright/test'

// The backend summary of QAS holds a rating and price targets of other firms. The site shows neither.
test('no page of a company shows or sends an analyst rating or a price target', async ({ page }) => {
  for (const view of ['', '/valuation', '/events', '/ownership', '/fundamentals', '/methodology']) {
    const response = await page.goto(`/stocks/QAS${view}`)
    expect(response?.status(), view).toBe(200)
    expect(await response!.text(), view).not.toMatch(/analystConsensus|analystOpinionCount|medianUpside/)
    await expect(page.locator('main'), view).not.toContainText(/price target|strong buy|analyst opinions/i)
  }
  await page.goto('/stocks/QAS/valuation')
  await expect(page.locator('#price-assumes, [id*="assumes"]').first()).toBeVisible()
  await expect(page.locator('#analysts')).toHaveCount(0)
})
