import { expect, test } from './fixtures/test'

test('Company facts open the page of the home country, and of the country of the exchange when it is another', async ({ page }, testInfo) => {
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/stocks/QAM/business')
    const facts = page.locator('#how-it-works dl')
    await expect(facts.locator('dt')).toHaveText(['Type', 'Exchange', 'Based in', 'Listed in'])
    await expect(facts.getByRole('link', { name: 'US', exact: true })).toHaveAttribute('href', '/countries/qa-south')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
    await facts.screenshot({ path: testInfo.outputPath(`facts-${width}.png`) })
  }
  await page.locator('#how-it-works dl').getByRole('link', { name: 'Qa North', exact: true }).click()
  await page.waitForURL(/\/countries\/qa-north$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Qa North')
})

test('a company whose countries the backend does not send has no such lines', async ({ page }) => {
  await page.goto('/stocks/QAS/business')
  await expect(page.locator('#how-it-works dl dt').first()).toHaveText('Type')
  await expect(page.locator('#how-it-works dl')).not.toContainText(/Based in|Listed in/)
})
