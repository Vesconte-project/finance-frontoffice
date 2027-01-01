import { expect, test, type Page } from './fixtures/test'
import {
  ANSWER, THREE, TWO, PHONE, DESK, figure, remove, direction, weight, count, title, rows, company, symbols, button, open, build, orderOf, uncovered, fromAnother, sideways,
} from './fixtures/companies-page'

/*
 * The ranking the reader builds (/companies), over about 640 invented companies that the stub
 * backend answers with (e2e/fixtures/companies.mjs). The list itself is in list-companies.spec.ts.
 */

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
  expect(await page.locator('main').evaluate((main) => {
    const stage = main.querySelector('[data-companies-stage]')!
    return [...main.querySelectorAll('button, a, input, select, h1, h2')].every((part) => stage.contains(part))
  }), 'every control is inside the part that is not measured').toBe(true)

  await build(page, THREE)
  await button(page, 'Save').click()
  expect(asked.filter((request) => request.includes('/api/companies'))).toEqual(['GET /api/companies/figures'])
  expect(asked.filter((request) => /POST|netMargin|priceToEarnings|weight/.test(request) && !request.includes('/api/analytics'))).toEqual([])
  expect(new URL(page.url()).search).toBe('')

  // The site measures no press, not even one outside the page. An event would be sent within 1.5 seconds.
  await page.locator('.site-header .site-nav__trigger').first().click()
  await page.waitForTimeout(2_000)
  expect(measured).toEqual([])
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

test('the card of a company no longer tracked says so in the place of its price', async ({ page }) => {
  await page.route('**/api/stocks/*/card', async (route) => route.fulfill({ response: await route.fetch({ url: new URL('/api/stocks/QAENDED/card', route.request().url()).href }) }))
  await open(page)
  const row = rows(page).nth(1)
  await row.getByRole('button').first().click()
  await expect(row).toContainText('Price: Not trackedLast session Jul 31')
  await expect(row.getByText('$18.40')).toHaveCount(0)
  await expect(row.getByRole('img', { name: /^Price/ })).toHaveCount(0)
})

test('a refresh keeps the work', async ({ page }) => {
  await open(page)
  await build(page, TWO)
  const order = await symbols(page)
  await page.reload()
  await expect(title(page)).toHaveText('Your ranking')
  expect(await symbols(page)).toEqual(order)
  await expect(weight(page, 'P/E')).toHaveValue('3')
})

test('Save, Open saved, Clear and Undo do what they say', async ({ page }) => {
  await open(page)
  await build(page, TWO)
  const order = await symbols(page)
  await button(page, 'Save').click()
  await expect(button(page, 'Saved')).toBeVisible()
  const clear = await button(page, 'Clear').boundingBox()
  await direction(page, 'P/E', 'Higher').click()
  const other = await symbols(page)
  expect(other).not.toEqual(order)
  await expect(button(page, 'Replace saved')).toBeVisible()
  // A typed number changes that word by itself: a press on its way to Clear would replace the saved ranking.
  expect(await button(page, 'Clear').boundingBox()).toEqual(clear)

  await button(page, 'Clear').click()
  await expect(title(page)).toHaveText('Build your ranking')
  await button(page, 'Undo').click()
  expect(await symbols(page)).toEqual(other)
  await button(page, 'Clear').click()
  await button(page, 'Open saved').click()
  expect(await symbols(page)).toEqual(order)
  await expect(button(page, 'Saved')).toBeVisible()
})

test('another visit opens blank and offers the saved ranking, until it is deleted', async ({ page }) => {
  await open(page)
  await build(page, TWO)
  const order = await symbols(page)
  await button(page, 'Save').click()
  await expect(button(page, 'Saved')).toBeVisible()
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

/** From the next load on, a page has not loaded until this is let go. */
async function holdLoad(page: Page): Promise<() => void> {
  const image = Promise.withResolvers<void>()
  await page.route('**/late.png', async (route) => {
    await image.promise
    await route.abort()
  })
  await page.addInitScript(() => {
    new Image().src = '/late.png'
  })
  return image.resolve
}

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
    // The browser scrolls a page back by itself too, and tries last when everything has loaded: here, after the list is back.
    const letGo = await holdLoad(page)
    await page.reload({ waitUntil: 'commit' })
    await settled()
    letGo()
    await page.waitForLoadState()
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

/** Where `goDownTheList` ends: some pixels off 9000, as the rows take their real height when they come on screen. */
const FAR_DOWN = 8500

/** Far down the list, once the page stays there: the last choice still brings its controls into view for a moment. */
async function goDownTheList(page: Page): Promise<void> {
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, 9000))
    await page.waitForTimeout(250)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(FAR_DOWN)
  }).toPass({ timeout: 10_000 })
}

test('a refresh cut short costs neither the list nor the pages opened after it their place', async ({ page }) => {
  // The list is opened nine times.
  test.slow()
  const place = () => page.evaluate(() => window.scrollY)
  // Again if a page that has just opened still goes to its top.
  const goTo = (top: number) => expect(async () => {
    await page.evaluate((to) => window.scrollTo(0, to), top)
    await page.waitForTimeout(100)
    expect(await place()).toBe(top)
  }).toPass({ timeout: 10_000 })
  const refresh = async () => {
    await page.reload({ waitUntil: 'commit' })
    await expect(rows(page).first()).toBeAttached()
    await expect.poll(place).toBeGreaterThan(FAR_DOWN)
    // The page holds its place for its first frames.
    await page.waitForTimeout(300)
  }
  /** By a link of the foot of the page, without going there. */
  const follow = async (name: string, path = `/${name.toLowerCase()}`) => {
    await page.locator('footer').getByRole('link', { name, exact: true }).dispatchEvent('click')
    await expect(page).toHaveURL(path)
  }
  const backFindsThePlace = async () => {
    await follow('FAQ')
    await goTo(500)
    await follow('Plans', '/pricing')
    await page.goBack()
    await expect.poll(place).toBe(500)
    await page.goBack()
    await expect.poll(place).toBeGreaterThan(FAR_DOWN)
  }
  await open(page, { still: false })
  await goDownTheList(page)

  await test.step('by another refresh', async () => {
    const letGo = await holdLoad(page)
    await refresh()
    await refresh()
    letGo()
    await page.waitForLoadState()
    // At each new size of the window ScrollTrigger sets again what it found when the page opened, a moment later.
    await page.setViewportSize({ ...DESK, height: 900 })
    await page.waitForTimeout(500)
    await backFindsThePlace()
  })
  await test.step('by a page opened from it', async () => {
    const letGo = await holdLoad(page)
    await refresh()
    await follow('FAQ')
    letGo()
    await page.waitForLoadState()
    await page.goBack()
    await expect.poll(place).toBeGreaterThan(FAR_DOWN)
    await backFindsThePlace()
  })
  await test.step('by a page opened from its top', async () => {
    const letGo = await holdLoad(page)
    await refresh()
    await goTo(0)
    await follow('FAQ')
    letGo()
    await page.waitForLoadState()
    await goTo(500)
    await page.goBack()
    await expect(rows(page).first()).toBeAttached()
    await expect.poll(place).toBe(0)
  })
})

test('a refresh at the top leaves the reader where they go before the list is there', async ({ page }) => {
  const place = () => page.evaluate(() => window.scrollY)
  await open(page, { still: false, viewport: PHONE })
  const list = Promise.withResolvers<void>()
  await page.route('**/api/companies/figures', async (route) => {
    await list.promise
    await route.continue()
  })
  await page.reload()
  await expect(rows(page)).toHaveCount(0)
  await page.evaluate(() => window.scrollTo(0, 150))
  await expect.poll(place).toBe(150)
  list.resolve()
  await expect(rows(page).first()).toBeAttached()
  // The page holds its place for its first frames.
  await page.waitForTimeout(300)
  expect(await place()).toBe(150)
})

test('a refresh cut short on a phone, where no company is on screen, opens there again', async ({ page }) => {
  // The list is opened three times.
  test.slow()
  const place = () => page.evaluate(() => window.scrollY)
  await open(page, { still: false, viewport: PHONE })
  // Five figures without a direction: their controls fill the first screen.
  for (const name of ['P/E', 'Dividend yield', 'Net margin', 'Revenue growth', 'Market cap']) await figure(page, name).click()
  await goDownTheList(page)
  const letGo = await holdLoad(page)
  const refresh = async () => {
    await page.reload({ waitUntil: 'commit' })
    await expect(rows(page).first()).toBeAttached()
    await page.waitForTimeout(300)
  }
  await refresh()
  await expect.poll(place).toBeGreaterThan(FAR_DOWN)
  await page.evaluate(() => window.scrollTo(0, 200))
  await expect.poll(place).toBe(200)
  await expect(rows(page).first()).not.toBeInViewport()
  await refresh()
  expect(await place()).toBe(200)
  letGo()
  await page.waitForLoadState()
  await page.waitForTimeout(300)
  expect(await place()).toBe(200)
})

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

test('released, a visitor goes from Today to the companies without signing in', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=signed-out', url: baseURL! }])
  await page.goto('/pricing')
  await expect(page.locator('.site-header').getByRole('link', { name: 'Join' })).toBeVisible({ timeout: 15_000 })
  await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
  await page.locator('#site-header-menu').getByRole('link', { name: 'Companies', exact: true }).click()
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page).toHaveTitle('Build your ranking · Vesconte')
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
})

for (const viewport of [DESK, PHONE]) {
  test(`at ${viewport.width} wide, how the order works names the sources of the answer`, async ({ page }) => {
    const method = page.locator('[data-companies-stage] details').filter({ hasText: 'How the order works' })
    await open(page, { viewport })
    await method.locator('summary').click()
    await expect(method.getByText('Figures from company filings and Yahoo Finance. Updated Dec 18, 2026.', { exact: true })).toBeVisible()

    await page.route('**/api/companies/figures', (route) => route.fulfill({ json: fromAnother(ANSWER) }))
    await page.reload()
    await method.locator('summary').click()
    await expect(method.getByText('Figures from Another source and company filings. Updated Dec 18, 2026.', { exact: true })).toBeVisible()
    expect(await sideways(page)).toBe(0)
  })
}
