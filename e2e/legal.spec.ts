import { expect, test } from '@playwright/test'

/** Outside production every document opens as a draft, with stand-ins where the operator's details go. */
const DOCUMENTS = ['terms', 'privacy', 'cookies', 'disclosures', 'data-sources', 'notice'] as const

test('the footer leads to every legal document and to the complaints book', async ({ page }) => {
  await page.goto('/faq')
  const footer = page.locator('footer.site-footer')
  const hrefs = await footer.getByRole('navigation', { name: 'Legal' }).getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(hrefs).toEqual(DOCUMENTS.map((slug) => `/legal/${slug}`))
  await expect(footer.getByRole('link', { name: 'Livro de Reclamações' })).toHaveAttribute('href', /^https:\/\/www\.livroreclamacoes\.pt\//)
})

for (const slug of DOCUMENTS) {
  test(`/legal/${slug} is a complete, readable page on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    const response = await page.goto(`/legal/${slug}`)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-legal-draft]')).toBeVisible()
    // The text of a contract may not be smaller than 11 points (14.67px).
    const small = await page.locator('main section :is(p, li, td, th)').evaluateAll((nodes) => nodes
      .filter((node) => node.getClientRects().length > 0 && Number.parseFloat(getComputedStyle(node).fontSize) < 14.67)
      .map((node) => node.textContent?.slice(0, 60)))
    expect(small).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    // Every entry of the contents list leads to a section of the page.
    const targets = await page.locator('nav[aria-label="On this page"] a').evaluateAll((links) => links.map((link) => link.getAttribute('href')))
    expect(targets.length).toBeGreaterThan(0)
    for (const target of targets) await expect(page.locator(`section${target}`)).toHaveCount(1)
  })
}

test('a page that names the operator asks search engines to leave it out', async ({ page }) => {
  await page.goto('/legal/notice')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('an unknown legal page does not exist', async ({ page }) => {
  expect((await page.goto('/legal/no-such-document'))?.status()).toBe(404)
})

test('sign-up shows where to read the documents before opening an account', async ({ page }) => {
  await page.goto('/sign-up')
  const access = page.getByRole('region', { name: 'Account access' })
  await expect(access.getByRole('link', { name: 'Terms of service' })).toHaveAttribute('href', '/legal/terms')
  await expect(access.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/legal/privacy')
})

test('the full-screen map, which has no footer, carries the legal links in its own sheet', async ({ page }) => {
  await page.goto('/markets/network')
  await page.getByRole('button', { name: 'This map' }).click()
  await expect(page.locator('#atlas-info').getByRole('link', { name: 'Legal' })).toHaveAttribute('href', '/legal')
})
