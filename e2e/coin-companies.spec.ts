import { expect, test, type Page } from '@playwright/test'

/** The companies that hold a coin, under its funds on the tab "Funds and companies" (e2e/fixtures/instrument-coin-companies.mjs). */

const at = (coin: string, asked = '') => `/crypto/${coin}/funds-companies${asked}`
const HELD = at('qa-held')
/** The panel of the companies, where it is seen (as in coin-funds.spec.ts). */
const block = (page: Page, name = 'Qa Held') => page.getByRole('region', { name: `${name} companies`, exact: true }).filter({ visible: true })
const rows = (page: Page, name?: string) => block(page, name).getByRole('listitem')
const funds = (page: Page, name = 'Qa Held') => page.getByRole('region', { name: `${name} funds`, exact: true }).filter({ visible: true })

for (const width of [1440, 1024, 768, 480, 390, 320]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`the companies of a coin stand under its funds and fit the screen, ${width} wide, ${colorScheme}`, async ({ page }) => {
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const [path, name, count] of [[HELD, 'Qa Held', 7], [at('qa-held-one', '?currency=EUR'), 'Qa Held One', 1]] as const) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(rows(page, name), path).toHaveCount(count)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      const out = await block(page, name).locator('li > div > div').evaluateAll((all) => all.filter((cell) => !cell.querySelector('[data-missing-value]') && cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent))
      expect(out, path).toEqual([])
      // What is said under a name never runs into it, however many lines the name takes.
      expect(await block(page, name).getByRole('listitem').evaluateAll((all) => all.flatMap((row) => { const said = row.querySelector('a + span'), link = said?.previousElementSibling; if (!said || !link) return []; const text = document.createRange(); text.selectNodeContents(link); return said.getBoundingClientRect().top - text.getBoundingClientRect().bottom < -1 ? [link.textContent] : [] })), path).toEqual([])
      const [over, under] = [(await funds(page, name).boundingBox())!, (await block(page, name).boundingBox())!]
      expect([under.y >= over.y + over.height, Math.round(under.width)], path).toEqual([true, Math.round(over.width)])
    }
    expect(seen).toEqual([])
  })
}

test('each bar is as long as its coins beside the largest, and none has no bar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(HELD)
  const row = (name: string) => rows(page).filter({ hasText: name }), wide = async (name: string) => (await row(name).locator('[data-size-bar]').boundingBox())!.width
  expect(Math.abs(await wide('Qa Treasury') / await wide('Qa Harbour') - 12_034.5678 / 41_250)).toBeLessThan(0.01)
  for (const name of ['Qa Former Holder', 'Qa Payments', 'Qa Quiet', 'Qa Uneven']) await expect(row(name).locator('[data-size-bar]'), name).toHaveCount(0)
})

test('a row is read out with its days, its report and the later one that could not be read, each with its link', async ({ page }) => {
  await page.goto(HELD)
  await expect(rows(page).filter({ hasText: 'Qa Treasury Corp' })).toMatchAriaSnapshot(`
    - listitem:
      - link "Qa Treasury Corp":
        - /url: /stocks/QHTRE
      - link "A later report, filed on Nov 12, 2026, could not be read":
        - /url: https://example.org/filings/qhtre/10q-later
      - text: /Coins held 12,034\\.57 Jun 30, 2026 Value that day \\$992\\.4M Jun 30, 2026 Report/
      - link "10-K of Qa Treasury Corp":
        - /url: https://example.org/filings/qhtre/10k
      - text: filed Aug 14, 2026
  `)
  const silent = rows(page).filter({ hasText: 'Qa Payments Group' })
  await expect(silent).toContainText('gives no number for this coin.')
  await silent.getByRole('button', { name: 'Coins of Qa Payments Group: Not stated', exact: true }).click()
  await expect(page.getByRole('tooltip')).toContainText('Not stated')
})

test('a long list opens short, and says how many there are', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(at('qa-held-many'))
  await expect(rows(page, 'Qa Held Many')).toHaveCount(12)
  await expect(block(page, 'Qa Held Many')).toContainText('These are the first 60 of 70.')
  await block(page, 'Qa Held Many').getByRole('button', { name: 'Show all 60' }).click()
  await expect(rows(page, 'Qa Held Many')).toHaveCount(60)
})

test('companies that come late move nothing under them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(at('qa-held-late'), { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('[data-research-chapter]').filter({ visible: true })).toHaveCount(0)
  await expect(rows(page, 'Qa Held Late')).toHaveCount(7, { timeout: 20_000 })
})

test('without a reviewed company the place waits, and one that fails leaves the funds', async ({ page }) => {
  await page.goto(at('qa-held-none'))
  await expect(page.locator('[data-being-built]').filter({ visible: true, has: page.getByRole('heading', { name: 'Qa Held None companies', exact: true }) })).toBeVisible()
  for (const [coin, name] of [['qa-held-broken', 'Qa Held Broken'], ['qa-held-unread', 'Qa Held Unread']]) {
    await page.goto(at(coin))
    await expect(page.getByRole('main').getByText(`${name} companies didn’t load`).filter({ visible: true }).first(), coin).toBeVisible({ timeout: 20_000 })
    await expect(funds(page, name).getByRole('listitem').first(), coin).toBeVisible()
  }
  await page.goto(at('qa-held-alone'))
  await expect(rows(page, 'Qa Held Alone').first()).toBeVisible()
})
