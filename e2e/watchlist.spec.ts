import { expect, test, type Page } from '@playwright/test'
import { writeFigure } from '../lib/companies/format'
import { ANSWER, PHONE, fromAnother, orderOf, sideways } from './fixtures/companies-page'
import { KEPT, NAMES, RANKING, SAVED, columns, companyOf, list, names, openWatchlist, order, row, show, valueOf } from './fixtures/watchlist-page'

/*
 * The watchlist among all the companies, over invented companies: at /qa/watchlist, because the
 * page itself needs a session. The page behind it is in personal-area.spec.ts and
 * tests/personal-routes.test.mjs.
 */

const button = (page: Page, name: string | RegExp) => page.locator('[data-watchlist-stage]').getByRole('button', { name, exact: typeof name === 'string' })
/** To another page of the site, as a link of it goes there. */
const goTo = (page: Page, path: string) => page.evaluate((to) => (window as unknown as { next: { router: { push(path: string): void } } }).next.router.push(to), path)
const keptTickers = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('vesconte:watchlist-work')!).list.tickers as string[])
/** The changes of the list wait, one after the other, until each is let go: made then, after every list here was read, or at the time given, or refused. */
async function holdChanges(page: Page) {
  const held: ((answer?: string) => void)[] = []
  const sent: string[] = []
  await page.route('**/api/watchlist', async (route) => {
    sent.push(`${route.request().method()} ${JSON.parse(route.request().postData()!).ticker}`)
    const madeAt = await new Promise<string | undefined>((resolve) => held.push(resolve))
    await route.fulfill(madeAt === 'refused' ? { status: 503, json: {} } : { json: { ok: true, madeAt } })
  })
  return { sent, end: (answer?: string) => held.shift()!(answer) }
}
const star = (page: Page, act: 'Add to' | 'Remove from') => page.locator('[data-ticker-chrome="ready"]').getByRole('button', { name: `${act} watchlist`, exact: true })
/** The star of a reader who has saved these: a session needs Clerk, so what the page says of the reader is changed on its way. */
async function withStar(page: Page, saved: Set<string>) {
  await page.route('**/api/watchlist', async (route) => {
    const { ticker } = route.request().postDataJSON() as { ticker: string }
    if (route.request().method() === 'POST') saved.add(ticker)
    else saved.delete(ticker)
    await route.fulfill({ json: { ok: true } })
  })
  await page.route(/\/stocks\/[^/?]+\?_rsc/, async (route) => {
    const response = await route.fetch()
    const isSaved = saved.has(new URL(route.request().url()).pathname.split('/')[2]!)
    const body = (await response.text()).replace('"signedIn":false,"initialInWatchlist":false', `"signedIn":true,"initialInWatchlist":${isSaved}`)
    await route.fulfill({ response, body })
  })
}
const said = (page: Page) => page.locator('[data-watchlist-stage] [aria-live="polite"]').first()
/** The order among all the companies, for those on the list. */
const inRanking = (picks: Parameters<typeof orderOf>[0]) => orderOf(picks).flatMap((symbol) => SAVED.find(({ ticker }) => ticker === symbol)?.name ?? [])

test('the first visit has the figures of the ranking this browser keeps, A to Z, and nothing chosen leaves it', async ({ page }) => {
  const asked: string[] = []
  const measured: string[] = []
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url())
    if (pathname === '/api/analytics/event') measured.push(request.postData() ?? '')
    else if (pathname.startsWith('/api/')) asked.push(`${request.method()} ${pathname}${search}`)
  })
  await openWatchlist(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeVisible()
  await expect(order(page, 'A to Z')).toBeChecked()
  expect(await names(page)).toEqual(NAMES)
  expect(await columns(page)).toEqual(RANKING.map(({ key }) => key))
  // A real table: every value of every company in its column, or why there is none.
  await expect(list(page).getByRole('columnheader')).toHaveText(['Company', 'Price · 1Y', 'Net margin', 'P/E', 'Revenue growth'])
  for (const { ticker } of SAVED) {
    const cells = row(page, ticker).getByRole('cell')
    await expect(cells).toHaveCount(4)
    for (const [index, { key }] of RANKING.entries()) {
      const value = valueOf(ticker, key)
      await expect(cells.nth(index + 1)).toHaveText(value === null ? /Loss/ : writeFigure(key, value))
    }
  }
  await expect(page.getByText('You chose the figures. We own shares in at least one company shown on this site.')).toBeVisible()
  // Nothing of the scores.
  await expect(page.locator('main')).not.toContainText(/score|grade|0–100|method/i)

  const stage = page.locator('[data-watchlist-stage]')
  await expect(stage).toHaveAttribute('data-analytics-ignore', '')
  await show(page, 'Market cap').click()
  await order(page, 'Your ranking').click()
  await button(page, 'Remove P/E').click()
  expect(new Set(asked.filter((request) => request.includes('/api/companies')))).toEqual(new Set(['GET /api/companies/figures']))
  expect(asked.filter((request) => /POST|DELETE|scorecard|netMargin|marketCap|weight/.test(request))).toEqual([])
  expect(new URL(page.url()).search).toBe('?list=many')
  // The ranking itself is as /companies left it.
  expect(await page.evaluate((key) => localStorage.getItem(key), KEPT)).toBe(JSON.stringify(RANKING))
  await page.locator('.site-header .site-nav__trigger').first().click()
  // The site measures no press. An event would be sent within 1.5 seconds.
  await page.waitForTimeout(2_000)
  expect(measured).toEqual([])
})

test('"Your ranking" is the order among all the companies; a figure alone and the day added order it too', async ({ page }) => {
  await openWatchlist(page)
  await order(page, 'Your ranking').click()
  const whole = inRanking([['netMargin', 1, 5], ['priceToEarnings', -1, 3], ['revenueGrowth', 1, 2]])
  const missing = NAMES.filter((name) => !whole.includes(name))
  expect(missing.length).toBeGreaterThan(0)
  expect(await names(page)).toEqual([...whole, ...missing])
  await expect(list(page).getByRole('heading', { name: 'Missing a figure' })).toBeVisible()
  await expect(said(page)).toHaveText('In the order of your ranking')
  await expect(page.locator('[data-column="netMargin"]')).toContainText(/Higher first\s*50%/)
  await expect(page.locator('[data-column="priceToEarnings"]')).toContainText(/Lower first\s*30%/)

  // A figure off the list still counts, and says so.
  await button(page, 'Remove P/E').click()
  expect(await names(page)).toEqual([...whole, ...missing])
  await expect(page.getByText('Also counts P/E 30%')).toBeVisible()
  await expect(row(page, 'QKRE')).toContainText('P/E: Loss')
  // One the ranking does not count says that.
  await show(page, 'Market cap').click()
  await expect(page.locator('[data-column="marketCap"]')).toContainText('Not counted')
  expect(await names(page)).toEqual([...whole, ...missing])

  // Its own order, behind its name while the ranking orders the list.
  await button(page, 'Order by Market cap').click()
  await page.getByRole('radiogroup', { name: 'Order by Market cap' }).getByRole('radio', { name: 'Lower' }).click()
  expect(await names(page)).toEqual([...SAVED].sort((a, b) => valueOf(a.ticker, 'marketCap')! - valueOf(b.ticker, 'marketCap')!).map(({ name }) => name))
  await expect(page.getByRole('radiogroup', { name: 'Order', exact: true }).getByRole('radio', { checked: true })).toHaveCount(0)
  await order(page, 'Last added').click()
  expect(await names(page)).toEqual(SAVED.map(({ name }) => name))
  await order(page, 'A to Z').click()
  expect(await names(page)).toEqual(NAMES)
})

test('without a ranking the reader chooses here, up to five, and Clear and Undo do what they say', async ({ page }) => {
  await openWatchlist(page, { ranking: null })
  await expect(list(page).getByRole('columnheader')).toHaveText(['Company', 'Price · 1Y', 'Sector', 'Listed in'])
  await expect(row(page, 'QBIR')).toContainText(companyOf('QBIR').name)
  await expect(order(page, 'Your ranking')).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Figures' }).getByRole('button', { name: /^Show / })).toHaveCount(8)

  for (const figure of ['Dividend yield', 'Earnings growth', 'Market cap', 'Net margin', 'P/E']) await show(page, figure).press('Enter')
  await expect(page.getByText('Five figures at most. Remove one to add another.').filter({ visible: true })).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Build your ranking' })).toHaveAttribute('href', '/companies')
  expect(await columns(page)).toHaveLength(5)
  await button(page, 'Remove Market cap').click()
  await expect(show(page, 'Market cap')).toBeFocused()
  expect(await columns(page)).toHaveLength(4)

  // A refresh finds the figures and their colours.
  const colours = () => page.locator('[data-column]').evaluateAll((all) => all.map((one) => one.getAttribute('style')))
  const before = await colours()
  await page.reload()
  await expect(page.locator('[data-column]')).toHaveCount(4)
  expect(await colours()).toEqual(before)

  await button(page, 'Clear').click()
  await expect(page.locator('[data-column]')).toHaveCount(0)
  await expect(button(page, 'Undo')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-column]')).toHaveCount(4)
  expect(await colours()).toEqual(before)
})

test('a company leaves the list once it has left the account, and Undo brings it back as the last added', async ({ page }) => {
  const sent: string[] = []
  let refuses = true
  await page.route('**/api/watchlist', async (route) => {
    sent.push(`${route.request().method()} ${route.request().postData()}`)
    await route.fulfill(refuses ? { status: 503, json: { error: 'unavailable' } } : { json: { ok: true } })
  })
  await openWatchlist(page)
  const taken = row(page, 'QBIR')
  await taken.getByRole('button').first().click()
  await taken.getByRole('button', { name: 'Remove from watchlist: Brindlow Rail' }).click()

  // Refused: it is still here, and the reader can try again.
  const failure = page.getByRole('dialog', { name: 'QBIR wasn’t removed' })
  await expect(failure).toContainText('Your watchlist didn’t change.')
  await expect(taken).toBeVisible()
  refuses = false
  await failure.getByRole('button', { name: 'Try again' }).click()
  await expect(taken).toHaveCount(0)
  await expect(list(page).getByText('Brindlow Rail removed')).toBeVisible()
  await expect(page.getByText('10 companies')).toBeVisible()
  await expect(button(page, 'Undo')).toBeFocused()

  // The way back can fail as well.
  refuses = true
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'QBIR wasn’t saved' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Undo')).toBeFocused()
  refuses = false
  await page.keyboard.press('Enter')
  await expect(taken.getByRole('button').first()).toBeFocused()
  expect(await names(page)).toEqual(NAMES)
  await order(page, 'Last added').click()
  expect((await names(page))[0]).toBe('Brindlow Rail')
  expect(sent).toEqual([...Array<string>(2).fill('DELETE {"ticker":"QBIR"}'), ...Array<string>(2).fill('POST {"ticker":"QBIR"}')])
})

test('a company removed after its page was left is gone when the reader comes back', async ({ page }) => {
  let answer = () => {}
  await page.route('**/api/watchlist', async (route) => {
    await new Promise<void>((resolve) => { answer = resolve })
    await route.fulfill({ json: { ok: true } })
  })
  await openWatchlist(page)
  await row(page, 'QBIR').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Brindlow Rail').click()
  await row(page, 'QBIR').getByRole('link', { name: 'Open company page' }).click()
  await expect(page).toHaveURL(/\/stocks\/QBIR$/)
  await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
  const changed = page.waitForResponse('**/api/watchlist')
  answer()
  await changed
  await page.goBack()
  await expect(row(page, 'QAAE')).toBeVisible()
  await expect(row(page, 'QBIR')).toHaveCount(0)
})

test('a change of the list that ends after the reader came back is made on the page that is there', async ({ page }) => {
  const { sent, end } = await holdChanges(page)
  await openWatchlist(page)
  const taken = row(page, 'QBIR')
  const takeOut = button(page, 'Remove from watchlist: Brindlow Rail')
  await taken.getByRole('button').first().click()
  await takeOut.click()
  await taken.getByRole('link', { name: 'Open company page' }).click()
  await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
  await page.goBack()
  await expect(takeOut).toHaveAttribute('aria-busy', 'true')
  end()
  await expect(taken).toHaveCount(0)
  await expect(page.getByText('10 companies')).toBeVisible()
  // What the page keeps at the next press is the list without it.
  await order(page, 'Last added').click()
  const others = SAVED.filter(({ ticker }) => ticker !== 'QBIR')
  expect(await names(page)).toEqual(others.map(({ name }) => name))
  expect(await keptTickers(page)).toEqual(others.map(({ ticker }) => ticker))

  // The way back, the same: once, as the last added.
  await row(page, 'QMIF').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Meridew Foods').click()
  end()
  await button(page, 'Undo').click()
  await goTo(page, '/faq')
  await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByText('9 companies')).toBeVisible()
  end()
  await expect(page.getByText('10 companies')).toBeVisible()
  const back = ['QMIF', ...others.map(({ ticker }) => ticker).filter((ticker) => ticker !== 'QMIF')]
  expect(await keptTickers(page)).toEqual(back)
  await expect(list(page).locator('[data-company]')).toHaveCount(10)
  expect(sent).toEqual(['DELETE QBIR', 'DELETE QMIF', 'POST QMIF'])
})

test('a list read again while a change of it is on its way ends with the change, whether or not it had it', async ({ page }) => {
  const { end } = await holdChanges(page)
  await openWatchlist(page)
  await row(page, 'QBIR').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Brindlow Rail').click()
  // Read before the change: the company is still on it.
  await goTo(page, '/qa/watchlist?list=one')
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
  await expect(button(page, 'Remove from watchlist: Brindlow Rail')).toHaveAttribute('aria-busy', 'true')
  end('2026-12-18T08:00:00.000Z')
  await expect(said(page)).toHaveText('Brindlow Rail removed')
  await expect(row(page, 'QBIR')).toHaveCount(0)
  expect(await keptTickers(page)).toEqual([])

  // Read after it: nothing more is to be done.
  await button(page, 'Undo').click()
  await goTo(page, '/qa/watchlist?list=many')
  await expect(page.getByText('11 companies')).toBeVisible()
  end('2026-12-18T08:00:00.000Z')
  await row(page, 'QMIF').getByRole('button').first().click()
  await expect(button(page, 'Remove from watchlist: Meridew Foods')).not.toHaveAttribute('aria-disabled')
  expect(await names(page)).toEqual(NAMES)

  // An empty one, read before the company came back.
  await button(page, 'Remove from watchlist: Meridew Foods').click()
  end()
  await button(page, 'Undo').click()
  await goTo(page, '/faq')
  await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
  await goTo(page, '/qa/watchlist?list=none')
  await expect(page.getByRole('heading', { name: 'No companies saved yet' })).toBeVisible()
  end()
  await expect(row(page, 'QMIF')).toBeVisible()
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()

  // Read before the company was even removed: it is off the list, and still on its way back.
  await goTo(page, '/qa/watchlist?list=many')
  await row(page, 'QBIR').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Brindlow Rail').click()
  end()
  await button(page, 'Undo').click()
  await goTo(page, '/qa/watchlist?list=one')
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
  await expect(button(page, 'Undo')).toHaveAttribute('aria-busy', 'true')
  end()
  await expect(page.getByText('2 companies', { exact: true })).toBeVisible()
})

test('a list that comes after a change was made has it, unless the server read it later than that', async ({ page }) => {
  let madeAt = '2026-12-18T10:00:00.000Z'
  await page.route('**/api/watchlist', (route) => route.fulfill({ json: { ok: true, madeAt } }))
  const remove = async () => {
    await openWatchlist(page)
    await row(page, 'QBIR').getByRole('button').first().click()
    await button(page, 'Remove from watchlist: Brindlow Rail').click()
    await expect(page.getByText('10 companies')).toBeVisible()
    await goTo(page, '/qa/watchlist?list=one')
  }
  await remove()
  await expect(page.getByRole('heading', { name: 'No companies saved yet' })).toBeVisible()
  await expect(said(page)).toHaveText('Brindlow Rail removed')
  await expect(row(page, 'QBIR')).toHaveCount(0)
  // Saved again on its own page since: it is on the list to stay.
  madeAt = '2026-12-18T08:00:00.000Z'
  await page.evaluate(() => sessionStorage.clear())
  await remove()
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
  await expect(row(page, 'QBIR').getByRole('link', { name: 'Open company page' })).toBeVisible()
  await expect(said(page)).toBeEmpty()
})

test('a list that comes after several changes has them all, also when the last one pressed was refused', async ({ page }) => {
  let refuses = false
  await page.route('**/api/watchlist', (route) => route.fulfill(refuses ? { status: 503, json: {} } : { json: { ok: true } }))
  await openWatchlist(page)
  const remove = async (ticker: string, name: string) => {
    await row(page, ticker).getByRole('button').first().click()
    await button(page, `Remove from watchlist: ${name}`).click()
  }
  await remove('QSLS', 'Silverbeck Shipping')
  await expect(page.getByText('10 companies', { exact: true })).toBeVisible()
  await remove('QHOH', 'Harrowdene Health')
  await expect(page.getByText('9 companies', { exact: true })).toBeVisible()
  refuses = true
  await remove('QKRE', 'Kestrelholm Energy')
  await expect(page.getByRole('dialog', { name: 'QKRE wasn’t removed' })).toBeVisible()
  await page.keyboard.press('Escape')
  // Another answer, read before all of them.
  await goTo(page, '/qa/watchlist?list=unusual')
  await expect(page.getByText('4 companies', { exact: true })).toBeVisible()
  // The way back is for the last one.
  await expect(said(page)).toHaveText('Harrowdene Health removed')
  await expect(list(page).getByText(/ removed$/)).toHaveText('Harrowdene Health removed')
  await order(page, 'Last added').click()
  expect(await names(page)).toEqual(['Abernale Insurance', 'Qa Broad Market Fund', 'Kestrelholm Energy', 'Inverlock Orchards'])
})

test('what the star of a company’s page changed is on the list the reader comes back to, and nothing is said of it', async ({ page }) => {
  await withStar(page, new Set(SAVED.map(({ ticker }) => ticker)))
  const pressAndComeBack = async (ticker: string, act: 'Add to' | 'Remove from', count: string) => {
    await goTo(page, `/stocks/${ticker}`)
    await star(page, act).click()
    await expect(star(page, act === 'Add to' ? 'Remove from' : 'Add to')).toBeEnabled()
    await page.goBack()
    await expect(page.getByText(count, { exact: true })).toBeVisible()
    await expect(said(page)).toBeEmpty()
    await expect(button(page, 'Undo')).toHaveCount(0)
  }
  await openWatchlist(page)
  await pressAndComeBack('QBIR', 'Remove from', '10 companies')
  await expect(row(page, 'QBIR')).toHaveCount(0)

  // Removed on the list, which this tab keeps from then on, and saved again on its own page: the last one added.
  await order(page, 'Last added').click()
  await row(page, 'QMIF').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Meridew Foods').click()
  await expect(page.getByText('9 companies')).toBeVisible()
  await pressAndComeBack('QMIF', 'Add to', '10 companies')
  const others = SAVED.filter(({ ticker }) => ticker !== 'QBIR' && ticker !== 'QMIF')
  expect(await names(page)).toEqual(['Meridew Foods', ...others.map(({ name }) => name)])
  await pressAndComeBack('QSLS', 'Remove from', '9 companies')
  // Another answer, read before all of them.
  await goTo(page, '/qa/watchlist?list=one')
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
  expect(await names(page)).toEqual(['Meridew Foods'])

  // The first company of an empty list is open, as one alone is.
  await openWatchlist(page, { sample: 'none' })
  await pressAndComeBack('QBIR', 'Add to', '1 company')
  await expect(row(page, 'QBIR').getByRole('link', { name: 'Open company page' })).toBeVisible()
})

test('a star pressed just before the reader came back changes the list once it is answered', async ({ page }) => {
  const saved = new Set(['QBIR'])
  await withStar(page, saved)
  const { sent, end } = await holdChanges(page)
  await openWatchlist(page)
  await goTo(page, '/stocks/QBIR')
  await star(page, 'Remove from').click()
  await page.goBack()
  await expect(page.getByText('11 companies')).toBeVisible()
  end()
  await expect(page.getByText('10 companies')).toBeVisible()
  await expect(said(page)).toHaveText('Brindlow Rail removed')

  saved.clear()
  await openWatchlist(page, { sample: 'none' })
  await goTo(page, '/stocks/QBIR')
  await star(page, 'Add to').click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'No companies saved yet' })).toBeVisible()
  end()
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
  // It was never on the list: it is not "back".
  await expect(said(page)).toHaveText(/ added$/)
  expect(sent).toEqual(['DELETE QBIR', 'POST QBIR'])

  // One the site has no figures for goes by the name the list has.
  saved.add('QAFND')
  await openWatchlist(page, { sample: 'unusual' })
  await goTo(page, '/stocks/QAFND')
  await star(page, 'Remove from').click()
  await page.goBack()
  await expect(row(page, 'QAFND')).toBeVisible()
  end()
  await expect(said(page)).toHaveText('Qa Broad Market Fund removed')
})

test('of two stars pressed before the reader came back, each ends by itself and a refusal stays until it is read', async ({ page }) => {
  await withStar(page, new Set(SAVED.map(({ ticker }) => ticker)))
  const { end } = await holdChanges(page)
  await openWatchlist(page)
  const pressBoth = async (tickers: readonly string[]) => {
    for (const ticker of tickers) {
      await goTo(page, `/stocks/${ticker}`)
      await expect(page.locator(`[data-ticker-chrome="ready"][aria-label="${ticker} research"]`)).toBeVisible()
      await star(page, 'Remove from').click()
    }
    await page.goBack()
    await expect(page.locator(`[data-ticker-chrome="ready"][aria-label="${tickers[0]} research"]`)).toBeVisible()
    await page.goBack()
  }
  await pressBoth(['QKRE', 'QBIR'])
  await expect(page.getByText('11 companies')).toBeVisible()
  await row(page, 'QBIR').getByRole('button').first().click()
  const second = button(page, 'Remove from watchlist: Brindlow Rail')
  await expect(second).toHaveAttribute('aria-busy', 'true')
  end()
  await expect(page.getByText('10 companies')).toBeVisible()
  await expect(second).toHaveAttribute('aria-busy', 'true')
  end()
  await expect(page.getByText('9 companies')).toBeVisible()

  await pressBoth(['QSLS', 'QHOH'])
  await expect(page.getByText('9 companies')).toBeVisible()
  end('refused')
  const refusal = page.getByRole('dialog', { name: 'QSLS wasn’t removed' })
  await expect(refusal).toBeVisible()
  end()
  await expect(said(page)).toHaveText('Harrowdene Health removed')
  await expect(page.getByText('8 companies')).toBeVisible()
  await expect(refusal).toBeVisible()
})

test('a company saved with the star goes by the name of its page where the list and the figures know none', async ({ page }) => {
  await withStar(page, new Set())
  await openWatchlist(page)
  await goTo(page, '/stocks/QAS')
  const name = (await page.locator('[data-ticker-name]').first().textContent())!
  expect(name).not.toBe('QAS')
  await star(page, 'Add to').click()
  await expect(star(page, 'Remove from')).toBeEnabled()
  await page.goBack()
  await expect(page.getByText('12 companies')).toBeVisible()
  expect(await names(page)).toEqual([...NAMES, name].sort((a, b) => a.localeCompare(b, 'en')))
})

test('an empty list ends when an answer of the same page has a company', async ({ page }) => {
  await openWatchlist(page, { sample: 'none' })
  await expect(page.getByRole('heading', { name: 'No companies saved yet' })).toBeVisible()
  await goTo(page, '/qa/watchlist?list=one')
  await expect(row(page, 'QBIR')).toBeVisible()
  await expect(page.getByText('1 company', { exact: true })).toBeVisible()
})

test('a change refused after the reader came back says so there, with the way to try again', async ({ page }) => {
  await withStar(page, new Set(['QBIR']))
  let answer = () => {}
  await page.route('**/api/watchlist', async (route) => {
    await new Promise<void>((resolve) => { answer = resolve })
    await route.fulfill({ status: 503, json: { error: 'unavailable' } })
  })
  await openWatchlist(page)
  await row(page, 'QBIR').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Brindlow Rail').click()
  await goTo(page, '/faq')
  await expect(page.locator('[data-watchlist-stage]')).toHaveCount(0)
  await page.goBack()
  await expect(button(page, 'Remove from watchlist: Brindlow Rail')).toHaveAttribute('aria-busy', 'true')
  answer()
  await expect(page.getByRole('dialog', { name: 'QBIR wasn’t removed' }).getByRole('button', { name: 'Try again' })).toBeFocused()
  await expect(page.getByText('11 companies')).toBeVisible()

  // Pressed on the star of the company's page.
  await page.keyboard.press('Escape')
  await goTo(page, '/stocks/QBIR')
  await star(page, 'Remove from').click()
  await page.goBack()
  await expect(button(page, 'Remove from watchlist: Brindlow Rail')).toHaveAttribute('aria-busy', 'true')
  answer()
  await expect(page.getByRole('dialog', { name: 'QBIR wasn’t removed' })).toBeVisible()
})

test('while a company is on its way off the list no other can be removed, and the one opened meanwhile stays open', async ({ page }) => {
  const { sent, end } = await holdChanges(page)
  await openWatchlist(page)
  await row(page, 'QBIR').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Brindlow Rail').click()
  const other = button(page, 'Remove from watchlist: Meridew Foods')
  await row(page, 'QMIF').getByRole('button').first().click()
  await expect(other).toHaveAttribute('aria-disabled', 'true')
  await expect(other).toHaveCSS('opacity', '0.5')
  await other.click({ force: true })
  expect(sent).toEqual(['DELETE QBIR'])
  const top = () => row(page, 'QMIF').evaluate((one) => Math.round(one.getBoundingClientRect().top))
  const place = await top()
  end()
  await expect(row(page, 'QBIR')).toHaveCount(0)
  expect(await top()).toBe(place)
  await expect(other).toBeFocused()
  await other.click()
  end()
  await expect(row(page, 'QMIF')).toHaveCount(0)
  await expect(page.getByText('9 companies')).toBeVisible()
  expect(sent).toEqual(['DELETE QBIR', 'DELETE QMIF'])
})

test('prices are asked for near the screen, a few at a time, and not while the answer is to wait', async ({ page }) => {
  await page.clock.install()
  const asked: string[] = []
  let [running, most, refuses] = [0, 0, true]
  await page.route('**/api/stocks/*/year', async (route) => {
    const ticker = new URL(route.request().url()).pathname.split('/')[3]!
    asked.push(ticker)
    most = Math.max(most, (running += 1))
    if (refuses && asked.length > 3) await route.fulfill({ status: 429, headers: { 'retry-after': '40' }, json: {} })
    else await route.continue()
    running -= 1
  })
  await openWatchlist(page, { viewport: { width: 1440, height: 420 } })
  await expect(list(page).getByText('Not loaded').first()).toBeVisible()
  await expect.poll(() => running).toBe(0)
  const before = asked.length
  expect(before, 'only the companies near the screen').toBeLessThan(SAVED.length)
  const last = SAVED.find(({ name }) => name === NAMES.at(-1))!
  await row(page, last.ticker).scrollIntoViewIfNeeded()
  await expect(row(page, last.ticker)).toContainText('Not loaded')
  expect(most).toBeLessThanOrEqual(3)
  expect(asked, 'nothing is asked for while the answer is to wait').toHaveLength(before)
  // The rest of the row is there.
  await expect(row(page, last.ticker)).toContainText(writeFigure('netMargin', valueOf(last.ticker, 'netMargin')!))

  refuses = false
  await page.clock.fastForward(41_000)
  await expect(row(page, last.ticker)).toContainText('$')
  await expect(list(page).getByText('Not loaded')).toHaveCount(0)
})

test('in an order that needs the figures no company stands in a place, and no price is asked for, before they come', async ({ page }) => {
  await openWatchlist(page, { viewport: { width: 1440, height: 420 } })
  await order(page, 'Your ranking').click()
  const ranked = await names(page)
  const height = () => list(page).locator('[data-row]').first().evaluate((one) => one.getBoundingClientRect().height)
  const [whole, asked] = [await height(), [] as string[]]
  let come = () => {}
  await page.route('**/api/companies/figures', async (route) => {
    await new Promise<void>((resolve) => { come = resolve })
    await route.fulfill({ json: ANSWER })
  })
  page.on('request', (request) => {
    const year = new URL(request.url()).pathname.match(/^\/api\/stocks\/([^/]+)\/year$/)
    if (year) asked.push(year[1]!)
  })
  await page.reload()
  await expect(order(page, 'Your ranking')).toBeChecked()
  await expect(list(page)).toHaveAttribute('aria-busy', 'true')
  await expect(list(page).locator('[data-company]')).toHaveCount(0)
  expect(await height(), 'its room is there').toBe(whole)
  expect(asked).toEqual([])
  // An order that needs no figures shows the companies at once.
  await order(page, 'A to Z').click()
  expect(await names(page)).toEqual(NAMES)
  await order(page, 'Your ranking').click()
  await expect(list(page).locator('[data-company]')).toHaveCount(0)
  await page.reload()
  await expect(list(page)).toHaveAttribute('aria-busy', 'true')
  asked.length = 0
  come()
  await expect(list(page).locator('[data-company]')).toHaveCount(SAVED.length)
  expect(await names(page)).toEqual(ranked)
  await expect(row(page, SAVED.find(({ name }) => name === ranked[0])!.ticker)).toContainText('$')
  expect(asked.length).toBeLessThan(SAVED.length)
  expect(asked.map((ticker) => SAVED.find((saved) => saved.ticker === ticker)!.name).toSorted()).toEqual(ranked.slice(0, asked.length).toSorted())
})

test('without the figures the list, its names and its prices stay, and Try again brings them', async ({ page }) => {
  let answer: 'down' | 'limit' | 'ready' = 'down'
  await page.route('**/api/companies/figures', (route) => (
    answer === 'ready' ? route.fulfill({ json: ANSWER })
      : answer === 'down' ? route.fulfill({ status: 503, json: {} })
        : route.fulfill({ status: 429, headers: { 'retry-after': '120' }, json: {} })
  ))
  await openWatchlist(page)
  const failed = page.locator('[data-figures-failed]')
  await expect(failed.getByRole('heading', { name: 'Figures didn’t load' })).toBeVisible()
  expect(await names(page)).toEqual(NAMES)
  await expect(row(page, 'QBIR')).toContainText('$')
  await expect(page.locator('[data-column]')).toHaveCount(0)
  await expect(order(page, 'A to Z')).toBeChecked()
  await expect(order(page, 'Your ranking')).toHaveCount(0)
  await order(page, 'Last added').click()
  expect(await names(page)).toEqual(SAVED.map(({ name }) => name))

  answer = 'limit'
  await failed.getByRole('button', { name: 'Try again' }).click()
  await expect(failed).toContainText('2 minutes')
  await expect(failed.getByRole('button', { name: 'Try again' })).toBeDisabled()
  answer = 'ready'
  await page.reload()
  await expect(page.locator('[data-column]')).toHaveCount(3)
  await expect(order(page, 'Last added'), 'the order the reader asked for is kept').toBeChecked()
})

test('a company the site has no figures for keeps its row and says so', async ({ page }) => {
  await openWatchlist(page, { sample: 'unusual' })
  const fund = row(page, 'QAFND')
  await expect(fund).toContainText('Qa Broad Market Fund')
  await expect(fund).toContainText('Figures not available')
  await order(page, 'Your ranking').click()
  await expect(fund).toContainText('Figures not available')
  expect((await names(page)).slice(-2)).toContain('Qa Broad Market Fund')
  await fund.getByRole('button').first().click()
  await expect(fund).toContainText('We have no figures for this company')
  await expect(fund.getByRole('link')).toHaveText(['Open company page'])
  // Saved by another of its listings: the figures are those of the company.
  await expect(row(page, 'QANI.CO')).toContainText('Abernale Insurance')
  await expect(row(page, 'QANI.CO')).toContainText(writeFigure('netMargin', valueOf('QANI', 'netMargin')!))
  // Removed, it has the name its row had.
  await page.route('**/api/watchlist', (route) => route.fulfill({ json: { ok: true } }))
  await row(page, 'QANI.CO').getByRole('button').first().click()
  await button(page, 'Remove from watchlist: Abernale Insurance').click()
  await expect(list(page).getByText('Abernale Insurance removed')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(said(page)).toHaveText('Abernale Insurance is back')
})

test('the whole page works from the keyboard', async ({ page }) => {
  await openWatchlist(page, { ranking: null })
  await show(page, 'Net margin').focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Remove Net margin')).toBeFocused()
  await expect(said(page)).toHaveText('Net margin shown for 11 companies')
  await order(page, 'A to Z').focus()
  await page.keyboard.press('ArrowRight')
  await expect(order(page, 'Last added')).toBeChecked()
  const company = row(page, 'QBIR').getByRole('button').first()
  await company.focus()
  await page.keyboard.press('Enter')
  await expect(company).toHaveAttribute('aria-expanded', 'true')
  await expect(row(page, 'QBIR').getByText(/^Higher than \d+ of \d+/)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(row(page, 'QBIR').getByRole('link', { name: 'Open company page' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(company).toBeFocused()
  await expect(company).toHaveAttribute('aria-expanded', 'false')
})

test('a list of one opens its company, and nothing saved asks for nothing', async ({ page }) => {
  await openWatchlist(page, { sample: 'one' })
  await expect(row(page, 'QBIR').getByRole('link', { name: 'Open company page' })).toHaveAttribute('href', '/stocks/QBIR')
  await expect(page.locator('main').getByRole('radiogroup')).toHaveCount(0)
  // Closed, it stays so on a refresh. What the tab kept of a longer list does not close it.
  await row(page, 'QBIR').getByRole('button').first().click()
  await page.reload()
  await expect(row(page, 'QBIR').getByRole('button').first()).toHaveAttribute('aria-expanded', 'false')
  await page.evaluate(() => sessionStorage.setItem('vesconte:watchlist-work', JSON.stringify({ figures: null, order: { by: 'name' }, open: null, list: { readAt: 'before', tickers: ['QMIF', 'QBIR'] } })))
  await page.reload()
  await expect(row(page, 'QBIR').getByRole('button').first()).toHaveAttribute('aria-expanded', 'true')
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await openWatchlist(page, { sample: 'none' })
  await expect(page.getByRole('heading', { name: 'No companies saved yet' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Find a company' })).toBeVisible()
  expect(asked.filter((path) => path.startsWith('/api/companies') || path.startsWith('/api/stocks'))).toEqual([])
})

test('nothing the reader can press moves when the figures come', async ({ page }) => {
  await openWatchlist(page)
  await row(page, 'QMIF').getByRole('button').first().click()
  let come = () => {}
  await page.route('**/api/companies/figures', async (route) => {
    await new Promise<void>((resolve) => { come = resolve })
    await route.fulfill({ json: ANSWER })
  })
  // The prices come on their own.
  await page.route('**/api/stocks/*/year', () => {})
  const stage = page.locator('[data-watchlist-stage]')
  for (const many of [3, 0]) {
    for (const viewport of [PHONE, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport)
      await page.reload()
      await expect(stage.locator('[data-figures="loading"]')).toBeVisible()
      await expect(row(page, 'QMIF').getByRole('link', { name: 'Open company page' })).toBeVisible()
      const placed = await stage.evaluateHandle((all) => [...all.querySelectorAll('button, a, [role="radio"]')].flatMap((one) => {
        const { left, top, width } = one.getBoundingClientRect()
        return width > 0 ? [{ one, left, top: top + window.scrollY }] : []
      }))
      come()
      await expect(stage.locator('[data-figures="ready"]')).toBeVisible()
      const [stayed, moved] = await placed.evaluate((all) => {
        const here = all.filter(({ one }) => one.isConnected)
        return [here.length, here.flatMap(({ one, left, top }) => {
          const now = one.getBoundingClientRect()
          const by = [now.left - left, now.top + window.scrollY - top].map(Math.round)
          return by.some(Boolean) ? [`${one.getAttribute('aria-label') ?? one.textContent} by ${by}`] : []
        })] as const
      })
      expect(moved, `${many} figures at ${viewport.width}px`).toEqual([])
      expect(stayed).toBeGreaterThan(SAVED.length)
    }
    // At its widest the page has Clear at hand.
    if (many > 0) await button(page, 'Clear').click()
  }
})

test('with movement, everything ends in its place', async ({ page }) => {
  await openWatchlist(page, { still: false })
  await order(page, 'Your ranking').click()
  await show(page, 'Market cap').click()
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && (one.effect as KeyframeEffect).target?.closest('[data-list]')).length)).toBe(0)
  const settled = () => list(page).locator('[data-company]').evaluateAll((rows) => rows.map((one) => {
    const { top, left } = one.getBoundingClientRect()
    return [Math.round(top + window.scrollY), Math.round(left)]
  }))
  const places = await settled()
  expect(places.every(([top], index) => index === 0 || top! > places[index - 1]![0]!), 'the rows follow each other').toBe(true)
  expect(new Set(places.map(([, left]) => left)).size).toBe(1)
})

test('a paused company and one no longer tracked say so in the place of their price, with no year', async ({ page }) => {
  // The site's own answer for a listing of each kind; the backend still has a last price for both.
  for (const [ticker, listing] of [['QBIR', 'QASUSP'], ['QMIF', 'QAENDED']] as const) {
    await page.route(`**/api/stocks/${ticker}/year`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(ticker, listing) }) }))
  }
  for (const viewport of [{ width: 1440, height: 900 }, { width: 820, height: 1180 }, PHONE]) {
    await openWatchlist(page, { viewport })
    const price = (ticker: string) => row(page, ticker).getByRole('cell').first()
    // The year is said once it is not the current one (`formatDay`). `\s`: most of the spaces are hard ones.
    await expect(price('QBIR')).toHaveText(/^Price: Paused\ssince\sSep\s23(,\s2026)?$/)
    await expect(price('QMIF')).toHaveText(/^Price: Not\strackedLast\ssession\sJul\s31(,\s2026)?$/)
    for (const ticker of ['QBIR', 'QMIF']) {
      await expect(price(ticker)).not.toContainText(/[$%]/)
      // Opened, its year is not drawn either.
      await row(page, ticker).getByRole('button').first().click()
      await expect(row(page, ticker).getByRole('link', { name: 'Open company page' })).toBeVisible()
      await expect(row(page, ticker).getByRole('img', { name: /price/i })).toHaveCount(0)
      await expect(price(ticker).locator('svg')).toHaveCount(0)
    }
  }
})

/** Prices with five digits and more, companies on the market for less than a year, and listings with no current price. */
const LONG_YEARS: Record<string, object> = {
  QBIR: { price: '$18.40', change: { percent: 24, span: 'since Sep 2026' } },
  QAAE: { price: '$5123.45', change: { percent: 12, span: '1Y' } },
  QCAG: { price: '10250.00 IDR', change: { percent: -4, span: 'since Mar 2026' } },
  QESS: { price: '$712345.00', change: { percent: 1148, span: 'since May 2026' } },
  QMIF: { price: null, change: null, line: [], listingMark: { kind: 'ended', lastSession: '2026-07-30' } },
  QSLS: { price: null, change: null, line: [], listingMark: { kind: 'paused', since: '2026-09-23' } },
}

/** What is cut or runs into the next column: every word and number of a row, the names of the columns and the crowds. */
const cut = (page: Page) => page.evaluate(() => {
  const right = document.documentElement.clientWidth
  const faults: string[] = []
  const check = (parts: Iterable<Element>, what: string) => {
    for (const part of parts) {
      const box = part.getBoundingClientRect()
      if (box.width > 0 && (box.right > right + 0.5 || box.left < -0.5)) faults.push(`${what} ${part.textContent} at ${Math.round(box.left)}–${Math.round(box.right)}`)
    }
  }
  const stage = document.querySelector('[data-watchlist-stage]')!
  check(stage.querySelectorAll('[data-column], [data-crowd], [data-column] button'), 'column')
  for (const row of stage.querySelectorAll('[data-row]')) {
    const parts = [...row.querySelectorAll('[role="rowheader"] button span span, [role="cell"] > span > svg')]
      .map((part) => ({ text: part.textContent || 'the line', box: part.getBoundingClientRect() }))
    const words = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
    for (let word = words.nextNode(); word; word = words.nextNode()) {
      if (!word.parentElement!.closest('[role="cell"]') || word.parentElement!.closest('.sr-only')) continue
      const range = document.createRange()
      range.selectNodeContents(word)
      for (const box of range.getClientRects()) parts.push({ text: word.textContent!, box })
    }
    const shown = parts.filter(({ box }) => box.width > 0 && box.height > 0)
    shown.forEach(({ text, box }, index) => {
      if (box.right > right + 0.5 || box.left < -0.5) faults.push(`${text} at ${Math.round(box.left)}–${Math.round(box.right)}`)
      for (const other of shown.slice(index + 1)) {
        const [across, down] = [Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left), Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top)]
        if (across > 0.5 && down > 3) faults.push(`${text} over ${other.text}`)
      }
    })
  }
  return faults
})

test('a dividend of zero is said in words, and they stand over nothing at any width', async ({ page }) => {
  test.slow()
  const FIGURES = ['dividendYield', 'priceToEarnings', 'netMargin', 'payoutRatio', 'marketCap'] as const
  const paidNothing = SAVED.filter(({ ticker }) => valueOf(ticker, 'dividendYield') === 0).map(({ ticker }) => ticker)
  expect(paidNothing.length).toBeGreaterThan(0)
  for (const many of [1, 3, 5]) {
    await page.goto('about:blank')
    await page.addInitScript(() => { window.localStorage.clear(); window.sessionStorage.clear() })
    await openWatchlist(page, { ranking: FIGURES.slice(0, many).map((key, index) => ({ key, slot: index + 1, direction: 'low', typed: '1' })) })
    expect((await columns(page)).length).toBe(many)
    for (const ticker of paidNothing) await expect(row(page, ticker)).toContainText('No dividend in the last year')
    for (const width of [320, 390, 540, 700, 768, 900, 1200, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(async () => [Math.max(0, await sideways(page)), ...await cut(page)], `${many} figures at ${width}px`).toEqual([0])
    }
  }
  // Open, with every figure it has: between the name of the figure and its date.
  await page.addInitScript(() => { window.localStorage.clear(); window.sessionStorage.clear() })
  await openWatchlist(page, { ranking: null })
  await row(page, paidNothing[0]!).getByRole('button').first().click()
  const words = row(page, paidNothing[0]!).locator('dd').filter({ hasText: 'No dividend in the last year' })
  for (const width of [320, 390, 700, 768, 820, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => words.evaluate((fact) => {
      const said = document.createRange()
      said.selectNodeContents(fact.firstElementChild!)
      const { top, bottom, right } = said.getBoundingClientRect()
      const [name, date] = [fact.previousElementSibling!, fact.querySelector('small')!].map((part) => part.getBoundingClientRect())
      // Never higher than a number (24 px), or what stands under the figures would move when they come.
      return [name!.bottom - top, bottom - date!.top, right - fact.getBoundingClientRect().right, date!.top - fact.getBoundingClientRect().top - 24].filter((over) => over > 3)
    }), `open at ${width}px`).toEqual([])
  }
})

test('of a company alone on the list, a dividend of zero is words under its cloud, at its dot and in the heading of its figure', async ({ page }) => {
  const companies = ANSWER.companies.map((company) => (company.symbol === 'QBIR' ? { ...company, values: { ...company.values, dividendYield: { ...company.values.dividendYield!, value: 0 } } } : company))
  await page.route('**/api/companies/figures', (route) => route.fulfill({ json: { ...ANSWER, companies } }))
  await openWatchlist(page, { sample: 'one', ranking: null })
  const tile = page.locator('[data-place="rail"][data-figure="dividendYield"]')
  const words = tile.getByText('No dividend in the last year', { exact: true })
  await expect(words).toHaveCount(1)
  // Its dot stands on the middle line, among those of the other companies that paid nothing.
  const { x, y, width, height } = (await tile.locator('canvas').first().boundingBox())!
  await expect(async () => {
    for (let along = 4; along < width / 3 && await words.count() < 2; along += 6) await page.mouse.move(x + along, y + height / 2)
    await expect(words).toHaveCount(2, { timeout: 500 })
  }).toPass()
  await show(page, 'Dividend yield').click()
  // On a phone each figure of an open company has its name and its value as a heading.
  for (const width of [320, PHONE.width]) {
    await page.setViewportSize({ width, height: PHONE.height })
    await expect(row(page, 'QBIR').locator('p').filter({ hasText: /^Dividend yieldNo dividend in the last year$/ })).toBeVisible()
    expect(await sideways(page), `at ${width}px`).toBe(0)
  }
})

test('no width from 320 to 1920 cuts a column or scrolls sideways, with none to five figures and the longest prices', async ({ page }) => {
  test.slow()
  let answers = false
  await page.route('**/api/companies/figures', (route) => (answers ? route.continue() : route.fulfill({ status: 503, json: {} })))
  await page.route('**/api/stocks/*/year', (route) => {
    const year = LONG_YEARS[new URL(route.request().url()).pathname.split('/')[3]!]
    return year ? route.fulfill({ json: { line: [10, 11, 12, 11, 13], ...year } }) : route.continue()
  })
  const everyWidth = async (what: string) => {
    for (const width of [320, 360, 390, 430, 540, 640, 699, 700, 720, 768, 820, 900, 1024, 1199, 1200, 1280, 1366, 1440, 1680, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      // The columns are measured once the page has its new width.
      await expect.poll(async () => [Math.max(0, await sideways(page)), ...await cut(page)], `${what} at ${width}px`).toEqual([0])
    }
    await page.setViewportSize({ width: 1280, height: 900 })
  }
  const wide = { ranking: null, viewport: { width: 1280, height: 900 } }
  await openWatchlist(page, wide)
  await expect(row(page, 'QESS')).toContainText('$712345.00')
  await everyWidth('without the figures')
  answers = true
  await openWatchlist(page, wide)
  await row(page, 'QCAG').getByRole('button').first().click()
  await everyWidth('no figure')
  for (const [index, figure] of ['Market cap', 'Net margin', 'Revenue growth', 'P/E', 'Earnings growth'].entries()) {
    await show(page, figure).click()
    await expect(page.locator('[data-crowd] canvas')).toHaveCount(index + 1)
    await everyWidth(`${index + 1} figures`)
  }
})

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

  test('the figures fold behind one line, every control answers to 44 px, and the names stay on screen', async ({ page }) => {
    await openWatchlist(page, { viewport: PHONE, ranking: null })
    await button(page, /^Choose figures/).tap()
    await show(page, 'Net margin').tap()
    await show(page, 'P/E').tap()
    await expect(button(page, /^Choose figures/)).toContainText('2 of 5')
    await button(page, 'Show 11 companies').tap()
    await expect(page.locator('[data-column]')).toHaveCount(2)
    await button(page, 'Order by P/E').tap()
    await page.getByRole('radiogroup', { name: 'Order by P/E' }).getByRole('radio', { name: 'Lower first' }).tap()
    expect((await names(page)).at(-1)).toBe('Kestrelholm Energy')
    await row(page, 'QBIR').getByRole('button').first().tap()

    // Pressed a little outside its words, each control still answers.
    const short = await page.locator('[data-watchlist-stage]').evaluate((stage) => [...stage.querySelectorAll<HTMLElement>('button, a, [role="radio"]')].flatMap((control) => {
      control.scrollIntoView({ block: 'center' })
      const { left, right, top, bottom, width } = control.getBoundingClientRect()
      if (width === 0) return []
      const [x, middle] = [(left + right) / 2, (top + bottom) / 2]
      const answers = [-21.5, 21.5].every((down) => {
        const hit = document.elementFromPoint(x, middle + down)
        return hit && (control.contains(hit) || hit.contains(control) && hit.closest('button, a, label') !== null)
      })
      return answers ? [] : [`${control.textContent} ${Math.round(bottom - top)}`]
    }))
    expect(short).toEqual([])

    await row(page, 'QSLS').scrollIntoViewIfNeeded()
    await expect(page.locator('[data-column="priceToEarnings"]')).toBeInViewport()
  })

  for (const still of [false, true]) test(`the names of the columns are drawn as fixed at the top as soon as they are, without another scroll${still ? ', with reduced motion' : ''}`, async ({ page }) => {
    await page.route('**/api/watchlist', (route) => route.fulfill({ json: { ok: true } }))
    await openWatchlist(page, { viewport: PHONE, still })
    await order(page, 'Your ranking').tap()
    await row(page, 'QNTH').getByRole('button').first().tap()
    await button(page, 'Remove from watchlist: Netherquay Homes').tap()
    await button(page, 'Undo').tap()
    await expect(row(page, 'QNTH')).toBeVisible()
    const heading = page.locator('[data-list-heading]')
    await expect.poll(() => heading.evaluate((one) => one.getBoundingClientRect().top)).toBe(0)
    await expect(page.locator('[data-watchlist-stage] [data-stuck]')).toHaveCount(1)
    await expect(heading).not.toHaveCSS('box-shadow', 'none')
  })
})

for (const width of [1440, 768, 390, 320]) {
  test(`at ${width} wide, the note under the list keeps its height when the figures come`, async ({ page }) => {
    const figures = Promise.withResolvers<void>()
    await page.route('**/api/companies/figures', async (route) => {
      await figures.promise
      await route.fulfill({ json: ANSWER })
    })
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/qa/watchlist?list=many')
    const note = page.locator('[data-watchlist-stage] p').filter({ hasText: 'We own shares in at least one company shown on this site.' })
    const height = () => note.evaluate((element) => element.getBoundingClientRect().height)
    await expect(page.locator('[data-watchlist-stage] [data-figures="loading"]')).toBeVisible()
    await expect(note, 'only room, no words').not.toContainText('Figures from')
    const before = await height()
    figures.resolve()
    await expect(note).toContainText('Figures from company filings and Yahoo Finance.')
    expect(await height()).toBe(before)
  })
}

for (const viewport of [{ width: 1440, height: 900 }, PHONE]) {
  test(`at ${viewport.width} wide, the note under the list names the sources of the answer, once it is here`, async ({ page }) => {
    const note = page.locator('[data-watchlist-stage] p').filter({ hasText: 'We own shares in at least one company shown on this site.' })
    await page.setViewportSize(viewport)
    await openWatchlist(page)
    await expect(note).toHaveText(/We own shares in at least one company shown on this site\. Figures from company filings and Yahoo Finance\.$/)

    await page.route('**/api/companies/figures', (route) => route.fulfill({ json: fromAnother(ANSWER) }))
    await page.reload()
    await expect(note).toHaveText(/ Figures from Another source and company filings\.$/)
    expect(await sideways(page)).toBe(0)

    await page.route('**/api/companies/figures', (route) => route.fulfill({ status: 503, json: { error: 'backend_unavailable' } }))
    await page.reload()
    await expect(page.locator('[data-figures-failed]')).toBeVisible()
    await expect(note, 'no figure is here to have a source').not.toContainText('Figures from')
  })
}
