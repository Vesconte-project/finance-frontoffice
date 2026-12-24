import { expect, test, type Locator, type Page } from '@playwright/test'
import { companyFiguresFixture, companyTickersFixture } from './fixtures/companies.mjs'

/*
 * The ranking the reader builds (/companies), over about 640 invented companies that the stub
 * backend answers with (e2e/fixtures/companies.mjs).
 */

type Direction = 'Higher' | 'Lower'
type Pick = [name: string, direction: Direction, weight?: number]
type Company = { symbol: string; otherSymbols: string[]; name: string; values: Record<string, { value: number | null; reason: string | null }> }

const ANSWER = companyFiguresFixture() as { companies: Company[] }
const THREE: Pick[] = [['Net margin', 'Higher', 5], ['P/E', 'Lower', 3], ['Revenue growth', 'Higher', 2]]
const TWO = THREE.slice(0, 2)
const PHONE = { width: 390, height: 844 }
const DESK = { width: 1440, height: 1000 }

const figure = (page: Page, name: string) => page.getByRole('button', { name: `Choose ${name}`, exact: true })
const remove = (page: Page, name: string) => page.getByRole('button', { name: `Remove ${name}`, exact: true })
const direction = (page: Page, name: string, to: Direction) =>
  page.getByRole('radiogroup', { name: `${name}: which comes first` }).getByRole('radio', { name: new RegExp(`^${to}`) })
const weight = (page: Page, name: string) => page.getByRole('textbox', { name: `${name}: weight` })
const count = (page: Page) => page.locator('[data-list-heading] h2')
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.locator('[data-list] ol').first().locator('> li')
const company = (page: Page, symbol: string) => page.locator(`[data-company="${symbol}"]`)
const symbols = (page: Page, many = 12) =>
  rows(page).evaluateAll((items, last) => items.slice(0, last).map((item) => item.getAttribute('data-company')!), many)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function open(page: Page, { viewport = DESK, still = true, figures = 8 } = {}) {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  if (figures !== 8) await page.route('**/api/companies/figures', (route) => route.fulfill({ json: companyFiguresFixture({ figures }) }))
  await page.setViewportSize(viewport)
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/companies')
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
}

/** Chooses each figure with its direction, then types the weights. */
async function build(page: Page, picks: readonly Pick[]) {
  for (const [name, to] of picks) {
    await figure(page, name).click()
    await direction(page, name, to).click()
  }
  for (const [name, , number] of picks) if (number !== undefined) await weight(page, name).fill(String(number))
  if (picks.length > 1) await weight(page, picks.at(-1)![0]).press('Enter')
  await expect(count(page)).toHaveText(/^\d+ compan(y|ies)$/)
}

/** The order by the rule itself, written apart from the page: pairs of companies, one by one. */
function orderOf(picks: readonly [key: string, best: 1 | -1, weight: number][]) {
  const full = ANSWER.companies.filter(({ values }) => picks.every(([key]) => values[key]!.value !== null))
  const total = picks.reduce((sum, [, , each]) => sum + each, 0)
  const points = full.map(({ symbol, name, values }) => ({
    symbol,
    name,
    average: picks.reduce((sum, [key, best, each]) => {
      const others = ANSWER.companies.filter((other) => other.symbol !== symbol && other.values[key]!.value !== null)
      const behind = others.reduce((ahead, other) => {
        const gap = (values[key]!.value! - other.values[key]!.value!) * best
        return ahead + (gap > 0 ? 1 : gap === 0 ? 0.5 : 0)
      }, 0)
      return sum + (each / total) * ((100 * behind) / others.length)
    }, 0),
  }))
  return points.sort((a, b) => b.average - a.average || (a.name < b.name ? -1 : 1)).map(({ symbol }) => symbol)
}

/** Direction and weight of one figure never reach into the next one. */
const crowded = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-figure][data-chosen]')].filter((figure) => {
  const edge = figure.getBoundingClientRect().right + 1
  return [...figure.querySelectorAll('[role="radiogroup"], input')].some((control) => control.getBoundingClientRect().right > edge)
}).map((figure) => figure.dataset.figure))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Nothing stands over the first letters. */
const uncovered = (locator: Locator) => locator.evaluate((element) => {
  const { left, top, height } = element.getBoundingClientRect()
  return [2, height - 2].every((down) => element.contains(document.elementFromPoint(left + 4, top + down)))
})

test('nothing is chosen on arrival, and nothing the reader does leaves the browser', async ({ page }) => {
  const asked: string[] = []
  const measured: string[] = []
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url())
    if (pathname.startsWith('/api/')) asked.push(`${request.method()} ${pathname}${search}`)
    if (pathname === '/api/analytics/event') measured.push(request.postData() ?? '')
  })
  await open(page)
  await expect(title(page)).toHaveText('Build your ranking')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.getByRole('group', { name: 'Figures' }).getByRole('button', { name: /^Choose / })).toHaveCount(8)
  await expect(page.locator('main').getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(page.locator('[data-company]')).toHaveCount(ANSWER.companies.length)
  await expect(page.getByText('We own shares in at least one company shown on this site.')).toBeInViewport()

  const stage = page.locator('[data-companies-stage]')
  await expect(stage).toHaveAttribute('data-analytics-ignore', '')
  await expect(stage).toHaveClass(/(^| )ph-no-capture( |$)/)
  expect(await page.locator('main').evaluate((main) => {
    const stage = main.querySelector('[data-companies-stage]')!
    return [...main.querySelectorAll('button, a, input, select, h1, h2')].every((part) => stage.contains(part))
  }), 'every control is inside the part that is not measured').toBe(true)

  await build(page, THREE)
  await button(page, 'Save').click()
  expect(asked.filter((request) => request.includes('/api/companies'))).toEqual(['GET /api/companies/figures'])
  expect(asked.filter((request) => /POST|netMargin|priceToEarnings|weight/.test(request) && !request.includes('/api/analytics'))).toEqual([])
  expect(new URL(page.url()).search).toBe('')

  // The site measures presses. The first one it hears of is outside the page, after all the others.
  await page.locator('.site-header .site-nav__trigger').first().click()
  await expect.poll(() => measured.join()).toContain('button_click')
  expect(measured.join().match(/button_click/g)).toHaveLength(1)
  expect(measured.join()).not.toMatch(/margin|p\/e|priceTo|revenue|higher|lower|weight|saved?"/i)
})

test('the order is the rule: the share of the others behind, averaged by the weights', async ({ page }) => {
  await open(page)
  await build(page, THREE)
  await expect(title(page)).toHaveText('Your ranking')
  const expected = orderOf([['netMargin', 1, 5], ['priceToEarnings', -1, 3], ['revenueGrowth', 1, 2]])
  expect(await symbols(page, Infinity)).toEqual(expected)
  const missing = ANSWER.companies.length - expected.length
  await expect(count(page)).toHaveText(`${expected.length} companies`)
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Order updated' })).toHaveText(`Order updated. ${expected.length} companies, ${missing} missing a figure.`)
  await expect(page.getByText('You chose the figures and the order. We own shares in at least one company shown on this site.')).toBeVisible()

  // Without one of the figures the order is another one at once, and without any it is A to Z.
  await remove(page, 'Revenue growth').click()
  expect(await symbols(page, Infinity)).toEqual(orderOf([['netMargin', 1, 5], ['priceToEarnings', -1, 3]]))
  await remove(page, 'P/E').click()
  await expect(page.getByText('Longer bar: nearer first')).toHaveCount(0)
  expect(await symbols(page, Infinity)).toEqual(orderOf([['netMargin', 1, 1]]))
  await remove(page, 'Net margin').click()
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
})

test('a figure joins once it has a direction and a weight; until then the last order stays', async ({ page }) => {
  await open(page)
  await build(page, [['Net margin', 'Higher']])
  const alone = await symbols(page)
  await figure(page, 'P/E').click()
  const controls = page.getByRole('group', { name: 'P/E', exact: true })
  await expect(controls.getByText('Choose a direction').filter({ visible: true })).toHaveCount(1)
  expect(await symbols(page)).toEqual(alone)
  await direction(page, 'P/E', 'Lower').click()
  await expect(weight(page, 'P/E')).toBeFocused()
  await page.keyboard.type('3')
  await expect(weight(page, 'Net margin')).toHaveValue('')
  await page.keyboard.press('Enter')
  await expect(weight(page, 'Net margin'), 'Enter goes to the next empty weight').toBeFocused()
  expect(await symbols(page)).toEqual(alone)
  await page.keyboard.type('5')
  await page.keyboard.press('Enter')
  await expect(count(page), 'after the last one, to the list').toBeFocused()
  const together = await symbols(page)
  expect(together).not.toEqual(alone)

  for (const wrong of ['', '0', '101', '2.5', 'five']) {
    await weight(page, 'P/E').fill(wrong)
    await weight(page, 'P/E').press('Enter')
    await expect(weight(page, 'P/E')).toHaveValue(wrong)
    await expect(controls.getByText(wrong ? 'Whole, 1 to 100' : 'Weight, 1 to 100')).toBeVisible()
    expect(await symbols(page), `"${wrong}" leaves the last order`).toEqual(together)
  }
  // Read without Enter once the typing rests.
  await weight(page, 'P/E').fill('100')
  await expect.poll(() => symbols(page)).not.toEqual(together)
})

test('five figures at most, and removing one opens the others again', async ({ page }) => {
  await open(page)
  for (const name of ['Dividend yield', 'Earnings growth', 'Market cap', 'Net margin', 'Payout ratio']) await figure(page, name).click()
  await expect(page.getByText('Five figures at most. Remove one to add another.')).toBeVisible()
  await expect(figure(page, 'P/E')).toHaveAttribute('aria-disabled', 'true')
  await figure(page, 'P/E').click({ force: true })
  await expect(remove(page, 'P/E')).toHaveCount(0)
  await remove(page, 'Market cap').click()
  await expect(figure(page, 'Market cap')).toBeFocused()
  await expect(figure(page, 'P/E')).not.toHaveAttribute('aria-disabled', 'true')
})

test('the whole page works from the keyboard, and the first arrow selects nothing', async ({ page }) => {
  await open(page)
  await figure(page, 'Net margin').focus()
  await page.keyboard.press('Enter')
  const [higher, lower] = [direction(page, 'Net margin', 'Higher'), direction(page, 'Net margin', 'Lower')]
  await expect(higher).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(lower).toBeFocused()
  await expect(lower).not.toBeChecked()
  await page.keyboard.press('Space')
  await expect(lower).toBeChecked()
  await expect(title(page)).toHaveText('Your ranking')
  await page.keyboard.press('ArrowLeft')
  await expect(higher).toBeChecked()

  const [first] = await symbols(page, 1)
  const row = company(page, first!)
  await row.getByRole('button').first().focus()
  await page.keyboard.press('Enter')
  await expect(row.getByText(/^Position 1 of \d+/).first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(row.getByText(/^Position 1 of/)).toHaveCount(0)
})

test('Enter in the last weight goes to the button of the list and does not press it', async ({ page }) => {
  await open(page, { viewport: PHONE })
  await build(page, TWO)
  await expect(page.getByRole('button', { name: /^Show \d+ companies$/ })).toBeFocused()
  await expect(figure(page, 'Market cap')).toBeVisible()
})

test('an open company says in words why it stands there, with the date and source of every value', async ({ page }) => {
  await open(page)
  await build(page, THREE)
  const [, , third] = await symbols(page, 3)
  const row = company(page, third!)
  await row.locator('[data-row]').click({ position: { x: 600, y: 20 } })
  await expect(row.getByText(/^Position 3 of 443$/).filter({ visible: true })).toHaveCount(1)
  await expect(row.getByText('Higher than 597 of 612')).toBeVisible()
  await expect(row.getByText('Lower than 372 of 470')).toBeVisible()
  await expect(row.getByText('97.5 of 100 × 50% = 48.75')).toBeVisible()
  await expect(row.getByText('Four quarters to Sep 30, 2026 · Company filings')).toBeVisible()
  await expect(row.getByText('Price of Dec 18, 2026 · Yahoo Finance')).toBeVisible()
  await expect(row.getByText('Your average')).toBeVisible()
  await expect(row.getByText('Position 2: 91.0')).toBeVisible()
  await expect(row.getByText('Position 4: 89.6')).toBeVisible()
  await expect(row.getByText(/^\$\d/).first()).toBeVisible()
  await expect(row.getByRole('img', { name: 'Price over one year' })).toBeVisible()
  await expect(row.getByRole('link', { name: 'Open company page' })).toHaveAttribute('href', `/stocks/${third}`)
  await row.getByRole('button').first().click()
  await expect(row.getByText('Your average')).toHaveCount(0)
})

test('companies that miss a figure stand after the others and say which', async ({ page }) => {
  await open(page)
  await build(page, THREE)
  await page.getByRole('link', { name: '199 missing a figure' }).click()
  const heading = page.getByRole('heading', { name: 'Missing a figure 199 companies, A to Z' })
  await expect(heading).toBeFocused()
  await expect(async () => expect(await uncovered(heading), 'the heading of the list does not stand over it').toBe(true)).toPass()
  const loss = ANSWER.companies.find(({ values }) => values.priceToEarnings!.reason === 'loss' && values.netMargin!.value !== null && values.revenueGrowth!.value !== null)!
  const row = company(page, loss.symbol)
  await expect(row.locator('[data-row] [data-reason="Loss"]')).toHaveCount(1)
  await row.getByRole('button').first().click()
  await expect(row.getByText('No position')).toBeVisible()
  await expect(row.getByText('P/E needs a profit').first()).toBeVisible()
})

test('past the limit of company reads the card keeps its figures and says the price is not available', async ({ page }) => {
  await page.route('**/api/stocks/*/card', (route) => route.fulfill({ status: 429, headers: { 'retry-after': '1200' }, json: { error: 'backend_unavailable' } }))
  await open(page)
  const row = rows(page).nth(1)
  await row.getByRole('button').first().click()
  await expect(row.getByText('Price not available now')).toBeVisible()
  await expect(row.getByText('Net margin')).toBeVisible()
  await expect(row.getByRole('link', { name: 'Open company page' })).toBeVisible()
})

test('a refresh keeps the work; Save, Open saved, Clear and Undo do what they say', async ({ page }) => {
  await open(page)
  await build(page, TWO)
  const order = await symbols(page)
  await page.reload()
  await expect(title(page)).toHaveText('Your ranking')
  expect(await symbols(page)).toEqual(order)
  await expect(weight(page, 'P/E')).toHaveValue('3')

  await button(page, 'Save').click()
  await expect(button(page, 'Saved')).toBeVisible()
  await direction(page, 'P/E', 'Higher').click()
  const other = await symbols(page)
  expect(other).not.toEqual(order)
  await expect(button(page, 'Replace saved')).toBeVisible()

  await button(page, 'Clear').click()
  await expect(title(page)).toHaveText('Build your ranking')
  await button(page, 'Undo').click()
  expect(await symbols(page)).toEqual(other)
  await button(page, 'Clear').click()
  await button(page, 'Open saved').click()
  expect(await symbols(page)).toEqual(order)
  await expect(button(page, 'Saved')).toBeVisible()

  // Another visit opens blank and offers the saved one.
  const visit = await page.context().newPage()
  await open(visit)
  await expect(button(visit, 'Undo')).toHaveCount(0)
  await button(visit, 'Open saved').click()
  expect(await symbols(visit)).toEqual(order)
  await button(visit, 'Clear').click()
  await visit.reload()
  await button(visit, 'Delete saved').click()
  await expect(button(visit, 'Open saved')).toHaveCount(0)
  expect(await visit.evaluate(() => window.localStorage.getItem('vesconte:companies-saved'))).toBeNull()
})

for (const [device, viewport] of [['computer', DESK], ['phone', PHONE]] as const) {
  test(`on a ${device} a refresh and Back find the place in the list and the number just typed`, async ({ page }) => {
    // The page is opened four times.
    test.slow()
    await open(page, { still: false, viewport })
    await build(page, THREE)
    if (device === 'phone') await page.getByRole('button', { name: /^Show \d+ companies$/ }).click()
    const read = (await symbols(page, 61))[60]!
    const row = company(page, read).locator('[data-row]')
    const place = () => row.evaluate((element) => Math.round(element.getBoundingClientRect().top))
    const settled = async () => {
      await expect(company(page, read)).toHaveAttribute('data-open', '')
      let last = await place()
      await expect(async () => {
        const before = last
        last = await place()
        expect(last).toBe(before)
      }).toPass({ intervals: [250] })
      return last
    }
    await row.scrollIntoViewIfNeeded()
    await row.getByRole('button').click()
    const stood = await settled()
    await page.reload()
    expect(Math.abs((await settled()) - stood), 'after a refresh').toBeLessThanOrEqual(2)

    const kept = await symbols(page, 5)
    const link = company(page, read).getByRole('link', { name: 'Open company page' })
    await link.scrollIntoViewIfNeeded()
    const left = await settled()
    if (device === 'computer') await weight(page, 'P/E').fill('30')
    // Before a click the test's own finger may move the page; the place is measured to the pixel only on a phone.
    if (device === 'phone') await link.press('Enter')
    else await link.click()
    await expect(page).toHaveURL(`/stocks/${read}`)
    await page.goBack()
    if (device === 'computer') {
      await expect(weight(page, 'P/E')).toHaveValue('30')
      expect(await symbols(page, 5), 'the number typed just before leaving counts').not.toEqual(kept)
    }
    // The number typed moved the company to another position, and the page is still at it.
    if (device === 'phone') expect(Math.abs((await settled()) - left), 'after Back').toBeLessThanOrEqual(2)
    else await expect(row).toBeInViewport()

    // A new visit in the same tab keeps the work and starts at the top.
    await page.goto(`/stocks/${read}`)
    await page.goto('/companies')
    await expect(title(page)).toHaveText('Your ranking')
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
}

test('"Saved" is said of the ranking this browser has saved, also when another tab changes it', async ({ page }) => {
  // Two tabs, each opened twice.
  test.slow()
  await open(page)
  await build(page, TWO)
  await button(page, 'Save').click()
  await direction(page, 'P/E', 'Higher').click()
  await expect(button(page, 'Replace saved')).toBeVisible()
  await direction(page, 'P/E', 'Lower').click()
  await expect(button(page, 'Saved'), 'the same ranking again').toBeVisible()

  const other = await page.context().newPage()
  await open(other)
  await build(other, [['Market cap', 'Lower']])
  await button(other, 'Replace saved').click()
  await expect(button(page, 'Replace saved')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Replace saved')).toBeVisible()

  await button(other, 'Clear').click()
  await other.reload()
  await button(other, 'Delete saved').click()
  await expect(button(page, 'Save')).toBeVisible()

  // Deleted without a word to this tab: the press says so, and nothing else changes.
  await button(page, 'Save').click()
  await button(page, 'Clear').click()
  await page.evaluate(() => window.localStorage.removeItem('vesconte:companies-saved'))
  await button(page, 'Open saved').click()
  await expect(button(page, 'Open saved')).toHaveCount(0)
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Saved order deleted' })).toHaveCount(1)
  await expect(title(page)).toBeFocused()
  await expect(button(page, 'Undo')).toBeVisible()
})

test('while a step is missing Save goes to it, and a browser that blocks saving says so', async ({ page }) => {
  await open(page)
  await build(page, [['Net margin', 'Higher']])
  await figure(page, 'P/E').click()
  await expect(button(page, 'Save')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'Save').click({ force: true })
  await expect(direction(page, 'P/E', 'Higher')).toBeFocused()
  await remove(page, 'P/E').click()
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'QuotaExceededError') }
  })
  await button(page, 'Save').click()
  await expect(page.locator('h1 + p')).toHaveText('This browser blocked saving.')
  await expect(button(page, 'Saved')).toHaveCount(0)
})

test.describe('the focus never goes to a control that is out of sight', () => {
  /** The control with the focus stands between the site's header and what is at the foot. */
  const seen = (page: Page, what: string) => expect.poll(() => page.evaluate(() => {
    const part = document.activeElement!.closest('[data-at]') ?? document.activeElement!
    const { top, bottom } = part.getBoundingClientRect()
    const header = document.querySelector('.site-header__row')!.getBoundingClientRect().bottom
    const foot = document.querySelector('[data-footed]') && !part.closest('[data-at="show"]') ? 70 : 0
    return Math.round(Math.min(top - Math.max(0, header), window.innerHeight - foot - bottom))
  }), what).toBeGreaterThanOrEqual(0)

  for (const viewport of [PHONE, { width: 390, height: 700 }, { width: 320, height: 640 }]) {
    test(`on a phone ${viewport.width} x ${viewport.height}, the dimmed Save shows the step that is missing`, async ({ page }) => {
      await open(page, { viewport })
      await build(page, TWO)
      await figure(page, 'Revenue growth').click()
      await page.evaluate(() => window.scrollTo(0, 0))
      await button(page, 'Save').click({ force: true })
      await expect(direction(page, 'Revenue growth', 'Higher')).toBeFocused()
      await seen(page, 'the direction still missing')
    })
  }

  test('Enter in the last figure shows the weight missing in the first', async ({ page }) => {
    await open(page, { viewport: { width: 320, height: 640 } })
    for (const [name, to] of THREE) {
      await figure(page, name).click()
      await direction(page, name, to).click()
    }
    await weight(page, 'Revenue growth').fill('2')
    await weight(page, 'Revenue growth').press('Enter')
    await expect(weight(page, 'Net margin')).toBeFocused()
    await seen(page, 'the empty weight')
  })

  test('a figure removed by keyboard from down the list leaves the focus on the next one', async ({ page }) => {
    await open(page)
    await build(page, THREE)
    await page.evaluate(() => window.scrollTo(0, 900))
    await remove(page, 'P/E').focus()
    await page.keyboard.press('Enter')
    await expect(remove(page, 'Revenue growth'), 'the figure that took its place').toBeFocused()
    await seen(page, 'the next figure')
    await page.keyboard.press('Enter')
    await expect(remove(page, 'Net margin'), 'the last one left').toBeFocused()
    await page.keyboard.press('Enter')
    await expect(figure(page, 'Net margin')).toBeFocused()
    await seen(page, 'the plus of the last one removed')
  })
})

test.describe('a press that ends the typing also does its own job', () => {
  /** Each press is held across the moment the typed number would be read by itself. */
  const PRESSES: Record<string, { at: (page: Page) => Locator; done: (page: Page) => Promise<void> }> = {
    Save: { at: (page) => button(page, 'Save'), done: async (page) => { await expect(button(page, 'Saved')).toBeVisible() } },
    Clear: { at: (page) => button(page, 'Clear'), done: async (page) => { await expect(button(page, 'Undo')).toBeVisible() } },
    'a company': { at: (page) => rows(page).nth(3).locator('[data-row]'), done: async (page) => { await expect(page.locator('[data-company][data-open]')).toHaveCount(1) } },
    'a direction': { at: (page) => direction(page, 'Net margin', 'Lower'), done: async (page) => { await expect(direction(page, 'Net margin', 'Lower')).toBeChecked() } },
    'a plus': { at: (page) => figure(page, 'Market cap'), done: async (page) => { await expect(remove(page, 'Market cap')).toBeVisible() } },
    'a minus': { at: (page) => remove(page, 'P/E'), done: async (page) => { await expect(remove(page, 'P/E')).toHaveCount(0) } },
    'the missing companies': { at: (page) => page.getByRole('link', { name: /missing a figure/ }), done: async (page) => { await expect(page.locator('#missing')).toBeInViewport() } },
  }

  test('on a computer', async ({ page }) => {
    // Seven presses, each from a page loaded again.
    test.slow()
    await open(page, { still: false })
    await build(page, TWO)
    const kept = await page.evaluate(() => window.sessionStorage.getItem('vesconte:companies-work')!)
    // A page keeps its work as it is left, so each load puts back the one to start from.
    await page.addInitScript((work) => window.sessionStorage.setItem('vesconte:companies-work', work), kept)
    const wanted = orderOf([['netMargin', 1, 1], ['priceToEarnings', -1, 90]]).slice(0, 3)
    for (const [name, { at, done }] of Object.entries(PRESSES)) {
      await test.step(name, async () => {
        await page.reload()
        await expect(count(page)).toHaveText(/^\d+ companies$/)
        await weight(page, 'Net margin').fill('1')
        await weight(page, 'P/E').click()
        await page.keyboard.press('ControlOrMeta+a')
        await page.keyboard.type('90')
        const box = (await at(page).boundingBox())!
        await page.mouse.move(box.x + Math.min(box.width / 2, 300), box.y + box.height / 2)
        await page.waitForTimeout(620)
        await page.mouse.down()
        await page.waitForTimeout(160)
        await page.mouse.up()
        await done(page)
        // The number typed counts too, where the same two figures still make the order.
        if (['Save', 'a company', 'a plus', 'the missing companies'].includes(name)) expect(await symbols(page, 3)).toEqual(wanted)
      })
    }
  })

  test('on a phone, the button that opens the list', async ({ page }) => {
    await open(page, { viewport: PHONE })
    await build(page, TWO)
    await weight(page, 'P/E').fill('90')
    await page.waitForTimeout(40)
    await page.getByRole('button', { name: /^Show \d+ companies$/ }).click()
    await expect(button(page, 'Edit')).toBeVisible()
    expect(await symbols(page, 3)).toEqual(orderOf([['netMargin', 1, 5], ['priceToEarnings', -1, 90]]).slice(0, 3))
  })
})

test('after a choice the list waits for the pointer, and a moving row keeps its press', async ({ page }) => {
  await open(page, { still: false })
  // The plus of a figure on the line of names is where a row or another plus may stand next.
  await build(page, [['Net margin', 'Higher']])
  await figure(page, 'Dividend yield').dblclick({ delay: 20 })
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(2)
  await expect(page.locator('[data-company][data-open]')).toHaveCount(0)

  await remove(page, 'Dividend yield').click()
  await direction(page, 'Net margin', 'Lower').click()
  const pressed = await rows(page).nth(6).evaluate((item) => {
    const box = item.getBoundingClientRect()
    return { x: box.left + 260, y: box.top + box.height / 2 }
  })
  await page.mouse.move(pressed.x, pressed.y)
  await page.mouse.down()
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-company]')?.getAttribute('data-company'), pressed)
  await page.waitForTimeout(250)
  await page.mouse.up()
  await expect(page.locator('[data-company][data-open]')).toHaveAttribute('data-company', under!)
})

test('when the order changes the page stays where it is, and a first order starts at position 1', async ({ page }) => {
  await open(page)
  await build(page, THREE)
  await page.evaluate(() => window.scrollTo(0, 3000))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2900)
  const [before, order] = [await page.evaluate(() => window.scrollY), await symbols(page)]
  await direction(page, 'P/E', 'Higher').click()
  expect(await symbols(page)).not.toEqual(order)
  await page.waitForTimeout(150)
  expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThanOrEqual(1)

  await page.evaluate(() => window.scrollTo(0, 0))
  await button(page, 'Clear').click()
  await figure(page, 'Net margin').click()
  await page.evaluate(() => window.scrollTo(0, 240))
  await direction(page, 'Net margin', 'Higher').click()
  await expect(rows(page).first().getByText('01', { exact: true })).toBeInViewport({ ratio: 1 })
})

test('a letter that is a mark of the style sheets is still a place in the list', async ({ page }) => {
  const [first, ...others] = ANSWER.companies
  const quoted = { ...first!, name: `"${first!.name}"` }
  await page.route('**/api/companies/figures', (route) => route.fulfill({ json: { ...ANSWER, companies: [quoted, ...others] } }))
  await open(page, { viewport: { width: 820, height: 900 } })
  await page.evaluate(() => window.scrollTo(0, 3000))
  await page.getByRole('combobox', { name: 'Go to letter' }).selectOption('"')
  await expect(company(page, quoted.symbol).getByRole('button')).toBeFocused()
  await expect(company(page, quoted.symbol).locator('[data-row]')).toBeInViewport()
})

test('the site’s search finds a company in the list, by its other listing too, and opens it there', async ({ page }) => {
  const second = ANSWER.companies.find(({ otherSymbols }, index) => index > 200 && otherSymbols.length > 0)!
  await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: [
    ...companyTickersFixture(),
    { symbol: second.otherSymbols[0], name: `${second.name} Second Listing`, exchange: 'CPH', hasSignals: false },
    { symbol: 'QZFAR', name: 'Far Company', exchange: 'NASDAQ', hasSignals: false },
  ] } }))
  await open(page)
  const search = page.locator('.site-header').getByRole('combobox')
  const find = async (words: string, symbol: string) => {
    await search.click()
    await search.fill(words)
    await page.getByRole('option').filter({ hasText: symbol }).first().click()
  }
  const target = ANSWER.companies[400]!
  await find(target.name, target.symbol)
  await expect(company(page, target.symbol)).toHaveAttribute('data-open', '')
  await expect(async () => expect(await uncovered(company(page, target.symbol).locator('[data-row]'))).toBe(true)).toPass()
  await expect(page).toHaveURL('/companies')

  await find('Second Listing', second.otherSymbols[0]!)
  await expect(company(page, second.symbol)).toHaveAttribute('data-open', '')
  await expect(company(page, second.symbol).locator('[data-row]')).toBeInViewport()
  await expect(page.locator('[data-company][data-open]')).toHaveCount(1)

  // One that is not in the list opens its page, as everywhere else.
  await find('Far Company', 'QZFAR')
  await expect(page).toHaveURL('/stocks/QZFAR')
})

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

  test('the site’s header has its ground as soon as the page moves under it', async ({ page }) => {
    await open(page, { viewport: PHONE })
    const ground = () => page.locator('.site-header__row').evaluate((row) => getComputedStyle(row, '::before').backgroundColor)
    expect(await ground()).toBe('rgba(0, 0, 0, 0)')
    await page.evaluate(() => window.scrollTo(0, 8))
    await expect.poll(ground).not.toBe('rgba(0, 0, 0, 0)')
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(ground).toBe('rgba(0, 0, 0, 0)')
  })

  for (const width of [390, 320]) {
    test(`at ${width} px a letter, a search and the missing companies stop under the heading`, async ({ page }) => {
      // Three searches and a ranking of five figures.
      test.slow()
      await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: companyTickersFixture() } }))
      await open(page, { viewport: { width, height: 844 }, still: false })
      // Smooth scrolling learns the height of the list a moment after it is drawn.
      await page.waitForTimeout(400)
      const seen = async (part: Locator, what: string) => {
        await expect(part, what).toBeInViewport()
        await page.waitForTimeout(500)
        const gap = await part.evaluate((element) => element.getBoundingClientRect().top - document.querySelector('[data-list-heading]')!.getBoundingClientRect().bottom)
        expect(gap, `${what} is clear of the heading`).toBeGreaterThanOrEqual(0)
        expect(gap, `${what} is just under the heading`).toBeLessThan(80)
      }
      const find = async (symbol: string) => {
        // The site's header leaves on the way down.
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.locator('.site-header__search-trigger').tap()
        await page.locator('.site-header').getByRole('combobox').filter({ visible: true }).fill(symbol)
        await page.getByRole('option').filter({ hasText: symbol }).first().tap()
        await expect(company(page, symbol)).toHaveAttribute('data-open', '')
        await seen(company(page, symbol).locator('[data-row]'), `${symbol} from the search`)
      }
      for (const letter of ['M', 'C']) {
        await page.getByRole('combobox', { name: 'Go to letter' }).selectOption(letter)
        await seen(page.locator(`[data-letter="${letter}"] [data-row]`), `the letter ${letter}`)
      }
      await find(ANSWER.companies[400]!.symbol)

      const five: Pick[] = [...THREE, ['Dividend yield', 'Higher', 2], ['Payout ratio', 'Lower', 1]]
      await page.evaluate(() => window.scrollTo(0, 0))
      await build(page, five)
      await page.getByRole('button', { name: /^Show \d+ companies$/ }).tap()
      const order = await symbols(page, Infinity)
      await find(order[200]!)
      await find(ANSWER.companies.find(({ symbol }) => !order.includes(symbol))!.symbol)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.getByRole('link', { name: /missing a figure/ }).tap()
      await seen(page.locator('#missing small'), 'the missing companies')
    })
  }

  test('the figures fold away, the heading stays, and every control answers to 44 px', async ({ page }) => {
    await open(page, { viewport: PHONE })
    for (const name of ['Net margin', 'P/E']) await figure(page, name).tap()
    await expect(page.getByText('Profit ÷ sales').filter({ visible: true })).toHaveCount(1)
    await direction(page, 'Net margin', 'Higher').tap()
    await expect(page.getByText('Your order updates as you choose.'), 'the other figure has no direction yet').toBeVisible()
    await direction(page, 'P/E', 'Lower').tap()
    await weight(page, 'Net margin').fill('5')
    await weight(page, 'P/E').fill('3')
    await weight(page, 'P/E').press('Enter')
    // A press 21 px from the middle, up or down, still lands on the control.
    const small = await page.evaluate(() => {
      const stage = document.querySelector('[data-companies-stage]')!
      const controls = [...stage.querySelectorAll<HTMLElement>('button, input, select, [role="radio"], summary')]
      return controls.flatMap((control) => {
        control.scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = control.getBoundingClientRect()
        if (box.width === 0 || control.closest('[data-company]')) return []
        const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
        const missed = [-21, 21].some((off) => {
          const hit = document.elementFromPoint(middle.x, middle.y + off)
          return !hit || !(control.contains(hit) || hit.closest('label')?.contains(control))
        })
        return missed ? [control.getAttribute('aria-label') ?? control.textContent] : []
      })
    })
    expect(small).toEqual([])

    await page.getByRole('button', { name: '451 companies' }).tap()
    await expect(figure(page, 'Market cap')).toHaveCount(0)
    await expect(title(page)).toBeInViewport()
    await expect(page.getByText('Higher first')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 2400))
    await expect(page.locator('[data-columns]').getByText('Net margin')).toBeInViewport()
    expect(await sideways(page)).toBe(0)
    await page.evaluate(() => window.scrollTo(0, 0))
    await button(page, 'Edit').tap()
    await expect(figure(page, 'Market cap')).toBeVisible()
  })
})

test('beside the site’s header, scrolled a little, Save and a plus answer to the press', async ({ page }) => {
  // Eight places on the page, and the header settles at each.
  test.slow()
  await open(page)
  await build(page, THREE)
  const scrollTo = async (top: number) => {
    await page.evaluate((to) => window.scrollTo(0, to), top)
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(top)
    // The header takes its plate, and folds it, in a third of a second.
    await page.waitForTimeout(400)
  }
  const pressAt = async (target: Locator) => {
    const box = (await target.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  let next: Direction = 'Higher'
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 1000 })
    for (const top of [36, 60, 80]) {
      await direction(page, 'P/E', next).click()
      next = next === 'Higher' ? 'Lower' : 'Higher'
      await scrollTo(top)
      await pressAt(page.getByRole('button', { name: /^(Save|Replace saved)$/ }))
      await expect(button(page, 'Saved'), `Save at ${width}, scrolled ${top}`).toBeVisible()
    }
    await scrollTo(90)
    await pressAt(figure(page, 'Dividend yield'))
    await expect(remove(page, 'Dividend yield'), `a plus at ${width}`).toBeVisible()
    await remove(page, 'Dividend yield').click()
  }
  await page.locator('.site-header').getByRole('combobox').click()
  await expect(page.locator('.site-header').getByRole('combobox'), 'the header still answers').toBeFocused()
  await page.locator('.site-header .site-nav__trigger').first().click()
  await expect(page.locator('.site-header .site-nav__trigger').first()).toHaveAttribute('aria-expanded', 'true')
})

test('a long name is read whole once the company is open', async ({ page }) => {
  const long = ANSWER.companies.reduce((one, other) => (other.name.length > one.name.length ? other : one))
  await open(page)
  for (const state of ['A to Z', 'in an order']) {
    if (state !== 'A to Z') await build(page, TWO)
    const row = company(page, long.symbol)
    if ((await row.getAttribute('data-open')) === null) await row.getByRole('button').first().click()
    for (const width of [1440, 1200, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const name = row.getByRole('button', { name: long.name }).locator('span').first()
      await expect.poll(() => name.evaluate((words) => words.scrollWidth - words.clientWidth), `${state} at ${width}`).toBeLessThanOrEqual(0)
      expect(await sideways(page), `${state} at ${width}`).toBe(0)
    }
    await page.setViewportSize(DESK)
  }
})

test('no width scrolls sideways, blank, ordered or with a company open', async ({ page }) => {
  await open(page)
  const widths = [320, 390, 700, 820, 1199, 1200, 1440, 1920]
  const check = async (state: string) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(() => sideways(page), `${state} at ${width}`).toBe(0)
      await expect.poll(() => crowded(page), `${state} at ${width}`).toEqual([])
    }
    await page.setViewportSize(DESK)
  }
  await check('blank')
  await build(page, [...THREE, ['Dividend yield', 'Higher', 2], ['Payout ratio', 'Lower', 1]])
  await rows(page).nth(2).getByRole('button').first().click()
  await check('five figures and a company open')
})

for (const figures of [5, 6] as const) {
  test(`with ${figures} figures nothing speaks of more`, async ({ page }) => {
    await open(page, { figures })
    await expect(page.getByRole('group', { name: 'Figures' }).getByRole('button', { name: /^Choose / })).toHaveCount(figures)
    await expect(figure(page, 'Dividend yield')).toHaveCount(0)
    for (const name of ['Earnings growth', 'Market cap', 'Net margin', 'Price to sales', 'Revenue growth']) await figure(page, name).click()
    await expect(page.getByText('Five figures at most. Remove one to add another.')).toHaveCount(figures === 5 ? 0 : 1)
    await expect(page.locator('main')).not.toContainText(/\beight\b/i)
  })
}

test('a failure says so and asks again only when the reader does; a limit says how long', async ({ page }) => {
  let answers = 0
  let answer: { status: number; headers?: Record<string, string> } = { status: 503 }
  await page.route('**/api/companies/figures', (route) => {
    answers += 1
    return answer.status === 200 ? route.fulfill({ json: ANSWER }) : route.fulfill({ ...answer, json: { error: 'backend_unavailable' } })
  })
  await page.goto('/companies')
  await expect(page.getByRole('heading', { name: 'Companies didn’t load' })).toBeVisible()
  await expect(page.getByText('We own shares in at least one company shown on this site.')).toBeVisible()
  expect(answers).toBe(1)
  await button(page, 'Try again').focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => answers).toBe(2)
  await expect(button(page, 'Try again'), 'failed again, the focus is back on the button').toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Companies didn’t load' })).toHaveCount(1)

  answer = { status: 429, headers: { 'retry-after': '1500' } }
  await page.keyboard.press('Enter')
  await expect(page.getByText('You can try again in about 25 minutes.')).toBeVisible()
  await expect(button(page, 'Try again')).toBeDisabled()
  await expect(title(page), 'a button that waits cannot have the focus').toBeFocused()
  expect(answers).toBe(3)

  answer = { status: 503 }
  await page.reload()
  await button(page, 'Try again').focus()
  answer = { status: 200 }
  await page.keyboard.press('Enter')
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
  await expect(title(page), 'the figures came').toBeFocused()
})

test('closed, the page and its figures are a 404 and nothing names them', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  const response = await page.request.get('/companies')
  expect(response.status()).toBe(404)
  const html = await response.text()
  expect(html).toContain('<title>Not found · Vesconte</title>')
  expect(html).not.toContain('Build your ranking')
  expect((await page.request.get('/api/companies/figures')).status()).toBe(404)
})
