import { expect, test, type Page } from '@playwright/test'
import { heightOf, topsOf } from './fixtures/late-room'

/** The Property tab of a country: its figures, what is still to come and what no source here has (e2e/fixtures/instrument-property.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const homes = (slug = 'qa-homes') => `/countries/${slug}/property`
const REAL = ['prices', 'regions', 'rates', 'incomes', 'average', 'types', 'loans', 'commercial', 'investment', 'taxes', 'others', 'companies'], TO_COME = ['payment', 'share', 'sold', 'licensed']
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
    await expect(chapter(page, id), id).toContainText(id === 'companies' ? 'Source: company filings' : id === 'average' ? 'Source: BIS, Detailed residential property prices (WS_DPP), from: Statistics Netherlands (CBS)' : 'Source: Qa')
  }
  const prices = chapter(page, 'prices'), change = prices.locator('[data-chart-headline]')
  await expect(change).toContainText('since Q1 1988')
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
  // A price says which homes it is of, how they were priced, per what and when.
  await expect(chapter(page, 'average')).toContainText(/Prices paid per home, average of each month.*Existing homes.*€508,000.*Oct 2026/)
  await expect(chapter(page, 'average')).toContainText('Existing homes, no new ones, in the whole country, at the prices paid.')
  // The two parts of the new loans, with their month, and the euro area beside the country.
  const types = chapter(page, 'types')
  await expect(types).toContainText(/Variable or fixed up to 1 year.*Qa Homes.*12\.3%.*Euro area.*17\.2%.*Oct 2026/)
  await expect(types).toContainText('Fixed for more than 1 year at first, Qa Homes: 87.7% in Oct 2026')
  // A quarter without all of its months is no zero, and says why.
  await chapter(page, 'loans').getByText('Table', { exact: true }).click()
  await expect(chapter(page, 'loans')).toContainText('Not all months published')
  expect(seen).toEqual([])
})

test('types of loans that end months before the euro area’s are set beside it in their own month', async ({ page }) => {
  await page.goto(homes('denmark'))
  const types = chapter(page, 'types')
  await expect(types.locator('[data-chart-headline]')).toContainText(/Qa Behind Homes.*Euro area.*Jul 2026/)
  await expect(types).toContainText('Qa Behind Homes: 102 of 283 months not published')
  await expect(types.locator('[data-series-gap]')).toHaveCount(0)
  await expect(types).toContainText(/Fixed for more than 1 year at first, Qa Behind Homes: [\d.]+% in Jul 2026/)
  await expect(types).toContainText('in euros and in the country’s own money, renegotiated ones included')
  await expect(types).not.toContainText('Oct 2026')
})

test('one month alone of the types of loans is said without a chart', async ({ page }) => {
  await page.goto(homes('qa-homes-one'))
  await expect(chapter(page, 'types')).toContainText('Variable or fixed up to 1 year, Qa One Month Homes: 12.3% in Oct 2026')
  await expect(chapter(page, 'types').locator('[data-series-chart]')).toHaveCount(0)
})

test('what no source here has is said, a backend without the lines did not load, and the page stands', async ({ page }) => {
  await page.goto(homes('qa-homes-few'))
  await expect(chapter(page, 'prices')).toContainText('Not back at its earlier level by Q2 2026.')
  await expect(chapter(page, 'commercial')).toContainText('Offices alone, without shops or industry.')
  await expect(chapter(page, 'average')).toContainText(/Appraised values per m², average of each quarter.*Homes.*€2,3\d\d.*Q2 2026/)
  await expect(chapter(page, 'average')).toContainText('at the values given by appraisers, not the prices paid')
  await expect(chapter(page, 'investment')).not.toContainText('EU average')
  for (const id of ['rates', 'incomes', 'types', 'loans', 'taxes']) await expect(chapter(page, id), id).toContainText(NO_FIGURES)
  await page.goto(homes('qa-homes-none'))
  await expect(chapter(page, 'average')).toContainText(NO_FIGURES)
  await expect(chapter(page, 'others')).toContainText('Qa No Homes is not among them.')
  await page.goto(homes('qa-homes-old'))
  await expect(chapter(page, 'prices')).toContainText('House prices didn’t load')
  await expect(chapter(page, 'rates')).toContainText('Loan rates didn’t load')
  await expect(page.getByText(NO_FIGURES)).toHaveCount(0)
  // What was never on the page is still to come.
  for (const id of ['average', 'types', 'commercial', 'investment', 'taxes']) await expect(chapter(page, id).locator('[data-being-built="true"]'), id).toHaveCount(1)
  await expect(chapter(page, 'others')).toContainText('Ten years to Q2 2026')
})

// Letters are a little wider or narrower on another machine, and a line then takes a second row.
for (const [width, height, letters] of [[1440, 900, 0], [1024, 900, 0], [768, 900, 0], [768, 900, 0.1], [390, 700, 0], [320, 700, 0]] as const) test(`an answer that comes late keeps the page where it is, ${width} wide${letters ? `, letters ${letters} px wider` : ''}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  if (letters) await page.addInitScript((wider) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`* { letter-spacing: ${wider}px !important }`)
    document.adoptedStyleSheets = [sheet]
  }, letters)
  await page.goto(homes('portugal'), { waitUntil: 'commit' })
  const ids = ['prices', 'regions', 'rates', 'incomes', 'average', 'types', 'loans', 'commercial', 'investment', 'taxes', 'others', 'companies']
  const before = await topsOf(page, ids, true, 'prices'), after = await topsOf(page, ids, false)
  for (const [at, id] of ids.entries()) expect(Math.abs((after[at] - after[0]) - (before[at] - before[0])), `${id}: ${before} ${after}`).toBeLessThanOrEqual(8)
})

for (const width of [1440, 1024, 390]) test(`types of loans with many months missing keep the place of the line that counts them, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(homes('czechia'), { waitUntil: 'commit' })
  const before = await heightOf(page, 'types', true), after = await heightOf(page, 'types', false)
  await expect(chapter(page, 'types')).toContainText('Qa Late Behind Homes: 102 of 283 months not published')
  expect(Math.abs(after - before), `${before} ${after}`).toBeLessThanOrEqual(8)
})

for (const width of [1440, 1024, 768, 390, 320]) test(`the average price of appraised homes keeps the place that its longer words take, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(homes('spain'), { waitUntil: 'commit' })
  const before = await heightOf(page, 'average', true)
  // The room stays under what came and is a panel too, so the second look waits for the words.
  await expect(chapter(page, 'average')).toContainText('from: the ministry of Spain in charge of housing')
  const after = await heightOf(page, 'average', false)
  expect(Math.abs(after - before), `${before} ${after}`).toBeLessThanOrEqual(8)
})

test('a late country without regions keeps no place of a map for them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto(homes('qa-homes-late'), { waitUntil: 'commit' })
  const ids = ['regions', 'incomes'], before = await topsOf(page, ids, true, 'prices'), after = await topsOf(page, ids, false)
  await expect(chapter(page, 'regions').locator('[data-being-built="true"]')).toHaveCount(1)
  expect(before[1] - before[0]).toBeLessThan(400)
  expect(Math.abs((after[1] - after[0]) - (before[1] - before[0]))).toBeLessThanOrEqual(8)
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

for (const width of [1440, 768, 390, 360]) test(`property companies that come late, or none, keep their room, ${width} wide`, async ({ page }) => {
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

test('a rate of new loans with the commissions in it says so, and stands without the euro area', async ({ page }) => {
  await page.goto(homes('qa-homes-asked'))
  const rates = chapter(page, 'rates')
  await expect(rates).toContainText('Recurring commissions included, set-up fees not. Only loans whose rate was agreed for the first time.')
  await expect(rates).not.toContainText(/renegotiated|euro area/)
})
