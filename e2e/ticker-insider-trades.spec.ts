import { expect, test } from '@playwright/test'

test('what insiders bought and sold: filers by period, the newest trades, and room at every width', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/stocks/QAS/ownership')
  const chapter = page.locator('#insiders'), bought = chapter.locator('[data-insider-side="bought"]'), sold = chapter.locator('[data-insider-side="sold"]')
  await expect(chapter.getByRole('heading', { name: 'What insiders bought and sold' })).toBeVisible()
  await expect(bought).toContainText('2 filers')
  await expect(sold).toContainText('3 filers')
  await chapter.getByRole('radio', { name: '3 months' }).click()
  await expect(bought).toContainText('1 filer')
  await expect(sold).toContainText('2 filers')
  await expect(chapter.locator('[data-insider-latest] li')).toHaveCount(5)
  await expect(chapter.locator('[data-insider-latest] a').first()).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true)
    if ([390, 1440].includes(width)) await chapter.screenshot({ path: info.outputPath(`insiders-${width}.png`) })
  }
  expect(errors).toEqual([])
})

test('no trade is zero filers; not there yet is Being built; a company without a number at the SEC says so', async ({ page }) => {
  await page.goto('/stocks/QAM/ownership')
  await expect(page.locator('#insiders [data-insider-side="bought"]')).toContainText('0 filers')
  await page.goto('/stocks/QAF/ownership')
  await expect(page.locator('#insiders')).toContainText('A form could not be read.')
  await page.locator('#insiders').getByRole('radio', { name: '3 months' }).click()
  await expect(page.locator('#insiders')).not.toContainText('A form could not be read.')
  await page.goto('/stocks/QAQ/ownership')
  await expect(page.locator('#insiders [data-being-built-badge]')).toBeVisible()
  await page.goto('/stocks/QAK/ownership')
  await expect(page.locator('#insiders')).toContainText('No SEC number found for QAK')
})
