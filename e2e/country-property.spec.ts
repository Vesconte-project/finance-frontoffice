import { expect, test, type Page } from '@playwright/test'

/** The Property tab of a country: its figures, what is still to come and what no source here has (e2e/fixtures/instrument-property.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const homes = (slug = 'qa-homes') => `/countries/${slug}/property`
const REAL = ['prices', 'regions', 'rates', 'incomes', 'loans', 'commercial', 'investment', 'taxes', 'others', 'companies'], TO_COME = ['average', 'payment', 'types', 'share', 'sold', 'licensed']
const NO_FIGURES = 'None of the sources used here has this for the country.'

test('the tab is reached from the page of the country, and each block is real or says what it will show', async ({ page }) => {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await page.goto('/countries/qa-homes')
  await page.getByRole('navigation').getByRole('link', { name: 'Property', exact: true }).click()
  await expect(page).toHaveURL(/\/countries\/qa-homes\/property$/)
  await expect(page).toHaveTitle(/^Qa Homes Property/)
  for (const id of TO_COME) await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(1)
  for (const id of REAL) {
    await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(0)
    await expect(chapter(page, id), id).toContainText(id === 'companies' ? 'Source: company filings' : 'Source: Qa')
  }
  const prices = chapter(page, 'prices'), change = prices.locator('[data-chart-headline]')
  await expect(change).toContainText('in 20 years')
  await prices.getByRole('radio', { name: '5Y' }).or(prices.getByRole('button', { name: '5Y' })).first().click()
  await expect(change).toContainText('in 5 years')
  await chapter(page, 'others').getByRole('button', { name: /Show all/ }).click()
  await expect(chapter(page, 'others').getByRole('link', { name: /Qa Few Homes/ })).toHaveAttribute('href', homes('qa-homes-few'))
  // The measure of the other countries is chosen with the keyboard too, and each has its own unit and period.
  const others = chapter(page, 'others'), measure = others.getByRole('radio', { name: 'House prices' })
  await measure.focus()
  await page.keyboard.press('ArrowRight')
  await expect(others.getByRole('radio', { name: 'Public investment' })).toBeChecked()
  await expect(others).toContainText('2025, of the 41 countries with that year.')
  await expect(chapter(page, 'commercial')).toContainText('All commercial property in the country, in one figure.')
  // A quarter without all of its months is no zero, and says why.
  await chapter(page, 'loans').getByText('Table', { exact: true }).click()
  await expect(chapter(page, 'loans')).toContainText('Not all months published')
  expect(seen).toEqual([])
})

test('what no source here has is said, a backend without the lines did not load, and the page stands', async ({ page }) => {
  await page.goto(homes('qa-homes-few'))
  await expect(chapter(page, 'prices')).toContainText('Not back at its earlier level by Q2 2026.')
  await expect(chapter(page, 'commercial')).toContainText('Offices alone, without shops or industry.')
  await expect(chapter(page, 'investment')).not.toContainText('EU average')
  for (const id of ['rates', 'incomes', 'loans', 'taxes']) await expect(chapter(page, id), id).toContainText(NO_FIGURES)
  await page.goto(homes('qa-homes-none'))
  await expect(chapter(page, 'others')).toContainText('Qa No Homes is not among them.')
  await page.goto(homes('qa-homes-old'))
  await expect(chapter(page, 'prices')).toContainText('House prices didn’t load')
  await expect(chapter(page, 'rates')).toContainText('Loan rates didn’t load')
  await expect(page.getByText(NO_FIGURES)).toHaveCount(0)
  // What was never on the page is still to come.
  for (const id of ['commercial', 'investment', 'taxes']) await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(1)
  await expect(chapter(page, 'others')).toContainText('Ten years to Q2 2026')
})

test('an answer that comes late keeps the page where it is', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(homes('qa-homes-late'), { waitUntil: 'commit' })
  const ids = ['regions', 'commercial', 'taxes', 'others', 'companies']
  // Where each chapter begins, in one look at the page: React can take a place away between finding it and measuring it.
  const tops = async (waiting: boolean) => (await (await page.waitForFunction(({ ids, waiting }) => {
    const drawn = (selector: string) => [...document.querySelectorAll(selector)].filter((one) => one.getClientRects().length > 0)
    const places = ids.flatMap((id) => drawn(`[data-research-chapter="${id}"]`).slice(0, 1).map((one) => one.getBoundingClientRect().y))
    const waits = drawn(waiting ? '[data-research-chapter="prices"] [aria-busy="true"]' : '[aria-busy="true"]').length > 0
    return document.fonts.status === 'loaded' && waits === waiting && places.length === ids.length && places
  }, { ids, waiting })).jsonValue()) as number[]
  const before = await tops(true), after = await tops(false)
  for (const [at, id] of ids.entries()) expect(Math.abs(after[at] - before[at]), id).toBeLessThanOrEqual(8)
})

test('the property companies open in the order asked for, and the full list on their sector', async ({ page }) => {
  await page.goto(homes())
  const companies = chapter(page, 'companies')
  await expect(companies).toContainText('23 companies, in US dollars')
  await expect(companies.getByRole('row').filter({ visible: true })).toHaveCount(11)
  await companies.getByRole('button', { name: 'Dividend yield', exact: true }).click()
  await expect(companies.getByRole('columnheader', { name: 'Dividend yield' })).toHaveAttribute('aria-sort', 'descending')
  await companies.getByRole('link', { name: 'Full company list' }).click()
  await expect(page).toHaveURL(/\/countries\/qa-homes\/companies\?sector=Real\+Estate#list$/)
  const list = chapter(page, 'list')
  await expect(list).toContainText('23 companies, in US dollars')
  await expect(list.getByLabel('Sector')).toHaveValue('Real Estate')
  await expect(list).toBeInViewport()
  await list.getByLabel('Sector').selectOption({ label: 'All' })
  await expect(list).toContainText('260 companies, in US dollars')
  // The address follows what is drawn: a reload opens on the same list.
  await expect(page).toHaveURL(/\/countries\/qa-homes\/companies#list$/)
  await page.reload()
  await expect(list).toContainText('260 companies, in US dollars')
  for (const [label, says, word] of [['No sector', '9 companies', 'none'], ['Real Estate', '23 companies', 'Real\\+Estate']]) {
    await list.getByLabel('Sector').selectOption({ label })
    await expect(list).toContainText(says)
    await expect(page).toHaveURL(new RegExp(`\\?sector=${word}#list$`))
    await page.reload()
    await expect(list).toContainText(says)
  }
  // Which companies the list has stays with its sector.
  await list.getByRole('radio', { name: 'Listed in the country' }).click()
  await expect(page).toHaveURL(/\/companies\?set=listed#list$/)
  await list.getByLabel('Sector').selectOption({ label: 'Energy' })
  await expect(page).toHaveURL(/\/companies\?sector=Energy&set=listed#list$|\/companies\?set=listed&sector=Energy#list$/)
  await page.reload()
  await expect(list.getByRole('radio', { name: 'Listed in the country' })).toBeChecked()
  await expect(list.getByLabel('Sector')).toHaveValue('Energy')
  // The router has that address too: asking for the page again, as Retry does, keeps the last choice.
  await list.getByLabel('Sector').selectOption({ label: 'All' })
  await expect(page).toHaveURL(/\/companies\?set=listed#list$/)
  await page.evaluate(() => (window as unknown as { next: { router: { refresh(): void } } }).next.router.refresh())
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(/\/companies\?set=listed#list$/)
  await expect(list.getByRole('radio', { name: 'Listed in the country' })).toBeChecked()
  await expect(list.getByLabel('Sector')).toHaveValue('every')
  // The sector is of that list alone: it does not go along to another tab.
  await page.getByRole('navigation').getByRole('link', { name: 'Property', exact: true }).click()
  await expect(page).toHaveURL(/\/countries\/qa-homes\/property$/)
})

test('one property company, none and a failure are each said', async ({ page }) => {
  for (const [slug, says] of [['qa-homes-few', '1 company, in US dollars'], ['qa-homes-none', 'No listed company based here is known.'], ['qa-homes-down', 'Property companies didn’t load']]) {
    await page.goto(homes(slug))
    await expect(chapter(page, 'companies'), slug).toContainText(says)
  }
})

for (const width of [1440, 768, 360]) test(`property companies that come late, or none, keep their room, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  for (const slug of ['qa-homes-late', 'qa-homes-none-late']) {
    await page.goto(homes(slug), { waitUntil: 'commit' })
    // The room and what it holds, in one look, while it waits and when it is here.
    const high = async (waiting: boolean) => (await (await page.waitForFunction((waiting) => {
      const part = [...document.querySelectorAll('[data-research-chapter="companies"]')].find((one) => one.getClientRects().length > 0)
      return part && document.fonts.status === 'loaded' && !!part.querySelector('[aria-busy="true"]') === waiting && part.getBoundingClientRect().height
    }, waiting)).jsonValue()) as number
    const before = await high(true), after = await high(false)
    expect(Math.abs(after - before), slug).toBeLessThanOrEqual(8)
  }
})

test('no page is wider than the screen, in light and dark', async ({ page }) => {
  test.setTimeout(60_000)
  for (const slug of ['qa-homes', 'qa-homes-none']) {
    await page.goto(homes(slug))
    await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
    for (const width of [2200, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${slug}, ${width}, ${colorScheme}`).toBeLessThanOrEqual(0)
      }
    }
  }
})
