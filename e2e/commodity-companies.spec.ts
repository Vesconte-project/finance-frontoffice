import { expect, test, type Page } from '@playwright/test'

/** The companies of a commodity's industry: around its price, and in the months when it moved a lot (e2e/fixtures/instrument-commodity-companies.mjs). */

/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const around = (page: Page) => page.locator('[data-research-chapter="related"]').filter({ visible: true })
const moved = (page: Page) => page.locator('[data-research-chapter="shares-moved"]').filter({ visible: true })
const waits = (place: ReturnType<typeof around>) => place.locator('[data-being-built]')
const METAL = '/commodities/qa-metal', TAB = '/commodities/qa-metal/companies'
/** Each answer long after the page: all of them, too few, a backend from before them, one that fails. */
const LATE = ['', '-few', '-old', '-down']
/** Letters a fiftieth of their size further apart, because they are wider on some machines. */
const wider = (page: Page) => page.addInitScript(() => {
  const add = () => { if (document.head) document.head.append(Object.assign(document.createElement('style'), { textContent: '* { letter-spacing: 0.02em !important }' })); else requestAnimationFrame(add) }
  add()
})
type Seen = { tops: Record<string, number>; height: number }
/** The page while one block alone is still read, and as it last was: looked at from inside, each time it is drawn. */
const watched = (page: Page, id: string) => page.addInitScript((id) => {
  const kept = window as unknown as { alone: unknown; last: unknown }
  const look = () => {
    const place = document.querySelector<HTMLElement>(`[data-research-chapter="${id}"]`), busy = [...document.querySelectorAll('[aria-busy="true"]')]
    if (place?.offsetParent && document.fonts.status === 'loaded') {
      const tops = Object.fromEntries([...document.querySelectorAll<HTMLElement>('[data-research-chapter]')].filter((node) => node.offsetParent).map((node) => [node.dataset.researchChapter, Math.round(node.getBoundingClientRect().top + scrollY)]))
      const seen = { tops, height: place.getBoundingClientRect().height }
      if (busy.length === 1 && place.contains(busy[0])) kept.alone = seen
      kept.last = seen
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}, id)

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
  for (const [id, tab] of [['related', ''], ['shares-moved', '/companies']]) test(`companies that come late move no chapter, whatever is said of them, ${id}, ${width} wide`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    await wider(page)
    await watched(page, id)
    for (const way of LATE) {
      const path = `/commodities/qa-metal-long${way}${tab}`
      await page.goto(path)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0, { timeout: 20_000 })
      await page.waitForTimeout(300)
      const { alone, last } = await page.evaluate(() => { const { alone, last } = window as unknown as { alone?: Seen; last: Seen }; return { alone, last } })
      expect(alone, `${path} was read after all else`).toBeTruthy()
      expect(Object.keys(last.tops), path).toContain(id)
      for (const [chapter, top] of Object.entries(last.tops)) expect(Math.abs(top - alone!.tops[chapter]), `${path}, ${chapter}`).toBeLessThanOrEqual(1)
      // The end of the page stays where it was too, where there are none.
      if (way) expect(Math.abs(last.height - alone!.height), path).toBeLessThanOrEqual(1)
    }
  })
}

for (const width of [1440, 768, 390, 320]) test(`the falls that come late do not move the companies under them, ${width} wide`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  // From one top to the next: what is late above the falls has tests of its own.
  const between = () => page.evaluate(() => { const [falls, related] = ['falls', 'related'].map((id) => document.querySelector(`[data-research-chapter="${id}"]`)!.getBoundingClientRect().top); return related - falls })
  const falls = page.locator('[data-research-chapter="falls"]').filter({ visible: true })
  // As many as the room holds, and two alone, of a line whose title is longer than the name of the page.
  for (const [slug, listed] of [['qa-many', 5], ['qa-many-two', 2]] as const) {
    await page.goto(`/commodities/${slug}`, { waitUntil: 'commit' })
    await expect(falls.locator('[aria-busy="true"]'), slug).toHaveCount(1)
    let before = 0
    await expect.poll(async () => { const now = await between(), still = now > 100 && now === before; before = now; return still }, { intervals: [100] }).toBe(true)
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
    await page.waitForTimeout(300)
    await expect(falls.getByRole('list', { name: 'Deepest falls' }).getByRole('listitem'), slug).toHaveCount(listed)
    expect(Math.abs(await between() - before), slug).toBeLessThanOrEqual(1)
  }
  // The list alone, after inflation, leaves no room under it, and nor does a price without falls in percent.
  const list = falls.getByRole('list', { name: 'Deepest falls' })
  await falls.getByRole('radio', { name: 'After inflation', exact: true }).click()
  await expect(falls.getByRole('slider')).toBeVisible()
  // Without a line after inflation they are listed, and no room is left for a drawing.
  await page.goto('/commodities/qa-corn')
  await falls.getByRole('radio', { name: 'After inflation', exact: true }).click()
  await expect(falls.getByRole('slider')).toHaveCount(0)
  expect(await falls.evaluate((node) => node.getBoundingClientRect().bottom) - await list.evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThan(120)
  await page.goto('/commodities/qa-many-none')
  await expect(falls).toContainText('its falls have no percentage')
  expect(await between()).toBeLessThan(420)
})

test('the companies around the price open their pages, and the words say what they are', async ({ page }) => {
  await page.goto(METAL)
  await expect(around(page).getByRole('listitem').getByRole('link', { name: /Qa Northern Metals/ })).toHaveAttribute('href', '/stocks/QM01')
  await expect(around(page)).toContainText('The 20 closest of the 30 largest companies we follow today under “Metal & Ore E&P”.')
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
  await moved(page).getByText('Table', { exact: true }).click()
  await expect(moved(page).getByRole('row', { name: /^Qa Late Arrival/ })).toContainText(/since Apr 2019.*−5\.7 pts, 10 months.*\+6\.9 pts, 24 months/)
  await expect(moved(page).getByRole('row', { name: /^Qa Northern Metals/ })).not.toContainText('months')
  // Open on a phone, it scrolls in its place and the drawing stays whole.
  await page.setViewportSize({ width: 390, height: 844 })
  const drawing = moved(page).locator('[data-dot-rows]')
  await expect.poll(() => drawing.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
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
  // The tab before the overview, which asks for the same answer: five companies are here at first, and all are when asked for again.
  await page.goto('/commodities/qa-metal-soon/companies', { waitUntil: 'commit' })
  await expect(moved(page).locator('[aria-busy="true"]')).toHaveCount(1)
  await expect(moved(page).getByRole('button', { name: 'Show all 30' })).toBeVisible({ timeout: 15_000 })
  await page.goto('/commodities/qa-metal-soon')
  await expect(around(page)).toContainText('The 20 closest of the 30 largest', { timeout: 15_000 })
  for (const slug of ['qa-metal-stuck', 'qa-metal-down']) {
    await page.goto(`/commodities/${slug}`)
    await expect(around(page), slug).toContainText('Related companies didn’t load', { timeout: 15_000 })
    await page.goto(`/commodities/${slug}/companies`)
    await expect(moved(page), slug).toContainText('Share price reaction didn’t load', { timeout: 15_000 })
    await expect(moved(page).getByRole('button', { name: 'Try again' }), slug).toBeVisible()
  }
})
