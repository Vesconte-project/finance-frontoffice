import { expect, test, type Page } from '@playwright/test'

/** The companies of a country on a backend's answers (e2e/fixtures/instrument-market-companies.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const list = (page: Page) => page.locator('[data-company-list]')
const names = (page: Page) => list(page).getByRole('link').allTextContents()
const TABS = ['', '/companies'] as const
/** Many, three, none, ten, and one that failed. At the reader's limit there is one message for the tab, and its other blocks go. */
const LATE = ['vietnam', 'qa-place-1', 'qa-place-2', 'qa-place-5', 'egypt']

for (const width of [1440, 768, 360]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`many, three, none and no answer fit, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const slug of ['qa-north', 'qa-south', 'iceland', 'egypt', 'qa-century', 'qa-north?currency=CHF']) for (const tab of TABS) {
      const [country, money = ''] = slug.split(/(?=\?)/), path = `/countries/${country}${tab}${money}`
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      // Nothing of a panel runs past its padding.
      expect(await page.evaluate(() => [...document.querySelectorAll('[data-company-list], [aria-label="Market readings"]')].flatMap((node) => {
        const edge = node.getBoundingClientRect().right
        return [...node.querySelectorAll('li, a, strong, span, small, button')].filter((inside) => inside.getBoundingClientRect().width > 1 && inside.getBoundingClientRect().right > edge + 1).map((inside) => `${inside.tagName} ${inside.textContent}`)
      })), path).toEqual([])
    }
    expect(seen).toEqual([])
  })
}

for (const width of [1440, 768, 700, 320]) {
  test(`an answer that comes late moves nothing, whatever it says, ${width} wide`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 900 })
    // In letters a fiftieth of their size further apart than here, because they are wider on some machines: the room has to hold there too.
    // The top of every chapter, each time one of them changes, once the fonts are here.
    await page.addInitScript(() => {
      const kept = window as unknown as { tops: Record<string, number[]> }
      kept.tops = {}
      const wider = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(wider) }
      wider()
      const look = () => {
        if (document.fonts.status === 'loaded') for (const node of document.querySelectorAll<HTMLElement>('[data-research-chapter]')) {
          if (!node.offsetParent) continue
          const name = node.dataset.researchChapter!, top = Math.round(node.getBoundingClientRect().top + scrollY), tops = (kept.tops[name] ??= [])
          if (Math.abs((tops.at(-1) ?? Infinity) - top) > 1) tops.push(top)
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    for (const slug of LATE) for (const tab of TABS) {
      const path = `/countries/${slug}${tab}`
      await page.goto(path)
      await expect(page.locator('[data-kept]').first(), path).toBeVisible()
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
      await page.waitForTimeout(400)
      const tops = await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops)
      expect(Object.entries(tops).filter(([, seen]) => seen.length > 1), path).toEqual([])
    }
  })
}

test('the market is a land by industry, and a company of it opens its page', async ({ page }) => {
  await page.goto('/countries/qa-north')
  const map = chapter(page, 'market-map')
  await expect(map).toContainText('240 companies, 11 industries')
  await expect(map).toContainText('20 more have no market value.')
  await expect(map.getByRole('link', { name: /Open QN001/ })).toHaveAttribute('href', '/stocks/QN001')
  await expect(page.getByRole('list', { name: 'Market readings' }).getByRole('listitem')).toHaveCount(4)
})

test('the list is read a hundred at a time, by sector, order and place, and the choices stay on what is drawn', async ({ page }) => {
  await page.goto('/countries/qa-north/companies')
  const rows = list(page)
  await rows.getByRole('button', { name: 'Show 100', exact: true }).click()
  await rows.getByRole('button', { name: 'Show 100 more' }).click()
  await expect(rows.getByRole('button', { name: 'Show 60 more' })).toBeVisible()
  await rows.getByRole('button', { name: 'Show 60 more' }).click()
  await expect(rows.getByRole('button', { name: /more$/ })).toHaveCount(0)
  const all = await names(page)
  expect(all.length).toBeGreaterThan(250)

  await rows.getByRole('button', { name: /^Dividend yield/ }).click()
  await expect(rows.getByRole('columnheader', { name: /Dividend yield/ })).toHaveAttribute('aria-sort', 'descending')
  await expect(rows).not.toHaveAttribute('aria-busy')
  expect((await names(page))[0]).not.toBe(all[0])

  await chapter(page, 'list').getByLabel('Sector').selectOption({ label: 'Technology' })
  await expect(chapter(page, 'list')).toContainText(/\d+ companies, in US dollars/)
  await expect(rows.getByRole('row').nth(1)).toContainText('Technology')

  await chapter(page, 'list').getByRole('radio', { name: 'Listed in the country' }).click()
  await expect(chapter(page, 'list')).toContainText('330 companies, in US dollars')
  await expect(rows.getByRole('columnheader', { name: 'Country' })).toBeVisible()
})

test('a list that changes between two pages starts again from its first', async ({ page }) => {
  await page.goto('/countries/nigeria/companies')
  const rows = list(page)
  await rows.getByRole('button', { name: 'Show 100', exact: true }).click()
  await rows.getByRole('button', { name: 'Show 100 more' }).click()
  await expect(rows.getByRole('status')).toHaveText('The list changed while you read it. It starts again here.')
  await expect(rows.getByRole('row')).toHaveCount(101)
  await rows.getByRole('button', { name: 'Show 100 more' }).click()
  await expect(rows.getByRole('row')).toHaveCount(201)
  await expect(rows.getByRole('status')).toHaveCount(0)
})

test('an answer to an earlier choice is not drawn over a later one, and one of a list that is gone is asked for again', async ({ page }) => {
  const asked: string[] = []
  let slow = false
  await page.route('**/market-companies?**', async (route) => {
    const sort = new URL(route.request().url()).searchParams.get('sort')!
    asked.push(sort)
    if (slow && sort === 'dividendYield') await new Promise((done) => { setTimeout(done, 1500) })
    await route.continue()
  })
  await page.goto('/countries/nigeria/companies')
  const rows = list(page), by = (name: RegExp) => rows.getByRole('button', { name }), sorted = (name: RegExp) => expect(rows.getByRole('columnheader', { name })).toHaveAttribute('aria-sort', /ending$/)
  await by(/^Dividend yield/).click()
  await sorted(/^Dividend yield/)
  await expect(rows).not.toHaveAttribute('aria-busy')
  await by(/^Market value/).click()
  await by(/^Dividend yield/).click()
  await sorted(/^Dividend yield/)
  expect(asked, 'a choice that was read is not asked for twice').toEqual(['dividendYield'])
  await by(/^Market value/).click()
  await rows.getByRole('button', { name: 'Show 100', exact: true }).click()
  await rows.getByRole('button', { name: 'Show 100 more' }).click()
  await expect(rows.getByRole('status')).toHaveText('The list changed while you read it. It starts again here.')
  asked.length = 0
  slow = true
  const late = page.waitForResponse((answer) => answer.url().includes('sort=dividendYield'))
  await by(/^Dividend yield/).click()
  await by(/^Company/).click()
  await sorted(/^Company/)
  await expect(rows).not.toHaveAttribute('aria-busy')
  const first = (await names(page))[0]
  await late
  await page.waitForTimeout(300)
  expect(asked).toEqual(['dividendYield', 'name'])
  await sorted(/^Company/)
  expect((await names(page))[0]).toBe(first)
})

test('rows that do not come leave the list as it was, with a way to ask again', async ({ page }) => {
  await page.goto('/countries/qa-north/companies')
  await expect(list(page).getByRole('link').first()).toBeVisible()
  const before = await names(page)
  await list(page).getByRole('button', { name: /^P\/E/ }).click()
  await expect(list(page)).toContainText('That list didn’t load')
  expect(await names(page)).toEqual(before)
  await expect(list(page).getByRole('columnheader', { name: /Market value/ })).toHaveAttribute('aria-sort', 'descending')
  await expect(list(page).getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('the list is used with the keys', async ({ page }) => {
  await page.goto('/countries/qa-north/companies')
  const place = chapter(page, 'list').getByRole('radio', { name: 'Based in the country' })
  await place.focus()
  await page.keyboard.press('ArrowRight')
  await expect(chapter(page, 'list')).toContainText('330 companies, in US dollars')
  await expect(chapter(page, 'list').getByRole('radio', { name: 'Listed in the country' })).toBeFocused()
  await list(page).getByRole('button', { name: /^Company/ }).focus()
  await page.keyboard.press('Enter')
  await expect(list(page).getByRole('columnheader', { name: /^Company/ })).toHaveAttribute('aria-sort', 'ascending')
  await expect(list(page).getByRole('button', { name: /^Company/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(list(page).locator(':focus-visible')).toHaveCount(1)
})
