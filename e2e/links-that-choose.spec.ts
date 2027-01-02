import { expect, test, type Page } from './fixtures/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { hydrated } from './fixtures/hydrated'

/** A link or button whose address was made with the page, pressed while another choice is on its way: both choices are kept. */

const param = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)
const lab = (page: Page, baseURL: string, state: string) => page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: new URL(baseURL).origin }])
/** Makes the first choice, and holds the page it asks for until the second is made. */
async function meanwhile(page: Page, asks: (url: URL) => boolean, first: () => Promise<unknown>, second: () => Promise<unknown>) {
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve })
  await page.route(asks, async (route) => { await held; await route.continue().catch(() => undefined) })
  const asked = page.waitForRequest((request) => asks(new URL(request.url())))
  await first()
  await asked
  await second()
  send()
}
const of = (name: string, value: string | null) => (url: URL) => url.searchParams.get(name) === value && url.searchParams.has('_rsc')
const choice = (page: Page, group: string, name: string) => page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true })

test.describe('the Runs page', () => {
  test.beforeEach(({ page, baseURL }) => lab(page, baseURL!, 'world=runs;scale=heavy'))
  const kept = (page: Page) => () => choice(page, 'Kept', 'Kept').click()
  const one = (page: Page) => async () => {
    await page.locator('[data-stocks-menu] summary').click()
    await page.locator('[data-stocks-menu]').getByRole('link', { name: 'One stock' }).click()
  }

  test('Kept and one stock, in both orders, and Back goes to the first alone', async ({ page }) => {
    await page.goto('/lab/runs?kind=money')
    await hydrated(page)
    await meanwhile(page, of('kept', 'true'), kept(page), one(page))
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', kept: 'true', universe_kind: 'one' })
    await page.goBack()
    await expect.poll(() => param(page)).toEqual({ job: 'beat', kept: 'true' })
    await page.goto('/lab/runs?kind=money')
    await hydrated(page)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await meanwhile(page, of('universe_kind', 'one'), one(page), kept(page))
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', kept: 'true', universe_kind: 'one' })
  })

  test('a search that is cleared stays cleared, before Kept and after it', async ({ page }) => {
    const clear = () => page.getByRole('link', { name: /Apple/ }).filter({ visible: true }).and(page.locator('[data-analytics-id="model_lab_runs_search"]')).click()
    await page.goto('/lab/runs?job=beat&q=Apple')
    await hydrated(page)
    await meanwhile(page, of('q', null), clear, kept(page))
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', kept: 'true' })
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.goto('/lab/runs?job=beat&q=Apple')
    await hydrated(page)
    await meanwhile(page, of('kept', 'true'), kept(page), clear)
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', kept: 'true' })
  })

  test('a search sent while Kept is on its way takes it along', async ({ page }) => {
    await page.goto('/lab/runs?job=beat')
    await hydrated(page)
    await page.getByLabel('Search runs').fill('Apple')
    await meanwhile(page, of('kept', 'true'), kept(page), () => page.getByLabel('Search runs').press('Enter', { noWaitAfter: true }))
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', kept: 'true', q: 'Apple' })
  })

  test('a first answer that fails leaves a step for it all the same', async ({ page }) => {
    await page.goto('/lab/runs?job=beat')
    await hydrated(page)
    // The page's own `fetch` answers, and no route: the browser then opens the address whole, and that request was once never sent in CI, as happens now and then while Playwright intercepts.
    await page.evaluate(() => {
      const own = window.fetch
      window.fetch = (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input, window.location.href)
        if (url.searchParams.get('job') !== 'rise' || !url.searchParams.has('_rsc')) return own(input, init)
        window.fetch = own
        return new Promise((resolve) => { Object.assign(window, { fail: () => resolve(Object.defineProperty(new Response(null, { status: 500 }), 'url', { value: url.href })) }) })
      }
    })
    await page.getByRole('radiogroup', { name: 'Job' }).getByRole('radio', { name: /^Go up/ }).click()
    await page.waitForFunction(() => 'fail' in window)
    await kept(page)()
    await page.evaluate(() => { setTimeout((window as unknown as { fail: () => void }).fail) })
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'rise', kept: 'true' })
    await hydrated(page)
    await page.goBack()
    await expect.poll(() => param(page)).toEqual({ job: 'rise' })
    await expect(page.locator('[data-runs-job]')).toHaveAttribute('data-runs-job', 'rise')
    await expect(choice(page, 'Kept', 'All')).toBeChecked()
    await page.goBack()
    await expect.poll(() => param(page)).toEqual({ job: 'beat' })
    await expect(page.locator('[data-runs-job]')).toHaveAttribute('data-runs-job', 'beat')
  })
})

const money = async (page: Page, button: RegExp, code = 'EUR') => {
  await page.getByRole('button', { name: button }).filter({ visible: true }).click()
  await page.getByRole('dialog').locator(`[data-currency-option="${code}"]`).click()
}

test('a figure of a country and its currency', async ({ page }) => {
  const figure = () => page.getByRole('list', { name: 'Latest figures' }).getByRole('link', { name: /^Inflation/ }).click()
  await page.goto('/countries/qa-north')
  await hydrated(page)
  await meanwhile(page, of('currency', 'USD'), () => money(page, /^Currency: /, 'USD'), figure)
  await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ currency: 'USD', figure: 'inflation' })
})

test('another page of a company, opened while a currency is on its way, is in that currency', async ({ page }) => {
  await page.goto('/stocks/QAQ')
  await hydrated(page)
  await meanwhile(page, of('currency', 'EUR'), () => money(page, /^Listings and currency/), () => page.locator('a[href^="/stocks/QAQ/fundamentals"]').filter({ visible: true }).first().click())
  await expect(page).toHaveURL(/\/stocks\/QAQ\/fundamentals\?currency=EUR$/, { timeout: 15_000 })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  /** The currency stands in the menu there, and goes with it while it is on its way. */
  const fromMenu = async (page: Page) => {
    await page.getByRole('button', { name: 'Menu', exact: true }).filter({ visible: true }).tap()
    await page.getByRole('button', { name: /^Listings and currency/ }).filter({ visible: true }).tap()
    await page.getByRole('dialog').locator('[data-currency-option="EUR"]').tap()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog').filter({ visible: true })).toHaveCount(0)
  }
  test('another page of a company, and its quarters, with a currency chosen in the menu', async ({ page }) => {
    await page.goto('/stocks/QAQ')
    await hydrated(page)
    await meanwhile(page, of('currency', 'EUR'), () => fromMenu(page), () => page.locator('a[href^="/stocks/QAQ/fundamentals"]').filter({ visible: true }).first().tap())
    await expect(page).toHaveURL(/\/stocks\/QAQ\/fundamentals\?currency=EUR$/, { timeout: 15_000 })
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.goto('/stocks/QAQ/fundamentals')
    await hydrated(page)
    await meanwhile(page, of('currency', 'EUR'), () => fromMenu(page), () => page.getByRole('radio', { name: 'Quarters', exact: true }).tap())
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ currency: 'EUR', period: 'quarters' })
  })
})

test('the currency and the idle money of a run, and its tab', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'role=investor;detail=v2;')
  await page.goto(`/lab/runs/${fixtureId('test:one-3')}`)
  await hydrated(page)
  await meanwhile(page, of('currency', 'EUR'), () => money(page, /^Currency: /), async () => {
    await page.locator('[data-idle-money]').click()
    await page.getByRole('dialog').locator('[data-view-choice="central_bank"]').click()
    await page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name: 'Costs' }).click()
  })
  await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ currency: 'EUR', idle: 'central_bank', tab: 'costs' })
})

test('a job of the models and all of its rows', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'lineup=many;plan=internal')
  await page.goto('/lab/models')
  await hydrated(page)
  await meanwhile(page, of('job', 'beat'), () => choice(page, 'Job', 'Beat a benchmark').filter({ visible: true }).click(), () => page.locator('[data-show-all="beat"]').click())
  await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ job: 'beat', all: 'beat' })
})

test('two weeks on in the calendar, with a type of its events chosen between them', async ({ page }) => {
  await page.goto('/calendar')
  await hydrated(page)
  const next = () => page.getByRole('link', { name: 'Next week' }).filter({ visible: true }), type = () => page.getByRole('button', { name: /^Dividends/ }).click()
  const week = (address: string) => Date.parse(new URL(address, page.url()).searchParams.get('week')!), first = week((await next().getAttribute('href'))!)
  await meanwhile(page, (url) => url.searchParams.has('week') && url.searchParams.has('_rsc'), () => next().click(), async () => { await type(); await next().click() })
  await expect(page).toHaveURL(/\/calendar\/dividends\?week=/, { timeout: 15_000 })
  expect(week(page.url()) - first, 'seven days after the next week').toBe(7 * 864e5)
  await expect(page.getByRole('button', { name: /^Dividends/ })).toHaveAttribute('aria-pressed', 'true')
})

test('the sides of a compare, swapped, and its tab', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'role=investor;detail=v2')
  const [a, b] = [fixtureId('test:one-1'), fixtureId('test:one-2')]
  await page.goto(`/lab/compare?runs=${a},${b}`)
  await hydrated(page)
  await meanwhile(page, of('runs', `${b},${a}`), () => page.getByRole('link', { name: 'Swap A and B' }).click(), () => page.getByRole('navigation', { name: 'Compare' }).getByRole('link', { name: 'Checks' }).click())
  await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ runs: `${b},${a}`, tab: 'checks' })
})

test('the return window of an input and a section of its signal', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;catalogue=on')
  await page.goto('/lab/features/ret_20d')
  await hydrated(page)
  const month = page.getByRole('radio', { name: '1 month', exact: true }), over = (url: URL) => url.searchParams.has('over') && url.searchParams.has('_rsc')
  await meanwhile(page, over, () => month.click(), () => page.getByRole('navigation', { name: 'Signal sections' }).getByRole('link', { name: 'Decay' }).click())
  await expect.poll(() => Object.keys(param(page)).sort(), { timeout: 15_000 }).toEqual(['over', 'tab'])
  await expect(month).toBeChecked()
  await expect(page.getByRole('link', { name: 'Decay', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('a price of a commodity and the way back to dollars from a currency without a rate', async ({ page }) => {
  await page.goto('/commodities/qa-oil?currency=KRW')
  await hydrated(page)
  await meanwhile(page, of('grade', 'front_brent'), async () => {
    await page.getByRole('button', { name: /^Price: / }).filter({ visible: true }).click()
    await page.getByRole('dialog', { name: 'Price' }).getByRole('link', { name: 'Qa sea oil', exact: true }).click()
  }, () => page.getByRole('link', { name: 'See in dollars' }).filter({ visible: true }).first().click())
  await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ grade: 'front_brent' })
})

/** Chosen and then put back to what the page was drawn with, before the answer comes: it is as if it was never chosen. */
test.describe('a choice that is taken back while it is on its way', () => {
  test('Kept, the stocks and the job of the Runs page', async ({ page, baseURL }) => {
    await lab(page, baseURL!, 'world=runs;scale=heavy')
    const stocks = async (name: string) => {
      const menu = page.locator('[data-stocks-menu]')
      if (await menu.getAttribute('open') === null) await menu.locator('summary').click()
      await menu.getByRole('link', { name, exact: true }).click()
    }
    const job = (name: RegExp) => page.getByRole('radiogroup', { name: 'Job' }).getByRole('radio', { name }).click()
    for (const [name, value, first, second] of [
      ['kept', 'true', () => choice(page, 'Kept', 'Kept').click(), () => choice(page, 'Kept', 'All').click()],
      ['universe_kind', 'one', () => stocks('One stock'), () => stocks('Any')],
      ['job', 'rise', () => job(/^Go up/), () => job(/^Beat a benchmark/)],
    ] as const) {
      await page.goto('/lab/runs?job=beat')
      await hydrated(page)
      await meanwhile(page, of(name, value), first, async () => { await second(); await choice(page, 'Group by', 'None').click() })
      await expect.poll(() => param(page), { message: name, timeout: 15_000 }).toEqual({ job: 'beat', group: 'none' })
      await page.unrouteAll({ behavior: 'ignoreErrors' })
    }
  })

  test('the tab and the idle money of a run', async ({ page, baseURL }) => {
    await lab(page, baseURL!, 'role=investor;detail=v2;')
    await page.goto(`/lab/runs/${fixtureId('test:one-3')}`)
    await hydrated(page)
    const idle = async (key: string) => { await page.locator('[data-idle-money]').click(); await page.getByRole('dialog').locator(`[data-view-choice="${key}"]`).click() }
    const tab = (name: string) => page.getByRole('navigation', { name: 'Run report' }).getByRole('link', { name }).click()
    await meanwhile(page, of('idle', 'central_bank'), () => idle('central_bank'), async () => { await idle('none'); await tab('Costs'); await tab('Overview'); await money(page, /^Currency: /) })
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ currency: 'EUR' })
    await expect(page.locator('[data-run-view-region]')).toHaveAttribute('data-run-view-region', 'ready')
  })

  test('the rate that the reader typed', async ({ page, baseURL }) => {
    await lab(page, baseURL!, 'role=investor;detail=v2;')
    await page.goto(`/lab/runs/${fixtureId('test:one-3')}?idle=1.5`)
    await hydrated(page)
    const open = () => page.locator('[data-idle-money]').click()
    await meanwhile(page, of('idle', 'central_bank'), async () => { await open(); await page.getByRole('dialog').locator('[data-view-choice="central_bank"]').click() }, async () => {
      await open()
      await page.getByLabel('The rate of my bank, in percent a year').fill('1.5')
      await page.getByLabel('The rate of my bank, in percent a year').press('Enter')
      await money(page, /^Currency: /)
    })
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ idle: '1.5', currency: 'EUR' })
  })

  test('the figure of a country', async ({ page }) => {
    const figure = (name: RegExp) => page.getByRole('list', { name: 'Latest figures' }).getByRole('link', { name }).click()
    await page.goto('/countries/qa-north')
    await hydrated(page)
    await meanwhile(page, of('figure', 'inflation'), () => figure(/^Inflation/), async () => { await figure(/^Output/); await money(page, /^Currency: /, 'USD') })
    await expect.poll(() => param(page), { timeout: 15_000 }).toEqual({ currency: 'USD' })
  })

  test('the type of the events of the calendar', async ({ page }) => {
    await page.goto('/calendar')
    await hydrated(page)
    const type = (name: RegExp) => page.getByRole('button', { name }).click()
    await meanwhile(page, (url) => url.searchParams.has('week') && url.searchParams.has('_rsc'), () => page.getByRole('link', { name: 'Next week' }).filter({ visible: true }).click(), async () => { await type(/^Dividends/); await type(/^All/) })
    await expect(page).toHaveURL(/\/calendar\?week=/, { timeout: 15_000 })
  })
})
