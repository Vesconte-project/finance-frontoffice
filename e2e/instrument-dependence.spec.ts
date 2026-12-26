import { expect, test, type Page } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/** Foreign companies of a country, and what a company depends on, on invented answers (e2e/fixtures/instrument-companies.mjs). */

const COUNTRY = (slug: string) => `/countries/${slug}/companies`, COMPANY = (ticker: string) => `/stocks/${ticker}/business`
const block = (page: Page, id: 'outside' | 'depends-on') => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
async function open(page: Page, path: string) {
  await page.goto(path)
  await streamed(page)
}
for (const width of [1440, 768, 360, 320]) for (const colorScheme of width === 1440 || width === 360 ? ['light', 'dark'] as const : ['light'] as const) {
  test(`both blocks fit their page, and nothing in them is cut, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen: string[] = []
    page.on('pageerror', (error) => seen.push(error.message))
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    for (const [path, id] of [[COUNTRY('qa-north'), 'outside'], [COUNTRY('qa-south'), 'outside'], [COMPANY('QAQ'), 'depends-on'], [COMPANY('QAL'), 'depends-on'], [COMPANY('QAF'), 'depends-on'], [COMPANY('QARECOVER'), 'depends-on']] as const) {
      await open(page, path)
      await expect(block(page, id)).toBeVisible()
      expect(await block(page, id).evaluate((chapter) => { const frame = chapter.getBoundingClientRect(); return [...chapter.querySelectorAll('a, td, th, small, dd, p, i')].filter((node) => { const box = node.getBoundingClientRect(); return box.width > 1 && (box.left < frame.left - 1 || box.right > frame.right + 1) }).map((node) => node.textContent) }), path).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
    expect(seen).toEqual([])
  })
}

// Measured on the letters themselves: a panel cuts what runs past it, and the page never grows.
for (const width of [360, 320]) test(`with letters twice as large every figure is whole, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  for (const [path, id] of [[COUNTRY('qa-north'), 'outside'], [COMPANY('QAQ'), 'depends-on']] as const) {
    await open(page, path)
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    const { cut, tracks, figures } = await block(page, id).evaluate((chapter) => {
      const cut: string[] = [], texts = document.createTreeWalker(chapter, NodeFilter.SHOW_TEXT), range = document.createRange()
      let figures = 0
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        const inside = text.parentElement!, panel = inside.closest('[data-instrument-panel]')
        if (!panel || !/[\d%]/.test(text.textContent!) || inside.closest('option') || inside.getBoundingClientRect().width <= 1) continue
        range.selectNodeContents(text)
        const edge = panel.getBoundingClientRect()
        const boxes = [...range.getClientRects()].filter((box) => box.width > 1)
        if (boxes.length) figures += 1
        if (boxes.some((box) => box.left < edge.left || box.right > edge.right)) cut.push(text.textContent!)
      }
      return { cut, figures, tracks: [...new Set([...chapter.querySelectorAll('td [data-bar]')].filter((bar) => bar.getClientRects().length).map((bar) => { const box = bar.getBoundingClientRect(); return `${Math.round(box.left)} ${Math.round(box.width)}` }))] }
    })
    expect(figures, path).toBeGreaterThan(3)
    expect(cut, path).toEqual([])
    // One zero and one scale.
    if (id === 'outside') { expect(tracks).toHaveLength(1); expect(Number(tracks[0].split(' ')[1])).toBeGreaterThan(40) }
  }
})

for (const width of [1440, 360]) test(`a note is read with its row, and a row opens its document, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await open(page, COUNTRY('qa-north'))
  const row = block(page, 'outside').getByRole('row', { name: /Qa Casino Resorts Corp\./ })
  await expect(row.getByRole('rowheader').getByText('Includes Qa Harbour, a special region')).toBeVisible()
  await expect(row.getByText('$7.12B')).toBeVisible()
  const link = row.getByRole('link', { name: /Dec 2025.*10-K of Qa Casino Resorts Corp\. \(opens in a new tab\)/ })
  await expect(link).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  await expect(link).toHaveAttribute('target', '_blank')
  await open(page, COMPANY('QAQ'))
  await expect(block(page, 'depends-on').getByRole('link', { name: /Qa North.*Includes Qa Harbour and Qa Strait.*15\.5%/ })).toHaveAttribute('href', '/countries/qa-north')
})

test('a sector is chosen by the keyboard, and a bar is as long in each', async ({ page }) => {
  await open(page, COUNTRY('qa-north'))
  const chapter = block(page, 'outside'), rows = chapter.getByRole('table', { name: 'Foreign companies' }).getByRole('row'), bars = rows.locator('[data-bar] i'), sector = chapter.getByRole('combobox', { name: /^Sector/ })
  const full = await bars.first().evaluate((bar) => bar.getBoundingClientRect().width)
  await sector.focus()
  await expect(sector).toBeFocused()
  await sector.selectOption('Basic Materials')
  await expect(rows.nth(1)).toContainText('Qa Iron Ore plc')
  // The scale stays that of all of them.
  expect(await bars.first().evaluate((bar) => bar.getBoundingClientRect().width) / full).toBeCloseTo(0.302 / 0.623, 1)
  await sector.selectOption('All')
  await chapter.getByRole('button', { name: 'Show all 184' }).focus()
  await page.keyboard.press('Enter')
  await expect(chapter.getByRole('row', { name: /Qa Seeds/ }).getByRole('button', { name: /Qa Seeds.*No share.*total of the whole company in the same currency/ })).toBeVisible()
  // Turned round, those without a share are still last.
  await chapter.getByRole('columnheader', { name: 'Share of sales' }).getByRole('button').click()
  await expect(chapter.getByRole('row').last()).toContainText('Qa Seeds')
})

/** Where something of the page is on the screen. */
const topOf = (page: Page, selector: string) => page.locator(selector).filter({ visible: true }).first().evaluate((node) => Math.round(node.getBoundingClientRect().top))
const footOf = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true }).evaluate((node) => Math.round(node.getBoundingClientRect().bottom + window.scrollY))
/** Until the page's own header has folded and nothing moves by itself. */
async function still(page: Page, selector: string) {
  await page.evaluate(() => document.fonts.ready)
  let last = -1
  await expect.poll(async () => { const was = last; last = await topOf(page, selector); return last === was }, { intervals: [300] }).toBe(true)
}
const placeOf = (id: string) => `[data-research-chapter="${id}"]`

for (const width of [1440, 768, 360]) test(`a late answer without figures leaves the page as tall as today, ${width} wide`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width, height: 900 })
  for (const [today, none, failed, id] of [[COUNTRY('qa-place-1'), COUNTRY('qa-place-2'), COUNTRY('qa-place-3'), 'outside'], [COMPANY('QAM'), COMPANY('QAPART'), COMPANY('QA30'), 'depends-on']] as const) {
    await open(page, today)
    await still(page, placeOf(id))
    const tall = async () => (await footOf(page, id)) - (await topOf(page, placeOf(id))) - await page.evaluate(() => window.scrollY)
    const before = await tall()
    for (const [path, says] of [[none, 'Being built'], [failed, /didn’t load/]] as const) {
      await page.goto(path, { waitUntil: 'commit' })
      await expect(block(page, id).locator('[aria-busy="true"]')).toBeVisible()
      await still(page, placeOf(id))
      expect(Math.abs(await tall() - before), `${path} on its way`).toBeLessThanOrEqual(1)
      await expect(block(page, id).locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 })
      await expect(block(page, id).getByText(says).filter({ visible: true }).first()).toBeVisible()
      expect(Math.abs(await tall() - before), `${path} come`).toBeLessThanOrEqual(1)
    }
  }
})

// Late figures take more room than the place that waited, and nothing of the tab is under them. Not every browser holds the page still, so none does it here.
for (const width of [1440, 768, 360]) test(`late figures move nothing of what is being read, ${width} wide`, async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width, height: 900 })
  for (const [path, id, came, reads] of [
    [COUNTRY('vietnam'), 'outside', 'Show all 60', placeOf('earned')], [COUNTRY('vietnam'), 'outside', 'Show all 60', placeOf('list')], [COMPANY('QAGX'), 'depends-on', 'Newer report', placeOf('how-it-works')],
  ] as const) {
    await page.goto(path, { waitUntil: 'commit' })
    await expect(block(page, id).locator('[aria-busy="true"]')).toBeVisible()
    expect(await page.evaluate(() => { document.documentElement.style.overflowAnchor = document.body.style.overflowAnchor = 'none'; return getComputedStyle(document.documentElement).overflowAnchor })).toBe('none')
    expect(await page.locator('[data-research-chapter]').filter({ visible: true }).last().getAttribute('data-research-chapter'), 'nothing is under it').toBe(id)
    await page.evaluate((selector) => { const node = [...document.querySelectorAll(selector)].find((one) => one.getClientRects().length)!; window.scrollBy(0, node.getBoundingClientRect().top - 200) }, reads)
    await still(page, reads)
    const before = await topOf(page, reads), foot = await footOf(page, id)
    await expect(block(page, id).locator('[aria-busy="true"]')).toBeVisible()
    await expect(block(page, id).getByText(came)).toBeAttached({ timeout: 15_000 })
    await streamed(page)
    expect(Math.abs(await topOf(page, reads) - before), `${path}, reading ${reads}`).toBeLessThanOrEqual(1)
    expect(await footOf(page, id), `${path} has more to show`).toBeGreaterThan(foot)
  }
})

test('without an answer, or with too few companies, each page is as it was', async ({ page }) => {
  for (const slug of ['iceland', 'hungary', 'qa-isle', 'qa-place-1']) {
    await open(page, COUNTRY(slug))
    await expect(block(page, 'outside').getByText('Companies based elsewhere, by the share of their sales that each counts in this country.'), slug).toBeVisible()
  }
  await open(page, COMPANY('QAM'))
  await expect(block(page, 'depends-on').getByText(/^Its main suppliers, its exposure to energy and other inputs/)).toBeVisible()
  await expect(block(page, 'depends-on').getByText('Annual report')).toHaveCount(0)
})

test('a failure and a limit are said in the place of the block', async ({ page }) => {
  for (const [path, id] of [[COUNTRY('egypt'), 'outside'], [COMPANY('QAFAIL'), 'depends-on']] as const) {
    await open(page, path)
    await expect(block(page, id).getByText(/didn’t load/)).toBeVisible()
    await expect(block(page, id).getByRole('button')).toBeVisible()
  }
  await open(page, COMPANY('QANEW'))
  await expect(block(page, 'depends-on').getByText(/4 minutes/)).toBeVisible()
  // On a tab where every block reached it, it is said once, in the place of the first one, over all the chapters.
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, COUNTRY('romania'))
    const said = page.getByText(/in about 4 minutes/).filter({ visible: true }), chapters = page.locator('[data-research-chapter]').filter({ visible: true })
    await expect(said).toHaveCount(1)
    await expect(block(page, 'outside')).toHaveCount(0)
    expect((await said.boundingBox())!.y, `${width}`).toBeLessThan((await chapters.first().boundingBox())!.y)
  }
})
