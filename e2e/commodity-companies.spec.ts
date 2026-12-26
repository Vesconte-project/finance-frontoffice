import { expect, test, type Page } from '@playwright/test'

/** The companies of a commodity's industry: around its price, and in the months when it moved a lot (e2e/fixtures/instrument-commodity-companies.mjs). */

const around = (page: Page) => page.locator('[data-research-chapter="related"]')
const moved = (page: Page) => page.locator('[data-research-chapter="shares-moved"]')
const waits = (place: ReturnType<typeof around>) => place.locator('[data-being-built]')
const METAL = '/commodities/qa-metal', TAB = '/commodities/qa-metal/companies'
/** Each answer long after the page: all of them, too few, a backend from before them, one that fails. */
const LATE = ['', '-few', '-old', '-down'].flatMap((way) => [`/commodities/qa-metal-long${way}`, `/commodities/qa-metal-long${way}/companies`])
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
/** The top of every chapter each time it changes, once the fonts are here. */
const watched = (page: Page) => page.addInitScript(() => {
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
const movedIn = async (page: Page) => {
  const tops = await page.evaluate(() => (window as unknown as { tops: Record<string, number[]> }).tops)
  return { seen: Object.keys(tops), away: Object.entries(tops).filter(([, seen]) => seen.length > 1) }
}

for (const width of [1440, 1024, 768, 390, 320]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`no page is wider than the screen, and no word leaves its place, ${width} wide, ${colorScheme}`, async ({ page }) => {
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await wider(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const path of [METAL, TAB, '/commodities/qa-metal-few', '/commodities/qa-metal-few/companies']) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      const out = await page.locator('[data-dot-rows] li, [data-dot-rows] p').evaluateAll((cells) => cells.filter((cell) => cell.getClientRects().length && cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent))
      expect(out, path).toEqual([])
    }
    expect(seen).toEqual([])
  })
}

for (const width of [1440, 1024, 768, 390, 320]) {
  test(`companies that come late move no chapter, whatever is said of them, ${width} wide`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
    await watched(page)
    const away: Record<string, unknown> = {}
    for (const path of LATE) {
      const place = path.endsWith('/companies') ? moved(page) : around(page)
      await page.goto(path, { waitUntil: 'commit' })
      await expect(place.locator('[aria-busy="true"]'), path).toBeVisible()
      // All else is here before them, and has tests of its own.
      await expect.poll(() => page.locator('[aria-busy="true"]').count(), path).toBe(1)
      await page.waitForTimeout(300)
      await expect(place.locator('[aria-busy="true"]'), path).toHaveCount(1)
      const before = (await place.boundingBox())!.height
      await page.evaluate(() => { (window as unknown as { tops: object }).tops = {} })
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
      await page.waitForTimeout(300)
      const came = await movedIn(page)
      expect(came.seen, path).toContain(path.endsWith('/companies') ? 'shares-moved' : 'related')
      if (came.away.length) away[path] = came.away
      // The end of the page stays where it was too, where there are none.
      if (/-(few|old|down)/.test(path)) expect(Math.abs((await place.boundingBox())!.height - before), path).toBeLessThanOrEqual(1)
    }
    expect(away).toEqual({})
  })
}

for (const width of [1440, 768, 390, 320]) test(`the falls that come late do not move the companies under them, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/commodities/qa-many', { waitUntil: 'commit' })
  // From one top to the next: what is late above the falls has tests of its own.
  const between = () => page.evaluate(() => { const [falls, related] = ['falls', 'related'].map((id) => document.querySelector(`[data-research-chapter="${id}"]`)!.getBoundingClientRect().top); return related - falls })
  await expect(page.locator('[data-research-chapter="falls"] [aria-busy="true"]')).toHaveCount(1)
  let before = 0
  await expect.poll(async () => { const now = await between(), still = now > 100 && now === before; before = now; return still }, { intervals: [200] }).toBe(true)
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
  await page.waitForTimeout(300)
  expect(Math.abs(await between() - before)).toBeLessThanOrEqual(1)
})

test('the companies around the price open their pages, and the words say what they are', async ({ page }) => {
  await page.goto(METAL)
  await expect(around(page).getByRole('listitem').getByRole('link', { name: /Qa Northern Metals/ })).toHaveAttribute('href', '/stocks/QM01')
  await expect(around(page)).toContainText('The 20 closest of the 30 largest companies we follow today.')
  await expect(around(page)).toContainText('metal may not be most of what each sells')
  await expect(around(page)).toContainText('12 months, with dividends, in US dollars')
})

test('a long list opens short, and a company without figures says why at its end', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(TAB)
  const list = moved(page).locator('ol').getByRole('listitem')
  await expect(list).toHaveCount(5)
  await moved(page).getByRole('button', { name: 'Show all 30' }).click()
  await expect(list).toHaveCount(30)
  await expect(list.nth(26)).toContainText('Prices stopped')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(TAB)
  await expect(list).toHaveCount(12)
  await expect(list.first().getByRole('link', { name: 'Qa Northern Metals' })).toHaveAttribute('href', '/stocks/QM01')
})

test('both months of a company are read by keyboard, and its marks stand on their own sides of world shares', async ({ page }) => {
  await page.goto(TAB)
  const track = moved(page).getByRole('img', { name: /^Qa Northern Metals: / }), zero = (await track.locator('[data-zero]').boundingBox())!
  const [fell, rose] = [(await track.locator('[data-look="ring"]').boundingBox())!, (await track.locator('[data-look="measureDot"]').boundingBox())!]
  expect(fell.x + fell.width / 2).toBeLessThan(zero.x)
  expect(rose.x + rose.width / 2).toBeGreaterThan(zero.x)
  await track.focus()
  await expect(moved(page)).toContainText('+7.4 pts')
  await expect(moved(page)).toContainText('−6.1 pts')
  await expect(moved(page)).toContainText('Not counted: Apr 2013 and Jul 2025 (perhaps a change of contract), Apr 2020 (price of zero or less).')
})

test('too few companies wait, and so does a backend from before them', async ({ page }) => {
  for (const slug of ['qa-metal-few', 'qa-oil']) {
    await page.goto(`/commodities/${slug}`)
    await expect(waits(around(page)), slug).toHaveCount(2)
    await page.goto(`/commodities/${slug}/companies`)
    await expect(waits(moved(page)), slug).toHaveCount(1)
  }
})

test('companies still being worked out are asked for once more, and those that never come can be tried again', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/commodities/qa-metal-soon')
  await expect(around(page)).toContainText('The 20 closest of the 30 largest', { timeout: 15_000 })
  await page.goto('/commodities/qa-metal-soon/companies')
  await expect(moved(page).getByRole('button', { name: 'Show all 30' })).toBeVisible({ timeout: 15_000 })
  for (const slug of ['qa-metal-stuck', 'qa-metal-down']) {
    await page.goto(`/commodities/${slug}`)
    await expect(around(page), slug).toContainText('Related companies didn’t load', { timeout: 15_000 })
    await page.goto(`/commodities/${slug}/companies`)
    await expect(moved(page), slug).toContainText('Share price reaction didn’t load', { timeout: 15_000 })
    await expect(moved(page).getByRole('button', { name: 'Try again' }), slug).toBeVisible()
  }
})
