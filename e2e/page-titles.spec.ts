import { expect, test, type Page } from './fixtures/test'
import { openFeatures } from './fixtures/features'
import { hydrated } from './fixtures/hydrated'

/** What the browser tab says, as Next resolves it from the root template and each page's own title. */
const TITLES: ReadonlyArray<readonly [path: string, title: string]> = [
  ['/', 'Vesconte'],
  ['/calendar', 'Calendar · Vesconte'],
  ['/calendar/earnings', 'Earnings calendar · Vesconte'],
  ['/pricing', 'Plans · Vesconte'],
  ['/faq', 'FAQ · Vesconte'],
  ['/legal', 'Legal · Vesconte'],
  ['/legal/terms', 'Terms of service · Vesconte'],
  ['/picks/weekly', "This week's ranking · Vesconte"],
  ['/markets/network', 'Correlation · Vesconte'],
  ['/picks/income', 'Income ranking · Vesconte'],
  // The overview shares the layout's segment, so it writes its ticker itself; the tabs take it from the layout.
  ['/stocks/QAS', 'QAS · Qa Short stock · Vesconte'],
  ['/stocks/qas/financials', 'QAS Financials · Vesconte'],
  ['/stocks/QAM/valuation', 'QAM Valuation · Vesconte'],
  ['/stocks/QAS/relationships', 'QAS Relationships · Vesconte'],
  // One address, three jobs: the tab says the same as the heading.
  ['/lab/new/money', 'New thesis · Vesconte'],
  ['/lab/new/money?thesis=none&edit=1', 'Edit thesis · Vesconte'],
  ['/lab/new/money?again=none', 'Test again · Vesconte'],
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

test('a move to the same page with another query, once the page was read ahead, is titled as its heading', async ({ page, context, baseURL }) => {
  await openFeatures(context, baseURL)
  await page.goto('/lab')
  await expect(page.locator('a[href="/lab/new/money"]').first()).toBeVisible()
  await hydrated(page)
  // The page's own record of what it has read: the browser tool can miss the end of an answer that was read ahead, and then waits for ever.
  // The development server reads nothing ahead: there the moves are plain ones.
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(({ name }) => new URL(name).pathname === '/lab/new/money'), undefined, { timeout: 5_000 }).catch(() => undefined)
  const go = (to: string) => page.evaluate((address) => (window as unknown as { next: { router: { push(address: string): void } } }).next.router.push(address), to)
  for (const [to, name] of [['/lab/new/money?from=link', 'Prepared test'], ['/lab/new/money', 'New thesis'], ['/lab/new/money?from=link', 'Prepared test']]) {
    await go(to)
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    await expect(page).toHaveTitle(`${name} · Vesconte`)
  }
})

/** Records the title at every painted frame, with the address it had. An empty title makes the browser print the address. */
async function recordTitles(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = []
    const note = () => {
      const now = `${location.pathname} ${document.title}`
      if (seen.at(-1) !== now) seen.push(now)
    }
    const everyFrame = () => { note(); requestAnimationFrame(everyFrame) }
    everyFrame()
    Object.assign(window, { titlesSeen: seen })
  })
  return () => page.evaluate(() => (window as unknown as { titlesSeen: string[] }).titlesSeen)
}

/** The page's own <title> elements; an icon's <title> is an SVG one. */
const titleCount = (page: Page) => page.evaluate(() => [...document.querySelectorAll('title')].filter((el) => el instanceof HTMLTitleElement).length)

test('a company opened from search shows its ticker in the tab until its name arrives, never the address', async ({ page }) => {
  const titles = await recordTitles(page)
  await page.goto('/pricing')
  await expect(page).toHaveTitle('Plans · Vesconte')
  const search = page.getByRole('combobox', { name: /search/i }).first()
  await search.click()
  await search.fill('QAWAIT')
  await expect(page.getByRole('option', { name: /QAWAIT/ }).first()).toBeVisible()
  await search.press('Enter')
  await expect(page).toHaveTitle('QAWAIT · Qa Late Summary stock · Vesconte')
  const seen = (await titles()).filter((entry) => entry.startsWith('/stocks/QAWAIT'))
  expect(seen).not.toContain('/stocks/QAWAIT ')
  expect(seen).toContain('/stocks/QAWAIT QAWAIT · Vesconte')
  expect(seen.at(-1)).toBe('/stocks/QAWAIT QAWAIT · Qa Late Summary stock · Vesconte')
  expect(await titleCount(page)).toBe(1)

  // And from there to a page whose title needs nothing.
  await page.locator('a[href="/stocks/QAWAIT/financials"]').first().click()
  await expect(page).toHaveTitle('QAWAIT Financials · Vesconte')
  expect((await titles()).filter((entry) => entry.endsWith(' ') && entry.includes('financials'))).toEqual([])
  expect(await titleCount(page)).toBe(1)
})

test('a company opened by its address shows its ticker until its name arrives', async ({ page }) => {
  const titles = await recordTitles(page)
  await page.goto('/stocks/QAWAIT')
  await expect(page).toHaveTitle('QAWAIT · Qa Late Summary stock · Vesconte')
  const seen = await titles()
  expect(seen).toContain('/stocks/QAWAIT QAWAIT · Vesconte')
  expect(await titleCount(page)).toBe(1)
})

test('Open Graph carries the brand too, and the homepage says there what the site is', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Vesconte · Market research, signals, and context')
  await page.goto('/faq')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'FAQ · Vesconte')
})
