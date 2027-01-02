import { expect, test, type Page, type Request } from './fixtures/test'
import { PREPARED_LINK } from '../lib/model-lab/fixtures/prepared'
import { companyAt } from './fixtures/outside-hosts'
import { inOwnWorld } from './fixtures/own-world'

/*
 * Arriving by the link of a prepared test (docs/features/model-lab-composer.md). While prepared tests
 * are closed to the reader its address opens the composer of every day; the preview cookie opens them.
 * Synthetic fixtures only (lib/model-lab/fixtures/prepared.ts).
 */
const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const LINK = `/lab/new#${PREPARED_LINK}`
const ARRIVED = `${BASE}/lab/new/money?from=link`
/** The same test without its first stock. */
const SECOND = LINK.replace('FXA1,', '')

async function preview(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url: BASE }])
}

// A run that one test starts, and what it costs, is in that test's own world.
test.beforeEach(({ page }) => preview(page, ''))

function sent(page: Page, path: string): Request[] {
  const requests: Request[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === path) requests.push(request)
  })
  return requests
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const stocks = (page: Page) => page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')
const kept = (page: Page) => page.locator('[data-link-kept]')
const row = (page: Page, id: string) => page.locator(`[data-review-row="${id}"]`)
/** Another Edit of Review, back on Review when done. */
async function features(page: Page, change: () => Promise<void>) {
  await page.getByRole('button', { name: 'Edit Features' }).click()
  await expect(page.locator('[data-composer-step="features"]')).toBeVisible()
  await change()
  await page.goBack()
  await expect(page.locator('[data-composer-step="review"]')).toBeVisible()
}
/** The draft of the next price asked for once `act` is done. */
async function priced(page: Page, fits: (draft: Priced) => boolean): Promise<Priced> {
  const request = await page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/model-lab/quotes' && fits(r.postDataJSON() as Priced))
  return request.postDataJSON() as Priced
}
type Priced = { sentence: { who: string; benchmark: string }; families: string[]; assets: string[]; benchmarkSymbol?: string }
const held = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('vesconte:lab-')))

async function removeFirstStock(page: Page) {
  await page.getByRole('button', { name: 'Edit stocks' }).click()
  await page.getByRole('button', { name: 'Remove FXA1', exact: true }).click()
  await page.goBack()
  await expect(stocks(page)).toHaveCount(11)
}

/** What only the test in the link says: its stocks, a setting, the start of its text. */
const OF_THE_TEST = /FX[AB]\d|confidence_percent|signal_close|v=1&|067c9373/
type Sent = Readonly<{ url: string; body: string; referer: string }>
/** Every request of the page, with what each one could carry a test in. */
function everyRequest(page: Page): Sent[] {
  const requests: Sent[] = []
  page.on('request', (request) => requests.push({ url: request.url(), body: request.postData() ?? '', referer: request.headers().referer ?? '' }))
  return requests
}
/** The site measures nothing of a visit in the browser (`BROWSER_MEASUREMENT` in lib/analytics.ts). */
const isUsageEvent = ({ url }: Sent) => new URL(url).pathname.startsWith('/api/analytics/')
/** An address to Clerk without the value of its own browser token: some hundred random letters, which now and then read like one of the made-up stocks. */
const withoutToken = (url: string) => companyAt(new URL(url).hostname) === 'Clerk, Inc.' ? url.replace(/([?&]__clerk_db_jwt=)[^&#]*/g, '$1') : url
/** The test is in the body of the Lab's own requests, and in nothing else that left the page. */
function expectNoTestIn(requests: readonly Sent[]) {
  for (const r of requests) {
    expect(`${decodeURIComponent(withoutToken(r.url))} ${decodeURIComponent(r.referer)}`).not.toMatch(OF_THE_TEST)
    if (!new URL(r.url).pathname.startsWith('/api/model-lab/')) expect(r.body).not.toMatch(OF_THE_TEST)
  }
}
test('only the value of the token that Clerk gives a browser is not read for the test, and only on its way to Clerk', () => {
  const clerk = 'https://made-up.clerk.accounts.dev/v1/client?__clerk_db_jwt=', plain = { url: `${clerk}dvb_0FXA1&_method=GET`, body: '', referer: `${BASE}/pricing` }
  const found = (change: Partial<Sent>) => { try { expectNoTestIn([{ ...plain, ...change }]) } catch { return true } return false }
  expect(found({})).toBe(false)
  for (const [where, change] of Object.entries({
    'another parameter after it': { url: `${clerk}dvb_0&redirect_url=%2Flab%2Fnew%3Fstocks%3DFXA1` },
    'another parameter before it': { url: `${clerk.replace('?', '?redirect_url=FXB2&')}dvb_0` },
    'the part after the address': { url: `${clerk}dvb_0#FXA1` },
    'the path': { url: `${clerk.replace('client', 'FXA1')}dvb_0` },
    'a parameter with a longer name': { url: `${clerk.replace('__clerk', 'x__clerk')}FXA1` },
    'the same parameter to another host': { url: `https://clerk.accounts.dev.example/?__clerk_db_jwt=FXA1` },
    'the same parameter to the site': { url: `${BASE}/lab?__clerk_db_jwt=FXA1` },
    'the page it came from': { referer: `${BASE}/lab/new?stocks=FXA1` },
    'the body': { body: 'stocks=FXA1' },
  })) expect(found(change), where).toBe(true)
})

/** The addresses of this tab's history, as the browser keeps them. */
const history = (page: Page) => page.evaluate(() => (window as unknown as { navigation: { entries(): { url: string }[] } }).navigation.entries().map(({ url }) => decodeURIComponent(url)))
/** No storage for the site, as a browser set to keep nothing. */
const refuseStorage = (page: Page) => page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Access is denied for this document.', 'SecurityError') } }))
const SIGN_IN = `${BASE}/sign-in?redirect_url=%2Flab%2Fnew%3Ffrom%3Dlink`

test.describe('closed to the reader', () => {
  test('a link opens the composer of every day, and nothing is read or kept', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    await page.goto(LINK)
    await expect(heading(page, 'New thesis')).toBeVisible()
    await expect(page.locator('[data-composer-step]')).toHaveAttribute('data-composer-step', 'job')
    await expect(page.locator('[data-link-arrival]')).toHaveCount(0)
    expect(await held(page)).toEqual([])
    expect(opened).toHaveLength(0)
    // Its address answers as one that does not exist, whatever is sent.
    for (const [data, status] of [[{ link: PREPARED_LINK }, 404], [{}, 404], [{ link: '' }, 404], [Buffer.from('{'), 422]] as const) {
      const [answer, other] = await Promise.all(['open', 'nope'].map(async (name) => {
        const response = await page.request.post(`/api/model-lab/drafts/${name}`, { data, headers: { 'Content-Type': 'application/json' } })
        return [response.status(), await response.text()]
      }))
      expect(answer).toEqual(other)
      expect(answer[0]).toBe(status)
    }
  })

  test('signed out, the sign-in of a released Lab keeps nothing of it', async ({ page }) => {
    await preview(page, 'access=signed-out')
    expect(await (await page.request.get('/sign-in?redirect_url=%2Flab%2Fnew')).text()).not.toContain('vesconte:lab-link')
    await page.goto(LINK)
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=%2Flab%2Fnew#/)
    expect(await held(page)).toEqual([])
  })

  test('where the Lab is closed too, its address is no page', async ({ page }) => {
    await preview(page, 'access=closed;qa=open')
    expect((await page.goto(LINK))?.status()).toBe(404)
    expect(await held(page)).toEqual([])
  })
})

test.describe('open to the reader', () => {
  test.beforeEach(({ page }) => preview(page, 'qa=open'))

  test('a link opens its test once, on Review, and leaves the address, the statistics and other sites without it', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    const runs = sent(page, '/api/model-lab/runs')
    const requests = everyRequest(page)
    await page.goto(LINK)
    await expect(heading(page, 'Prepared test')).toBeVisible()
    await expect(stocks(page)).toHaveCount(12)
    await expect(page.locator('[data-composer-step="review"]')).toBeVisible()
    expect(page.url()).toBe(ARRIVED)
    expect(opened).toHaveLength(1)
    expect(opened[0].postDataJSON()).toEqual({ link: PREPARED_LINK })

    // A visit that reads, edits and leaves.
    await page.getByRole('button', { name: 'Edit Trading cost' }).click()
    await removeFirstStock(page)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(2_000)
    await page.goto('/lab')
    await expect(heading(page, 'Your theses')).toBeVisible()
    await page.waitForTimeout(2_000)
    expect(requests.filter(isUsageEvent)).toEqual([])
    expectNoTestIn(requests)
    expect((await history(page)).join()).not.toMatch(OF_THE_TEST)
    expect(runs).toHaveLength(0)
  })

  test('a reader who is signed out comes back to the same test, once, and it is nowhere on the way', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    const requests = everyRequest(page)
    await preview(page, 'access=signed-out;qa=open')
    await page.goto('/pricing')
    await page.goto(LINK)
    await expect(page).toHaveURL(SIGN_IN)
    expect(await held(page)).toEqual(['vesconte:lab-link:v1'])
    await page.waitForTimeout(2_000)
    await expect(page).toHaveURL(SIGN_IN)
    // The page before the link is one step back: the link's own address is in no step.
    expect(await history(page)).toEqual([`${BASE}/pricing`, decodeURIComponent(SIGN_IN)])
    // A reload of the sign-in keeps the test, and so does leaving the site for it in the same tab.
    await page.reload()
    await page.route('https://sign-in.example/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Sign in</p>' }))
    await page.goto('https://sign-in.example/')
    expect(opened).toHaveLength(0)
    await preview(page, 'qa=open')
    await page.goto(new URL(SIGN_IN).searchParams.get('redirect_url')!)
    await expect(heading(page, 'Prepared test')).toBeVisible()
    await expect(stocks(page)).toHaveCount(12)
    expect(page.url()).toBe(ARRIVED)
    expect(opened).toHaveLength(1)
    expect(opened[0].postDataJSON()).toEqual({ link: PREPARED_LINK })
    expect(await held(page)).toEqual(['vesconte:lab-draft:v1'])
    await page.waitForTimeout(2_000)
    expect(requests.filter(isUsageEvent)).toEqual([])
    expectNoTestIn(requests)
    expect((await history(page)).join()).not.toMatch(OF_THE_TEST)
  })

  test('signed out, an address that is not a test’s keeps its way back', async ({ page }) => {
    await preview(page, 'access=signed-out;qa=open')
    await page.goto('/lab/new?step=stocks')
    await expect(page).toHaveURL(`${BASE}/sign-in?redirect_url=%2Flab%2Fnew%3Fstep%3Dstocks`)
    // One with a start of its own is what the reader comes back to, and the link is dropped.
    await page.goto(`/lab/new?job=rise#${PREPARED_LINK}`)
    await expect(page).toHaveURL(`${BASE}/sign-in?redirect_url=%2Flab%2Fnew%3Fjob%3Drise`)
    expect(await held(page)).toEqual([])
    // Another page’s sign-in has nothing of this.
    expect(await (await page.request.get('/sign-in?redirect_url=%2Flab')).text()).not.toContain('vesconte:lab-link')
  })

  test('a browser that keeps nothing has a clean address and no test, signed in or not', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    const requests = everyRequest(page)
    await refuseStorage(page)
    await page.goto(LINK)
    await expect(heading(page, 'No prepared test here')).toBeVisible()
    expect(page.url()).toBe(ARRIVED)
    await preview(page, 'access=signed-out;qa=open')
    await page.goto(LINK)
    await expect(page).toHaveURL(SIGN_IN)
    await preview(page, 'qa=open')
    await page.goto(new URL(SIGN_IN).searchParams.get('redirect_url')!)
    await expect(heading(page, 'No prepared test here')).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: 'Start blank' }).click()
    await expect(heading(page, 'New thesis')).toBeVisible()
    expect(opened).toHaveLength(0)
    expectNoTestIn(requests)
    expect((await history(page)).join()).not.toMatch(OF_THE_TEST)
  })

  test('a link followed inside the site opens its test too', async ({ page }) => {
    await page.goto('/lab')
    await expect(heading(page, 'Your theses')).toBeVisible()
    // No document is loaded, so no inline script runs.
    await page.evaluate((hash) => (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push(`/lab/new#${hash}`), PREPARED_LINK)
    await expect(stocks(page)).toHaveCount(12)
    expect(page.url()).toBe(ARRIVED)
    expect((await history(page)).join()).not.toMatch(OF_THE_TEST)
  })

  test('a second link never takes the place of the test in the tab without a word', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await page.goto(SECOND)
    await expect(heading(page, 'Another test was opened')).toBeVisible()
    await expect(stocks(page)).toHaveCount(0)
    await page.reload()
    await page.getByRole('button', { name: 'Keep current test' }).click()
    await expect(stocks(page)).toHaveCount(12)
    await expect(page.locator('[data-link-arrival]')).toBeFocused()
    await page.reload()
    await expect(stocks(page)).toHaveCount(12)

    // Opened over the page, where only what follows # changes and the browser loads nothing.
    await page.evaluate((hash) => { location.hash = hash }, SECOND.split('#')[1])
    await page.getByRole('button', { name: 'Open new test' }).click()
    await expect(stocks(page)).toHaveCount(11)
    expect(page.url()).toBe(ARRIVED)
    await page.reload()
    await expect(stocks(page)).toHaveCount(11)
    // The same link again is the test already here.
    await page.goto(SECOND)
    await expect(stocks(page)).toHaveCount(11)
    await expect(kept(page)).toHaveCount(0)
  })

  test('changes outlive a reload, start over from the link, and end with the run', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await expect(kept(page)).toHaveCount(0)
    await removeFirstStock(page)
    await page.reload()
    await expect(stocks(page)).toHaveCount(11)
    await expect(kept(page)).toContainText('Your changes were kept.')
    // Away in the site and back.
    await page.goto('/lab')
    await page.goto('/lab/new/money?from=link')
    await expect(stocks(page)).toHaveCount(11)
    expect(opened).toHaveLength(1)
    await kept(page).getByRole('button', { name: 'Start over' }).click()
    await expect(stocks(page)).toHaveCount(12)
    await expect(kept(page)).toHaveCount(0)
    await page.reload()
    await expect(stocks(page)).toHaveCount(12)

    await page.locator('[data-thesis-choice] label').filter({ hasText: 'New thesis' }).click()
    await expect(page.locator('[data-composer-run]')).toBeEnabled({ timeout: 30_000 })
    await page.locator('[data-composer-run]').click()
    await page.waitForTimeout(700)
    await page.getByRole('dialog', { name: 'Start this run' }).getByRole('button', { name: 'Run test' }).click()
    await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
    expect(await held(page)).toEqual([])
    await page.goBack()
    await expect(heading(page, 'No prepared test here')).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: 'Start blank' }).click()
    await expect(heading(page, 'New thesis')).toBeVisible()
  })

  test('Features names the groups the test trains on, whatever the link, the edit or the stored draft said', async ({ page }) => {
    await page.goto(LINK)
    await expect(row(page, 'families')).toContainText('Momentum and Volatility')
    // Without its first group, the test asks for the group that is left and nothing else.
    const sentAsked = priced(page, (d) => d.families.length === 1)
    await features(page, () => page.locator('[data-family="Momentum"]').click())
    expect(await sentAsked).toMatchObject({ sentence: { who: 'lowvol' }, families: ['Volatility'] })
    await expect(row(page, 'families')).toContainText('Volatility')
    await expect(row(page, 'families')).not.toContainText('Momentum')
    // With none chosen nothing can run, and a reload does not choose one again.
    await features(page, () => page.locator('[data-family="Volatility"]').click())
    await expect(row(page, 'families')).toContainText('Not chosen')
    await page.reload()
    await expect(kept(page)).toContainText('Your changes were kept.')
    await expect(row(page, 'families')).toContainText('Not chosen')
    await expect(page.locator('[data-composer-status="family-needed"]')).toBeVisible()
    await expect(page.locator('[data-composer-run]')).toBeDisabled()
    // A link for one group says that group, and nothing about a kind of stock.
    await page.evaluate(() => sessionStorage.clear())
    await page.goto(LINK.replace('Momentum,Volatility', 'Volatility'))
    await expect(row(page, 'families')).toContainText('Volatility')
    await expect(row(page, 'families')).not.toContainText('Momentum')
    await expect(row(page, 'who')).toHaveCount(0)
    await expect(page.getByText('Kind of stock')).toHaveCount(0)
    // A stored draft that names one group in its question and another in its features trains on both.
    await page.evaluate(() => sessionStorage.clear())
    await page.route('**/api/model-lab/drafts/open', async (route) => {
      const response = await route.fetch()
      const body = (await response.json()) as { draft: { sentence: { who: string }; families: string[] } }
      body.draft.sentence.who = 'momentum'
      body.draft.families = ['Volatility']
      await route.fulfill({ response, json: body })
    })
    await page.goto(LINK)
    await expect(row(page, 'families')).toContainText('Momentum and Volatility')
    await features(page, () => expect(page.locator('[data-family="Momentum"]')).toHaveAttribute('aria-pressed', 'true'))
  })

  test('an unfinished choice comes back unfinished, with every other change', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    const ticker = async () => {
      await page.getByRole('button', { name: 'Edit Beat', exact: true }).click()
      await page.locator('[data-benchmark-role] [data-option="ticker"]').click()
      await page.goBack()
      await expect(row(page, 'bench')).toContainText('Not chosen')
    }
    // The only change, and still to be finished.
    await ticker()
    await page.reload()
    await expect(row(page, 'bench')).toContainText('Not chosen')
    await expect(kept(page)).toContainText('Your changes were kept.')
    await expect(page.locator('[data-composer-status="symbol-needed"]')).toBeVisible()
    await kept(page).getByRole('button', { name: 'Start over' }).click()
    await expect(row(page, 'bench')).toContainText('SPY')

    // Between two others: the last one comes back as well.
    await removeFirstStock(page)
    await ticker()
    await page.getByRole('button', { name: 'Edit stocks' }).click()
    await page.getByRole('button', { name: 'Remove FXA2', exact: true }).click()
    await page.goBack()
    await expect(stocks(page)).toHaveCount(10)
    await page.reload()
    await expect(stocks(page)).toHaveCount(10)
    await expect(row(page, 'bench')).toContainText('Not chosen')
    await expect(page.locator('[data-composer-run]')).toBeDisabled()
  })

  test('changes that cannot be read back are said to be gone', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await page.evaluate(() => {
      const key = 'vesconte:lab-draft:v1'
      sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(key)!), edited: { from: 'an older page' } }))
    })
    await page.reload()
    await expect(stocks(page)).toHaveCount(12)
    await expect(kept(page)).toHaveText('Your changes were not kept. This is the test as it was prepared.')
  })

  test('a link rewritten on its way leaves the address, and opens or says it is incomplete', async ({ page }) => {
    test.setTimeout(180_000)
    const opened = sent(page, '/api/model-lab/drafts/open')
    const pairs = PREPARED_LINK.split('&')
    const whole = [[...pairs.slice(1), pairs[0]].join('&'), PREPARED_LINK.replaceAll(',', '%2C')]
    for (const [k, link] of whole.entries()) {
      await page.goto('/lab')
      await page.evaluate(() => sessionStorage.clear())
      await page.goto(`/lab/new#${link}`)
      await expect(stocks(page), link).toHaveCount(12)
      expect(page.url()).toBe(ARRIVED)
      expect(opened).toHaveLength(k + 1)
    }
    for (const link of [encodeURIComponent(PREPARED_LINK), `%20${PREPARED_LINK}`, pairs.slice(1).join('&'), PREPARED_LINK.replace('v=1', 'V=1'), 'stocks%3DFXA1']) {
      await page.evaluate(() => sessionStorage.clear())
      await page.goto('/lab')
      await page.goto(`/lab/new#${link}`)
      await expect(heading(page, 'This link is incomplete'), link).toBeVisible()
      expect(page.url()).toBe(ARRIVED)
    }
    // The page's own anchors carry no pair.
    await page.goto('/lab/new/money?step=review')
    await expect(page.locator('[data-composer-step="review"]')).toBeVisible()
    expect(await page.evaluate(() => [...document.querySelectorAll('[id]')].map((e) => e.id).filter((id) => id.includes('=')))).toEqual([])
  })

  test('an address that carries something else after # opens the page asked for', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    for (const other of ['utm_source=x', '/?redirect_url=x']) {
      await page.goto(`/lab/new/money?step=stocks#${other}`)
      await expect(heading(page, 'New thesis')).toBeVisible()
      await expect(page.locator('[data-composer-step="stocks"]')).toBeVisible()
      await expect(page).toHaveURL(`${BASE}/lab/new/money?step=stocks`)
    }
    expect(opened).toHaveLength(0)
    expect(await held(page)).toEqual([])
  })

  test('a second link names the changes it would replace', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await page.goto(SECOND)
    await expect(page.getByRole('heading', { name: 'Another test was opened', level: 2 })).toBeVisible()
    await expect(page.getByText('Opening it replaces the one in this tab.')).toBeVisible()
    await page.getByRole('button', { name: 'Keep current test' }).click()
    await removeFirstStock(page)
    await page.goto(LINK.replace('days=20', 'days=10'))
    await expect(page.getByText('Opening it replaces your changed test.')).toBeVisible()
  })

  test('another account never sees the test, nor its changes', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await removeFirstStock(page)
    await preview(page, 'qa=open;account=many')
    await page.reload()
    await expect(heading(page, 'No prepared test here')).toBeVisible()
    expect(await held(page)).toEqual([])
    await preview(page, 'qa=open;account=full')
    await page.reload()
    await expect(heading(page, 'No prepared test here')).toBeVisible()
  })

  test('a second link left undecided is not the next account’s to open', async ({ page }) => {
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await page.goto(SECOND)
    await expect(page.getByRole('heading', { name: 'Another test was opened', level: 2 })).toBeVisible()
    await preview(page, 'qa=open;account=many')
    await page.reload()
    await expect(heading(page, 'No prepared test here')).toBeVisible()
    expect(await held(page)).toEqual([])
  })

  test('an address with its own start opens as always, and the link is dropped', async ({ page }) => {
    const opened = sent(page, '/api/model-lab/drafts/open')
    for (const own of ['job=rise', 'idea=quiet']) {
      await page.goto(`/lab/new/money?${own}#${PREPARED_LINK}`)
      await expect(heading(page, 'New thesis')).toBeVisible()
      expect(page.url()).toBe(`${BASE}/lab/new/money?${own}`)
      expect(await held(page)).toEqual([])
    }
    expect(opened).toHaveLength(0)
  })

  test('a refused link says why, and a test already in the tab stays', async ({ page }) => {
    for (const [link, title] of [
      [LINK.slice(0, -9), 'This link is incomplete'],
      [LINK.replace('067c9373', '00000000'), 'This test is out of date'],
      [LINK.replace('FXA1,FXA2', 'ZZA,ZZB'), '2 tickers couldn’t be found'],
      [LINK.replace('=55,60', '=50,55,60&set.slippage_bps=1,2,3'), 'Too many tests in this link'],
    ]) {
      await page.goto(link)
      await expect(heading(page, title)).toBeVisible()
      await expect(page.locator('[data-composer-step]')).toHaveCount(0)
      expect(await held(page)).toEqual([])
    }
    await page.goto(LINK)
    await expect(stocks(page)).toHaveCount(12)
    await page.goto(LINK.replace('FXA1', 'ZZA'))
    await page.getByRole('button', { name: 'Open new test' }).click()
    await expect(heading(page, '1 ticker couldn’t be found')).toBeVisible()
    await page.getByRole('button', { name: 'Keep current test' }).click()
    await expect(stocks(page)).toHaveCount(12)
  })

  test('a link that could not be read is kept and tried again', async ({ page }) => {
    let answers = 0
    await page.route('**/api/model-lab/drafts/open', (route) => (++answers === 1 ? route.fulfill({ status: 429, headers: { 'Retry-After': '60' }, json: { error: 'rate-limited' } }) : route.continue()))
    await page.goto(LINK)
    await expect(heading(page, 'The test didn’t open')).toBeVisible()
    await expect(page.getByText('try again in 60 seconds')).toBeVisible()
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(stocks(page)).toHaveCount(12)
    expect(answers).toBe(2)
  })

  for (const width of [320, 390]) {
    test(`the arrival fits at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      await page.goto(LINK)
      await expect(stocks(page)).toHaveCount(12)
      await page.goto(SECOND)
      await expect(heading(page, 'Another test was opened')).toBeVisible()
      expect(await overflow()).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: 'Keep current test' }).click()
      await expect(stocks(page)).toHaveCount(12)
      expect(await overflow()).toBeLessThanOrEqual(0)
    })
  }
})
