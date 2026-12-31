import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { companyFiguresFixture, companyTickersFixture } from './fixtures/companies.mjs'
import { ANSWER, button, count, DESK, PHONE, sideways, type Company } from './fixtures/companies-page'

/*
 * The figures of a company on its Overview, under the price chart: the ones /companies offers, in the
 * place our score had. The invented companies and their pages are in e2e/fixtures/companies.mjs.
 */

const NAMES = ['Dividend yield', 'Earnings growth', 'Market cap', 'Net margin', 'Payout ratio', 'P/E', 'Price to sales', 'Revenue growth']
const KEYS = ['dividendYield', 'earningsGrowth', 'marketCap', 'netMargin', 'payoutRatio', 'priceToEarnings', 'priceToSales', 'revenueGrowth']
const missing = ({ values }: Company) => KEYS.filter((key) => values[key]!.value === null)
const FULL = ANSWER.companies.find((company) => company.name === 'Larkvane Steel')!
const PARTLY = ANSWER.companies.find((company) => missing(company).length === 3)!
const TWICE = ANSWER.companies.find((company) => company.otherSymbols.length > 0)!

/** Visible: a page still arriving has a hidden copy for a moment. */
const block = (page: Page) => page.locator('[data-company-figures]:visible')
const one = (page: Page, key: string) => block(page).locator(`[data-figure="${key}"]`)
const dots = (page: Page, key: string) => one(page, key).getByRole('slider')
const chart = (page: Page) => page.locator('[data-temporal-line-chart]:visible')
const facts = (page: Page) => page.locator('[data-chart-facts]:visible')
const oldScore = (page: Page) => page.locator('[data-overview-grade]')
const answerWith = (context: BrowserContext, access: string, url: string) =>
  context.addCookies([{ name: 'model_lab_preview', value: `access=${access}`, url }])

/** Counts what the browser asks our server for the figures. */
function reads(page: Page): () => number {
  let asked = 0
  page.on('request', (request) => { if (new URL(request.url()).pathname === '/api/companies/figures') asked += 1 })
  return () => asked
}

async function open(page: Page, symbol: string, { viewport = DESK, motion = 'reduce' as 'reduce' | 'no-preference' } = {}) {
  await page.setViewportSize(viewport)
  await page.emulateMedia({ reducedMotion: motion })
  await page.goto(`/stocks/${symbol}`)
}

/** Keeps the figures back; the function it gives lets them through. */
async function holdAnswer(page: Page, answer: object = ANSWER): Promise<() => void> {
  let letThrough = () => {}
  const held = new Promise<void>((resolve) => { letThrough = resolve })
  await page.route('**/api/companies/figures', async (route) => {
    await held
    await route.fulfill({ json: answer })
  })
  return letThrough
}

/** The answer with some figures of one company missing. */
const answerWithout = (symbol: string, keys: readonly string[]) => ({
  ...ANSWER,
  companies: ANSWER.companies.map((company) => (company.symbol !== symbol ? company : {
    ...company,
    values: { ...company.values, ...Object.fromEntries(keys.map((key) => [key, { value: null, asOf: null, periodEnd: null, source: null, reason: 'checking' }])) },
  })),
})

/** Drawn: every figure has the dots it can be read by. */
async function ready(page: Page, figures = 8) {
  await expect(block(page)).toHaveAttribute('data-company-figures', 'ready')
  await expect(block(page).getByRole('slider')).toHaveCount(figures)
}

/** "Higher than 593 of 641", counted here one company at a time. */
function standing(company: Company, key: string): RegExp {
  const own = company.values[key]!.value!
  const others = ANSWER.companies.filter((other) => other.symbol !== company.symbol && other.values[key]!.value !== null)
  const lower = others.filter((other) => other.values[key]!.value! < own).length
  const same = others.filter((other) => other.values[key]!.value === own).length
  const many = lower === 0 ? `none of ${others.length}` : lower === others.length ? `all ${others.length}` : `${lower} of ${others.length}`
  return new RegExp(`^Higher than ${many}${same ? `Same as ${same}` : ''}$`)
}

const box = async (part: Locator) => (await part.filter({ visible: true }).boundingBox())!

for (const [device, viewport, across] of [['computer', DESK, 4], ['phone', PHONE, 2]] as const) {
  test(`on a ${device} the figures stand under the chart, A to Z, each with where the company stands`, async ({ page }) => {
    const asked = reads(page)
    await open(page, FULL.symbol, { viewport })
    await ready(page)
    await expect(oldScore(page)).toHaveCount(0)
    await expect(page.locator('[data-stock-ticker-layout]')).not.toContainText(/\bscor|\bstanding|dimensions observed/i)
    await expect(page.locator('[data-listings-currency-dialog]').first()).toContainText('not a traded listing. Ratios don’t change.')
    await expect(block(page).getByRole('heading', { level: 3 })).toHaveText(NAMES)
    for (const key of KEYS) {
      await expect(one(page, key).locator('[class*="stand"]')).toHaveText(standing(FULL, key))
      await expect(one(page, key).locator('[class*="ring"]')).toBeVisible()
      await expect(one(page, key).locator('[class*="source"]')).toHaveText(/\w{3} \d{1,2}, 20\d\d(Yahoo Finance|Company filings)/)
    }
    await expect(facts(page)).not.toContainText('Market cap')

    const above = await box(chart(page))
    const figures = await box(block(page))
    expect(figures.y).toBeGreaterThan(above.y + above.height)
    const places = await Promise.all(KEYS.map((key) => box(one(page, key))))
    expect(new Set(places.map(({ x }) => Math.round(x))).size).toBe(across)
    expect(places.slice(0, across).every(({ y }) => Math.abs(y - places[0]!.y) < 1)).toBe(true)
    expect(await sideways(page)).toBe(0)
    expect(asked()).toBe(1)

    await expect(block(page)).toHaveAttribute('data-analytics-ignore', '')
  })
}

test('no width from the smallest phone up cuts a word or scrolls sideways', async ({ page }) => {
  await open(page, PARTLY.symbol)
  await ready(page, 8)
  for (const width of [320, 360, 390, 480, 700, 820, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => sideways(page), `${width}px`).toBe(0)
    const cut = await block(page).evaluate((element) => [...element.querySelectorAll<HTMLElement>('p, h2, h3')]
      .filter((part) => part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline' && !part.closest('[class*="axis"]') && !part.classList.contains('sr-only'))
      .map((part) => part.textContent))
    expect(cut, `${width}px`).toEqual([])
  }
})

test('a missing figure says why, and draws the others without a company of their own', async ({ page }) => {
  await open(page, PARTLY.symbol)
  await ready(page)
  for (const key of missing(PARTLY)) {
    await expect(one(page, key)).toHaveAttribute('data-missing', '')
    await expect(one(page, key).locator('[class*="stand"]')).toHaveText(/needs|earlier loss|out of date/)
    await expect(one(page, key).locator('[class*="ring"]')).toHaveCount(0)
  }
  await expect(block(page)).not.toContainText(/(^|\s)[—–-](\s|$)/)
})

test('a company is found by its other listing', async ({ page }) => {
  await open(page, TWICE.otherSymbols[0]!)
  await ready(page)
  await expect(one(page, 'marketCap').locator('[class*="stand"]')).toHaveText(standing(TWICE, 'marketCap'))
})

test('a company with no figures says so once, and draws no cloud and no key', async ({ page }) => {
  await open(page, 'QAS')
  await expect(block(page).getByRole('heading', { name: 'No figures for QAS' })).toBeVisible()
  await expect(block(page).getByRole('link', { name: 'Open fundamentals' })).toHaveAttribute('href', '/stocks/QAS/fundamentals')
  await expect(block(page)).not.toContainText(/not available|One dot per company|Lower/i)
  await expect(block(page).locator('canvas')).toHaveCount(0)
})

test('an answer shorter than its places moves nothing under it for a reader who has gone past', async ({ page }) => {
  // Some browsers hold the page themselves and some do not: it stays in both, and never moves twice. Where motion is
  // wanted Lenis moves the page, and an open menu has it stopped.
  for (const [motion, anchor, symbol, answer, menu] of [
    ['reduce', 'auto', 'QAS', { json: ANSWER }], ['reduce', 'none', 'QAS', { json: ANSWER }], ['reduce', 'none', FULL.symbol, { status: 502, json: {} }],
    ['no-preference', 'auto', 'QAS', { json: ANSWER }], ['no-preference', 'none', 'QAS', { json: ANSWER }], ['no-preference', 'none', 'QAS', { json: ANSWER }, 'menu'],
  ] as const) {
    const said = [motion, anchor, symbol, menu].join(' ')
    let letThrough = () => {}
    const held = new Promise<void>((resolve) => { letThrough = resolve })
    await page.route('**/api/companies/figures', async (route) => { await held; await route.fulfill(answer) })
    await open(page, symbol, { viewport: PHONE, motion })
    await expect(page.locator('html')).toHaveAttribute('data-scroll-runtime', motion === 'reduce' ? 'native-reduced' : 'smooth')
    await expect(block(page)).toHaveAttribute('data-company-figures', 'loading')
    await page.evaluate(() => document.fonts.ready)
    const [before, full] = await page.evaluate(async (overflowAnchor) => {
      for (const part of [document.documentElement, document.body]) part.style.overflowAnchor = overflowAnchor
      const figures = [...document.querySelectorAll('[data-company-figures]')].find((one) => one.getClientRects().length)!
      window.scrollTo({ top: figures.getBoundingClientRect().bottom + window.scrollY - 400, behavior: 'instant' })
      await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)))
      return [figures.getBoundingClientRect().bottom, figures.getBoundingClientRect().height]
    }, anchor)
    expect(before, said).toBeCloseTo(400, 0)
    const opened = page.getByRole('dialog', { name: 'Menu' })
    if (menu) {
      // Pressed where it is: Playwright's own click moves the page to reach a button in a band that is folding.
      await page.locator('[data-ticker-mobile-menu-trigger]').filter({ visible: true }).evaluate((element) => (element as HTMLElement).click())
      await expect(opened).toBeVisible()
      expect(await block(page).evaluate((element) => element.getBoundingClientRect().bottom), said).toBeCloseTo(400, 0)
    }
    // Every frame is looked at.
    const seen = page.evaluate(async () => {
      const figures = [...document.querySelectorAll('[data-company-figures]')].find((one) => one.getClientRects().length)!
      const at = () => figures.getBoundingClientRect().bottom, ends = [at()]
      let left = 20
      while (left > 0) { await new Promise((next) => requestAnimationFrame(next)); ends.push(at()); if (figures.getAttribute('data-company-figures') !== 'loading') left -= 1 }
      return { most: Math.max(...ends) - Math.min(...ends), height: figures.getBoundingClientRect().height }
    })
    letThrough()
    const { most, height } = await seen
    expect(height, said).toBeLessThan(full - 400)
    expect(most, said).toBeLessThanOrEqual(1)
    if (menu) await expect(opened).toBeVisible()
    await page.unroute('**/api/companies/figures')
  }
})

test('the key names no ring and no lower dot where the company has no value at all', async ({ page }) => {
  await page.route('**/api/companies/figures', (route) => route.fulfill({ json: answerWithout(FULL.symbol, KEYS) }))
  await open(page, FULL.symbol)
  await ready(page)
  await expect(block(page).locator('[class*="ring"], [data-ring]')).toHaveCount(0)
  await expect(block(page).locator('header')).toHaveText('FiguresOne dot per company')
})

test('the page keeps its market cap under the chart where the figures have none, and nothing before it moves', async ({ page }) => {
  const nextEarnings = () => facts(page).locator('div').first().boundingBox()
  const without = [
    ['no row', 'QAS', { json: ANSWER }],
    ['a missing figure', FULL.symbol, { json: answerWithout(FULL.symbol, ['marketCap']) }],
    ['a failure', FULL.symbol, { status: 502, json: {} }],
  ] as const
  for (const [why, symbol, answer] of without) {
    let letThrough = () => {}
    const held = new Promise<void>((resolve) => { letThrough = resolve })
    await page.route('**/api/companies/figures', async (route) => {
      await held
      await route.fulfill(answer)
    })
    await open(page, symbol)
    await expect(facts(page), why).toHaveText(/^Next earnings\w{3} \d+, \d{4} · 16:30, New York time · expected day$/)
    const before = await nextEarnings()
    letThrough()
    await expect(facts(page), why).toHaveText(/^Next earnings\w{3} \d+, \d{4} · 16:30, New York time · expected dayMarket cap\$[\d.]+[TB]$/)
    expect(await nextEarnings(), why).toEqual(before)
    await page.unroute('**/api/companies/figures')
  }
})

test('the market cap has its place from the first paint, and nothing on the page moves when it comes late', async ({ page }) => {
  const places = () => page.evaluate(() => ['[data-chart-facts]', '[data-chart-range]', '[data-company-figures]'].map((part) => {
    const { y } = [...document.querySelectorAll(part)].find((one) => one.getClientRects().length)!.getBoundingClientRect()
    return Math.round(y + window.scrollY)
  }))
  for (const width of [320, PHONE.width, 430, 560, 700, 1280]) {
    for (const [why, symbol, answer, comes] of [
      ['no row', 'QAS', { json: ANSWER }, true],
      ['a missing figure', FULL.symbol, { json: answerWithout(FULL.symbol, ['marketCap']) }, true],
      ['a failure', FULL.symbol, { status: 502, json: {} }, true],
      ['a figure that has it', FULL.symbol, { json: ANSWER }, false],
    ] as const) {
      const said = `${width}px, ${why}`
      let letThrough = () => {}
      const held = new Promise<void>((resolve) => { letThrough = resolve })
      await page.route('**/api/companies/figures', async (route) => { await held; await route.fulfill(answer) })
      await open(page, symbol, { viewport: { width, height: 844 } })
      await expect(block(page), said).toHaveAttribute('data-company-figures', 'loading')
      await page.evaluate(() => document.fonts.ready)
      // Nobody sees or hears the place while it is empty.
      await expect(facts(page), said).not.toContainText('Market cap')
      await expect(facts(page).locator('[data-keeps-place]'), said).toBeHidden()
      await expect(facts(page).locator('[data-keeps-place]'), said).toHaveAttribute('aria-hidden', 'true')
      const before = await places()
      letThrough()
      await expect(block(page), said).not.toHaveAttribute('data-company-figures', 'loading')
      await expect(facts(page).getByText('Market cap', { exact: true }), said).toHaveCount(comes ? 1 : 0)
      expect(await places(), said).toEqual(before)
      await page.unroute('**/api/companies/figures')
    }
  }
})

test('the arrow keys read any company from the smallest value to the largest', async ({ page }) => {
  await open(page, FULL.symbol)
  await ready(page)
  const margin = dots(page, 'netMargin')
  const byValue = ANSWER.companies.filter(({ values }) => values.netMargin!.value !== null)
    .sort((a, b) => a.values.netMargin!.value! - b.values.netMargin!.value!)
  await margin.focus()
  await expect(margin).toHaveAttribute('aria-valuetext', /^8\.7%\. Higher than \d+ of \d+$/)
  await margin.press('Home')
  await expect(margin).toHaveAttribute('aria-valuetext', new RegExp(`^${byValue[0]!.name}, −`))
  await margin.press('ArrowRight')
  await expect(margin).toHaveAttribute('aria-valuetext', new RegExp(`^${byValue[1]!.name}, −`))
  await expect(one(page, 'netMargin').locator('[data-reading]')).toContainText(byValue[1]!.name)
  await margin.press('End')
  await expect(margin).toHaveAttribute('aria-valuenow', String(byValue.length))
  await expect(margin).toHaveAttribute('aria-valuetext', new RegExp(`^${byValue.at(-1)!.name}, `))
  await margin.press('Escape')
  await expect(one(page, 'netMargin').locator('[data-reading]')).toHaveCount(0)
  await margin.press('Tab')
  await expect(dots(page, 'payoutRatio')).toBeFocused()
})

test('pointing at a dot names its company, and a touch reads the nearest one', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: PHONE, hasTouch: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(`/stocks/${FULL.symbol}`)
  await ready(page)
  const plot = dots(page, 'priceToEarnings')
  const reading = one(page, 'priceToEarnings').locator('[data-reading]')
  await plot.scrollIntoViewIfNeeded()
  const { x, y, width, height } = await box(plot)
  await page.touchscreen.tap(x + width * 0.6, y + height / 2)
  await expect(reading).toHaveText(/[A-Z][a-z]+ .+ \d/)
  await page.mouse.move(x + width * 0.5, y + height / 2)
  await expect(reading).toHaveCount(1)
  await page.mouse.move(x + width / 2, y - 200)
  await expect(reading).toHaveCount(0)
  await context.close()
})

test('a touch that scrolls the page reads no company, and a reading ends with a touch elsewhere', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: PHONE, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(`/stocks/${FULL.symbol}`)
  await ready(page)
  const fingers = await context.newCDPSession(page)
  const plot = dots(page, 'priceToEarnings')
  const reading = one(page, 'priceToEarnings').locator('[data-reading]')
  /** A finger put on the middle of the cloud and moved, in steps, before it leaves. */
  const drag = async (byX: number, byY: number) => {
    await plot.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    const { x, y, width, height } = await box(plot)
    const point = (step: number) => [{ x: x + width / 2 + byX * step, y: y + height / 2 + byY * step }]
    await fingers.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
    for (let step = 1; step <= 10; step += 1) await fingers.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(step) })
    await fingers.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const top = () => page.evaluate(() => window.scrollY)
  await plot.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  const from = await top()
  await drag(0, -15)
  await expect.poll(top).toBeGreaterThan(from + 50)
  await expect(reading).toHaveCount(0)

  // Moved sideways it reads, and stays read: no tap gave the cloud the focus.
  await drag(5, 0)
  await expect(reading).toHaveCount(1)
  await page.getByRole('heading', { name: 'Figures', exact: true }).tap()
  await expect(reading).toHaveCount(0)
  await context.close()
})

test('with the reader’s own colours the key still shows the two dots it explains', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page, FULL.symbol)
  await ready(page)
  const [lower, others, paper] = await block(page).evaluate((element) =>
    [...element.querySelectorAll('[data-dot]'), document.body].map((part) => getComputedStyle(part).backgroundColor))
  expect(new Set([lower, others, paper]).size).toBe(3)
})

test('the dots leave the line once, and with reduced motion they are in place at once', async ({ page }) => {
  const moving = () => dots(page, 'netMargin').locator('canvas').evaluate((canvas) => canvas.getAnimations().length)
  await open(page, FULL.symbol)
  await ready(page)
  expect(await moving()).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const letThrough = await holdAnswer(page)
  await page.goto(`/stocks/${FULL.symbol}`)
  await expect(block(page)).toHaveAttribute('data-company-figures', 'loading')
  await block(page).evaluate((element) => element.addEventListener('animationstart', ({ target }) => {
    if (target instanceof HTMLCanvasElement) element.dataset.left = `${Number(element.dataset.left ?? 0) + 1}`
  }))
  letThrough()
  await expect(block(page)).toHaveAttribute('data-left', '8')
  await expect.poll(moving).toBe(0)
  await page.setViewportSize({ width: 1300, height: 900 })
  expect(await moving(), 'another size does not raise them again').toBe(0)
  await expect(block(page)).toHaveAttribute('data-left', '8')
})

for (const offered of [8, 5]) {
  test(`the figures come where their places stood, with no name there before: ${offered} offered`, async ({ page }) => {
    for (const viewport of [DESK, { width: 375, height: 667 }, PHONE, { width: 820, height: 1180 }]) {
      const letThrough = await holdAnswer(page, companyFiguresFixture({ figures: offered }))
      await open(page, FULL.symbol, { viewport })
      await expect(block(page)).toHaveAttribute('data-company-figures', 'loading')
      await expect(block(page).getByRole('heading', { level: 3 })).toHaveCount(0)
      expect(await sideways(page)).toBe(0)
      /** Where every place and each part of it stands, from the top of the block. */
      const places = () => block(page).evaluate((element) => {
        const { top } = element.getBoundingClientRect()
        return [...element.querySelectorAll('li')].map((place) => [place, ...place.children].map((part) => {
          const { top: at, left, height } = part.getBoundingClientRect()
          return [at - top, part === place ? left : 0, height].map(Math.round)
        }))
      })
      const before = await places()
      expect(before).toHaveLength(8)
      const { height } = await box(block(page))
      letThrough()
      await ready(page, offered)
      expect(await places(), `${viewport.width}px`).toEqual(before.slice(0, offered))
      // Two in a row, five need one row less than eight.
      if (offered === 8 || viewport.width >= 820) expect((await box(block(page))).height).toBe(height)
      await page.unroute('**/api/companies/figures')
    }
  })
}

test('the pages of a visit share one read, and /companies the same one', async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: companyTickersFixture() } }))
  const asked = reads(page)
  await open(page, FULL.symbol)
  await ready(page)
  await page.getByRole('link', { name: 'Fundamentals', exact: true }).first().click()
  await expect(page).toHaveURL(/fundamentals/)
  await expect(block(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Overview', exact: true }).first().click()
  await ready(page)
  const search = page.locator('[data-header-search]').first().getByRole('combobox')
  await search.click()
  await search.fill(TWICE.symbol)
  await page.getByRole('option').filter({ hasText: TWICE.name }).first().click()
  await expect(page).toHaveURL(new RegExp(`/stocks/${TWICE.symbol}`))
  await ready(page)
  await expect(one(page, 'marketCap').locator('[class*="stand"]')).toHaveText(standing(TWICE, 'marketCap'))
  // The link of the header's menu needs the reader's account; this is what it does.
  await page.evaluate(() => (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push('/companies'))
  await expect(count(page)).toHaveText(`${ANSWER.companies.length} companies, A to Z`)
  expect(asked()).toBe(1)
})

test('a failure says so and asks again only when the reader does; a limit says how long', async ({ page }) => {
  let answer: Parameters<import('@playwright/test').Route['fulfill']>[0] = { status: 502, json: {} }
  await page.route('**/api/companies/figures', (route) => route.fulfill(answer))
  const asked = reads(page)
  await open(page, FULL.symbol)
  await expect(block(page)).toContainText(`${FULL.symbol} figures didn’t load`)
  await expect(chart(page).locator('svg')).toBeVisible()
  expect(asked()).toBe(1)

  answer = { status: 429, headers: { 'retry-after': '240' }, json: {} }
  await block(page).getByRole('button', { name: 'Try again' }).click()
  await expect(block(page)).toContainText('You can try again in about 4 minutes.')
  await expect(button(page, 'Try again')).toBeDisabled()
  expect(asked()).toBe(2)

  // Another page of the visit does not ask before the time either.
  await page.getByRole('link', { name: 'Fundamentals', exact: true }).first().click()
  await expect(page).toHaveURL(/fundamentals/)
  await page.getByRole('link', { name: 'Overview', exact: true }).first().click()
  await expect(block(page)).toContainText('You can try again in about 4 minutes.')
  expect(asked()).toBe(2)
})

test('Try again brings the figures and leaves the reader at the block', async ({ page }) => {
  let down = true
  await page.route('**/api/companies/figures', (route) => (down ? route.fulfill({ status: 502, json: {} }) : route.fulfill({ json: ANSWER })))
  await open(page, FULL.symbol, { viewport: PHONE })
  const again = block(page).getByRole('button', { name: 'Try again' })
  // The button is on the screen and the title already above it: the figures still come from the title down.
  const top = () => block(page).evaluate((element) => Math.round(element.getBoundingClientRect().top))
  await again.evaluate((element) => { element.focus({ preventScroll: true }); window.scrollBy({ top: element.closest('[data-company-figures]')!.getBoundingClientRect().top + 40, behavior: 'instant' }) })
  expect(await top()).toBe(-40)
  down = false
  await page.keyboard.press('Enter')
  await ready(page)
  expect(await top()).toBe(-40)
  await expect(page.getByRole('heading', { name: 'Figures', exact: true })).toBeFocused()
})

test('figures that are not offered leave no hole', async ({ page }) => {
  for (const figures of [5, 6]) {
    await page.route('**/api/companies/figures', (route) => route.fulfill({ json: companyFiguresFixture({ figures }) }))
    await open(page, FULL.symbol)
    await ready(page, figures)
    await expect(block(page).getByRole('listitem')).toHaveCount(figures)
    await page.unroute('**/api/companies/figures')
  }
})

test('a fund has no figures and no score, and its chart takes the width', async ({ page }) => {
  const asked = reads(page)
  await open(page, 'QAFUND')
  await expect(chart(page).locator('svg')).toBeVisible()
  await expect(block(page)).toHaveCount(0)
  await expect(oldScore(page)).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/not scored/i)
  await expect(facts(page)).toContainText('Market cap')
  expect((await box(chart(page))).width).toBeGreaterThan(1200)
  expect(asked()).toBe(0)
})

for (const access of ['closed', 'unreadable'] as const) {
  test(`${access}, the Overview stays as it is: our score beside the chart, and nothing asked for the figures`, async ({ page, context, baseURL }) => {
    await answerWith(context, access, baseURL!)
    const asked = reads(page)
    await open(page, FULL.symbol)
    await expect(oldScore(page).filter({ visible: true })).toContainText('Research score')
    await expect(facts(page)).toHaveText(/^Market cap\$[\d.]+[TB]Next earnings/)
    await expect(page.locator('[data-listings-currency-dialog]').first()).toContainText('not a traded listing. Ratios and scores don’t change.')
    await expect(block(page)).toHaveCount(0)
    expect((await box(oldScore(page))).x).toBeGreaterThan((await box(chart(page))).x + 600)
    expect(asked()).toBe(0)
  })
}
