import { expect, test, type Page } from '@playwright/test'

/** The funds that hold the bonds of a page, a government's and those of companies (e2e/fixtures/instrument-bond-funds.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const funds = (page: Page) => page.locator('[data-research-chapter="funds"]').filter({ visible: true })
const waits = (page: Page) => funds(page).locator('[data-being-built]')
const HELD = '/yields/qa-held/stocks', LOANS = '/credit/qa-loans/companies'
/** Three of them have no fund to list. */
const NONE = ['/yields/qa-held-few/stocks', '/yields/qa-held-away/stocks', '/credit/qa-bonds/companies'], PAGES = [HELD, LOANS, '/credit/qa-loans-new/companies', ...NONE]
/** Each answer long after the page: many funds, too few, bonds that no list tells, a backend from before them, one that fails; and the two of credit. */
const LATE = [...['', '-few', '-away', '-old', '-down'].map((way) => `/yields/qa-held-long${way}/stocks`), '/credit/qa-loans-long/companies']
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})

for (const width of [1440, 1024, 768, 390, 320]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`no page is wider than the screen, and no figure leaves its place, ${width} wide, ${colorScheme}`, async ({ page }) => {
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await wider(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const path of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      const cells = funds(page).locator('li > div > div')
      if (NONE.includes(path)) await expect(cells, path).toHaveCount(0)
      else await expect(cells.first(), path).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      // What a row says stays inside its own cell. The mark of a missing figure is pressed over a wider area than it shows.
      const { read, out } = await cells.evaluateAll((all) => {
        const shown = all.filter((cell) => cell.getClientRects().length)
        return { read: shown.length, out: shown.filter((cell) => !cell.querySelector('[data-missing-value]') && cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent) }
      })
      if (!NONE.includes(path)) expect(read, path).toBeGreaterThan(2)
      expect(out, path).toEqual([])
    }
    expect(seen).toEqual([])
  })
}

for (const width of [1440, 768, 390, 320]) {
  test(`an answer that comes late moves no chapter, whatever it says, ${width} wide`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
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
    for (const path of LATE) {
      await page.goto(path, { waitUntil: 'commit' })
      await expect(funds(page).locator('[aria-busy="true"]'), path).toBeVisible()
      const place = (await funds(page).boundingBox())!.height
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
      await page.waitForTimeout(300)
      const tops = await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops), away = Object.entries(tops).filter(([, seen]) => seen.length > 1)
      expect(Object.keys(tops), path).toContain('funds')
      if (away.length) moved[path] = away
      // Without funds the place keeps its height.
      if (/-(few|away|old|down)\//.test(path)) expect(Math.abs((await funds(page).boundingBox())!.height - place), path).toBeLessThanOrEqual(1)
    }
    expect(moved).toEqual({})
  })
}

test('the bars stand under the years they are of, with the average inside the scale', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(HELD)
    // In the first group: the bar of a fund of 22.0 to 29.2 years, on a scale that ends at 30.
    const list = funds(page).getByRole('list', { name: 'Bond funds, not linked to inflation' }), row = list.getByRole('listitem').filter({ hasText: 'Qa Ladder 2028' })
    const track = (await row.getByRole('img').boundingBox())!, bar = (await row.locator('[data-held]').boundingBox())!, mark = (await row.locator('[data-average]').boundingBox())!
    const years = (x: number) => ((x - track.x) / track.width) * 30
    expect(Math.abs(years(bar.x) - 1.1)).toBeLessThan(0.1)
    expect(Math.abs(years(bar.x + bar.width) - 1.8)).toBeLessThan(width > 700 ? 0.1 : 0.4)
    expect(Math.abs(years(mark.x + mark.width / 2) - 1.4)).toBeLessThan(0.1)
    const ten = (await funds(page).getByText('10', { exact: true }).first().boundingBox())!
    expect(Math.abs(years(ten.x + ten.width / 2) - 10)).toBeLessThan(0.3)
  }
})

test('a long list opens short, and each fund opens its page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(HELD)
  const list = funds(page).getByRole('list', { name: 'Bond funds, not linked to inflation' })
  await expect(list.getByRole('listitem')).toHaveCount(5)
  await funds(page).getByRole('button', { name: 'Show all 19' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(19)
  await expect(funds(page).getByRole('list', { name: 'Bond funds, linked to inflation' }).getByRole('listitem')).toHaveCount(3)
  await expect(list.getByRole('link', { name: 'Qa Longest Government Bond Exchange-Traded Fund of the Whole Market' })).toHaveAttribute('href', '/stocks/QHXLG')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(HELD)
  await expect(list.getByRole('listitem')).toHaveCount(12)
})

test('each figure is read out with its name, on a wide screen too, where it is seen once', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(HELD)
    const row = funds(page).getByRole('listitem').filter({ hasText: 'Qa Treasury Bill ETF' })
    await expect(row).toMatchAriaSnapshot(`
      - listitem:
        - link "Qa Treasury Bill ETF"
        - img /0\\.2 years on average/
        - text: /Average years.*Yearly cost.*Size.*1 year, with payouts/
        - strong
    `)
    const label = (await row.getByText('Yearly cost', { exact: true }).boundingBox())!
    expect(label.width > 2, `${width}`).toBe(width === 390)
  }
})

test('a missing figure says why, on a press', async ({ page }) => {
  await page.goto('/credit/qa-loans-new/companies')
  await funds(page).getByRole('button', { name: /^Years of Qa Riskier Company Bond ETF: No public list/ }).click()
  await expect(page.getByRole('tooltip')).toContainText('We have no public list of what the fund owns.')
  await page.goto(LOANS)
  await expect(funds(page).getByRole('link')).toHaveCount(1)
  await expect(funds(page)).toContainText('Riskier companies')
})

test('too few funds wait, bonds that no list tells have no such chapter, and a backend from before them changes nothing', async ({ page }) => {
  for (const path of ['/yields/qa-held-few/stocks', '/yields/qa-land/stocks', '/credit/qa-bonds/companies']) { await page.goto(path); await expect(waits(page), path).toHaveCount(1) }
  await page.goto('/yields/qa-held-away/stocks')
  await expect(page.locator('[data-research-chapter="paying"]').filter({ visible: true })).toBeVisible()
  await expect(page.locator('[data-research-chapter="funds"]')).toHaveCount(0)
})

test('what is still being worked out is asked for once more, and one that never comes can be tried again', async ({ page }) => {
  await page.goto('/yields/qa-held-soon/stocks')
  await expect(funds(page)).toContainText('Qa Treasury Bill ETF', { timeout: 15_000 })
  await page.goto('/credit/qa-loans-soon/companies')
  await expect(funds(page)).toContainText('12.8', { timeout: 15_000 })
  await page.goto('/credit/qa-loans-stuck/companies')
  await expect(funds(page).getByRole('button', { name: /^Years of Qa Safer Company Bond ETF: Not available now/ })).toBeVisible({ timeout: 15_000 })
  await page.goto('/yields/qa-held-stuck/stocks')
  await expect(funds(page)).toContainText('Bond funds didn’t load', { timeout: 15_000 })
  await expect(funds(page).getByRole('button', { name: 'Try again' })).toBeVisible()
})
