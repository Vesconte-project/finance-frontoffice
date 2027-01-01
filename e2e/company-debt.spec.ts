import { expect, test, type Page } from '@playwright/test'

/** What the companies of a credit market owe: the years ahead, and the debt beside the profit (e2e/fixtures/instrument-company-debt.mjs). */

const DEBT = '/credit/qa-debt'
const ahead = (page: Page) => page.getByRole('region', { name: 'Debt maturities' }).filter({ visible: true })
const carry = (page: Page) => page.locator('[data-research-chapter="carry"]').filter({ visible: true })
const rows = (page: Page) => carry(page).getByRole('table', { name: 'Companies and debt' }).getByRole('row').filter({ has: page.getByRole('rowheader') })

test('both blocks fit a computer and a phone, light and dark, without an error', async ({ page }) => {
  test.setTimeout(120_000)
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [path, block] of [[`${DEBT}/refinancing`, ahead], [`${DEBT}/companies`, carry], [`${DEBT}-few/refinancing`, ahead], [`${DEBT}-unread/companies`, carry]] as const) {
      await page.goto(path)
      await expect(block(page)).toBeVisible()
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} ${width} ${colorScheme}`).toBeLessThanOrEqual(0)
        const out = await block(page).evaluate((node) => { const { left, right } = node.getBoundingClientRect(); return [...node.querySelectorAll('p, li, td, th, svg, button')].filter((one) => { const box = one.getBoundingClientRect(); return box.width > 1 && (box.left < left - 1 || box.right > right + 1) }).map((one) => one.textContent) })
        expect(out, `${path} ${width} ${colorScheme}`).toEqual([])
      }
    }
  }
  expect(seen).toEqual([])
})

test('the arrow keys read each year, and the last column has every later one', async ({ page }) => {
  await page.goto(`${DEBT}/refinancing`)
  const chart = ahead(page).getByRole('slider', { name: 'Debt to repay by year' })
  // The fixture's years stay and today moves on: the year that it is says that a part may be repaid by now, and no other does.
  const now = new Date().getUTCFullYear(), due = (year: number) => new RegExp(`^Due in ${year}, \\d+ companies${year === now ? ', some may be repaid by now' : ''}: To repay \\$`)
  await chart.focus()
  await page.keyboard.press('Home')
  await expect(chart).toHaveAttribute('aria-valuetext', due(2026))
  await page.keyboard.press('ArrowRight')
  await expect(chart).toHaveAttribute('aria-valuetext', due(2027))
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Due after 2030, .*every later year together/)
})

test('the list takes another order and the next companies from the backend, by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${DEBT}/companies`)
  await expect(rows(page).first()).toContainText('Qa Harbour Freight Lines Holdings')
  const order = carry(page).getByRole('button', { name: 'Interest cover', exact: true })
  await order.focus()
  await page.keyboard.press('Enter')
  await expect(carry(page).getByRole('columnheader', { name: 'Interest cover', exact: true })).toHaveAttribute('aria-sort', 'ascending')
  // Those with no profit to cover it are first.
  await expect(rows(page).first().locator('[data-reason="No profit"]').first()).toBeVisible()
  await carry(page).getByRole('button', { name: 'Show 100' }).click()
  await carry(page).getByRole('button', { name: 'Show 40 more' }).press('Enter')
  await expect(rows(page)).toHaveCount(140)
  await carry(page).getByRole('button', { name: 'Debt', exact: true }).press('Enter')
  await carry(page).getByRole('button', { name: 'Show 40 more' }).press('Enter')
  await expect(rows(page).filter({ hasText: 'with leases' })).toHaveCount(10)
})

test('another order that does not load leaves the rows, and a phone has the same orders', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${DEBT}/companies`)
  await page.route('**/api/instruments/*/debt?*', (route) => route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }))
  await carry(page).getByRole('combobox', { name: 'Order' }).selectOption({ label: 'Debt to profit' })
  await expect(carry(page).getByText('That list', { exact: false }).first()).toBeVisible()
  await expect(rows(page).first()).toContainText('Qa Harbour Freight Lines Holdings')
  await page.unroute('**/api/instruments/*/debt?*')
  await carry(page).getByRole('button', { name: 'Try again' }).click()
  await expect(rows(page).first().locator('[data-reason="No profit"]').first()).toBeVisible()
})

test('a market without the answer keeps both places, and one that failed can be tried again', async ({ page }) => {
  await page.goto(`${DEBT}-old/refinancing`)
  await expect(page.locator('[data-being-built]').filter({ hasText: 'How much debt US companies have to repay in each year ahead, from their own accounts.' })).toBeVisible()
  await page.goto(`${DEBT}-old/companies`)
  await expect(carry(page).locator('[data-being-built]')).toBeVisible()
  await page.goto(`${DEBT}-down/companies`)
  await expect(carry(page).getByRole('button', { name: 'Try again' })).toBeVisible()
})

const stub = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`
/** Each late answer with a block that does not wait for it. An answer is of one test, by its width: no other lets it go. */
const lending = (page: Page) => page.locator('[data-research-chapter="door"]').filter({ visible: true }), funds = (page: Page) => page.locator('[data-research-chapter="funds"]').filter({ visible: true })
const late = (width: number) => [...['', '-none', '-down'].flatMap((way) => [[`qa-debt-late${way}-${width}`, 'refinancing', lending], [`qa-debt-late${way}-${width}`, 'companies', funds]] as const), [`qa-lending-late-${width}`, 'refinancing', (page: Page) => page.locator('[data-being-built]').filter({ hasText: 'Debt maturities', visible: true })]] as const

for (const width of [1440, 768, 390, 320]) test(`a late answer holds back no other block and moves no chapter, whatever it says, ${width} wide`, async ({ page, request }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width, height: 900 })
  // The top of every chapter each time it changes, once the fonts are here.
  await page.addInitScript(() => {
    const kept = window as unknown as { tops: Record<string, number[]> }
    kept.tops = {}
    const look = () => {
      if (document.fonts.status === 'loaded') for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
        if (!node.offsetParent) continue
        const top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[node.dataset.researchChapter!] ??= [])
        if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  const moved: Record<string, unknown> = {}
  for (const [slug, tab, other] of late(width)) {
    const path = `/credit/${slug}/${tab}`, busy = page.locator('[aria-busy="true"]')
    await page.goto(path, { waitUntil: 'commit' })
    // The other block is here with what it says, not only its place, while the late one still waits: its answer is held back until then.
    await expect(other(page), path).toBeVisible({ timeout: 20_000 })
    await expect(other(page).locator('[aria-busy="true"]'), `${path}: the other block came first`).toHaveCount(0)
    await expect(busy, path).toHaveCount(1)
    expect((await (await request.post(`${stub}/__qa/held?instrument=credit:${slug}`)).json()).released, `${path}: its answer was still held`).toBe(1)
    await expect(busy, path).toHaveCount(0, { timeout: 20_000 })
    await page.waitForTimeout(300)
    const away = Object.entries(await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops)).filter(([, seen]) => seen.length > 1)
    if (away.length) moved[path] = away
  }
  expect(moved).toEqual({})
})
