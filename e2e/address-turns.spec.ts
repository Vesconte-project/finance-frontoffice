import { expect, test, type Locator, type Page } from './fixtures/test'
import { hydrated } from './fixtures/hydrated'

/** The choices of a page that are asked of the server take turns (`lib/address-turn.ts`): whatever becomes of a request, the next choice is taken. */

/** Requests for a page again, once it answers (`whole`: with all of it). Each is held until the test lets it through; the ones still held at the end go too. */
async function held(page: Page, path: string, whole = true) {
  if (whole) await hydrated(page)
  const asked: { query: URLSearchParams; pass: () => void }[] = []
  await page.route((url) => url.pathname === path, async (route) => {
    const { rsc, 'next-router-prefetch': ahead } = route.request().headers()
    if (rsc && !ahead) await new Promise<void>((pass) => { asked.push({ query: new URL(route.request().url()).searchParams, pass }) })
    await route.continue().catch(() => undefined)
  })
  return { asked, nth: async (count: number) => { await expect.poll(() => asked.length).toBeGreaterThanOrEqual(count); return asked[count - 1] } }
}
async function choose(page: Page, control: string, option: string) {
  await page.getByRole('button', { name: new RegExp(`^${control}: `) }).filter({ visible: true }).click()
  await page.getByRole('dialog', { name: control }).getByRole('link', { name: option, exact: true }).click()
}
const has = (page: Page, wanted: Record<string, string>, hash?: string) => expect(page).toHaveURL((url) => Object.entries(wanted).every(([name, value]) => url.searchParams.get(name) === value) && (hash === undefined || url.hash === hash))
const euros = async (page: Page) => { await page.getByRole('button', { name: /^Currency: / }).filter({ visible: true }).click(); await page.getByRole('dialog', { name: 'Currency' }).locator('[data-currency-option="EUR"]').click() }

test('the tab that is open, pressed while a choice is on its way, does not stop the next one', async ({ page }) => {
  await page.goto('/commodities/qa-oil')
  const { asked, nth } = await held(page, '/commodities/qa-oil')
  await euros(page)
  await nth(1)
  await page.getByRole('link', { name: 'Overview', exact: true }).filter({ visible: true }).click()
  await page.waitForTimeout(300)
  asked.forEach(({ pass }) => pass())
  await page.waitForTimeout(700)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await euros(page)
  await has(page, { currency: 'EUR' })
  await expect(page.getByRole('button', { name: 'Currency: EUR' }).filter({ visible: true })).toBeVisible()
})

for (const path of ['/countries#table', '/commodities/qa-oil#returns']) test(`the currency in use, chosen at a chapter, asks for nothing and stops nothing, ${path}`, async ({ page }) => {
  await page.goto(path)
  const { asked } = await held(page, path.split('#')[0])
  await page.getByRole('button', { name: 'Currency: USD' }).filter({ visible: true }).click()
  await page.getByRole('dialog', { name: 'Currency' }).locator('[data-currency-option=""]').click()
  await page.waitForTimeout(300)
  expect(asked).toHaveLength(0)
  await has(page, {}, `#${path.split('#')[1]}`)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await euros(page)
  await has(page, { currency: 'EUR' })
})

test('a move to a chapter while columns are on their way loses neither them nor the choice after them', async ({ page }) => {
  await page.goto('/countries')
  const { asked, nth } = await held(page, '/countries'), debt = page.locator('[data-research-chapter="table"]').filter({ visible: true }).getByRole('radio', { name: 'Debt' })
  await debt.click()
  await nth(1)
  await page.evaluate(() => window.history.pushState(null, '', '#table'))
  await page.waitForTimeout(300)
  asked.forEach(({ pass }) => pass())
  await page.waitForTimeout(300)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await has(page, { columns: 'debt' })
  await euros(page)
  await has(page, { columns: 'debt', currency: 'EUR' })
  await expect(debt).toBeChecked()
})

test('which price is read waits its turn like the currency, and both stay', async ({ page }) => {
  await page.goto('/commodities/qa-oil')
  const { asked, nth } = await held(page, '/commodities/qa-oil')
  await euros(page)
  const currency = await nth(1)
  await choose(page, 'Price', 'Qa sea oil')
  await page.waitForTimeout(300)
  expect(asked, 'the second waits').toHaveLength(1)
  currency.pass()
  const price = await nth(2)
  expect(price.query.get('currency')).toBe('EUR')
  expect(price.query.get('grade')).toBe('front_brent')
  price.pass()
  await has(page, { currency: 'EUR', grade: 'front_brent' })
})

/** The control answers the reader, on a page that may not have come whole. */
const answers = (control: Locator) => expect.poll(() => control.evaluateAll(([one]) => Boolean(one) && Object.keys(one).some((key) => key.startsWith('__reactProps'))), { timeout: 15_000 }).toBe(true)
/** The page whose list of prices comes after the page, with its euros chosen before that and on their way. */
async function eurosFirst(page: Page) {
  // The page is some seconds in coming whole, each of the times that it is asked for.
  test.slow()
  await page.goto('/commodities/qa-last-month', { waitUntil: 'commit' })
  const requests = await held(page, '/commodities/qa-last-month', false)
  const control = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}: `) }).filter({ visible: true })
  await answers(control('Currency'))
  await euros(page)
  await requests.nth(1)
  await expect(control('Price'), 'the currency is chosen before the price can be').toHaveCount(0)
  return { ...requests, control, late: () => expect(control('Price')).toBeVisible({ timeout: 15_000 }) }
}

test('a choice that comes beside another leaves it as it is: what was chosen stays, is asked for once, and keeps the focus', async ({ page }) => {
  const { asked, control, late } = await eurosFirst(page)
  await expect(control('Currency')).toBeFocused()
  await late()
  await expect(control('Currency')).toBeFocused()
  await choose(page, 'Price', 'Monthly average')
  await page.waitForTimeout(300)
  expect(asked, 'the euros once, and the price waits').toHaveLength(1)
  asked.forEach(({ pass }) => pass())
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await expect(page).toHaveURL(/[?&]grade=monthly/, { timeout: 40_000 })
  await has(page, { currency: 'EUR', grade: 'monthly' })
})

test('a chart that comes while a choice is on its way is drawn at once, and once', async ({ page }) => {
  test.slow()
  const path = '/commodities/qa-last-month', control = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}: `) }).filter({ visible: true })
  // The sign-in draws every part that waits when it starts. Where its script does not come, as behind a blocker, nothing else does.
  await page.route(/@clerk\//, (route) => route.abort())
  // How long the box of the chart stood with neither a word nor a chart, and each chart that was in it.
  await page.addInitScript(() => {
    const seen = { empty: 0, drawn: new Set<Element>() }
    let since = 0
    Object.assign(window, { seen })
    const look = () => {
      const block = [...document.querySelectorAll('[data-research-chapter="deliveries"]')].find((one) => one.getClientRects().length), now = performance.now()
      const charts = block ? [...block.querySelectorAll('[role="slider"] svg')] : []
      charts.forEach((chart) => seen.drawn.add(chart))
      if (!block || charts.length || block.querySelector('[aria-busy="true"]')) since = 0
      else { since ||= now; seen.empty = Math.max(seen.empty, now - since) }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await page.goto(path, { waitUntil: 'commit' })
  const { asked, nth } = await held(page, path, false), block = page.locator('[data-research-chapter="deliveries"]').filter({ visible: true })
  // The price is here, and the prices by month are not.
  await answers(control('Price'))
  await euros(page)
  await nth(1)
  await expect(block.locator('[aria-busy="true"]'), 'the chart is still on its way').toHaveCount(1)
  await expect(block.locator('[role="slider"] svg')).toHaveCount(1, { timeout: 30_000 })
  await page.waitForTimeout(500)
  expect(asked, 'the euros are still on their way').toHaveLength(1)
  const { empty, drawn } = await page.evaluate(() => { const { empty, drawn } = (window as unknown as { seen: { empty: number; drawn: Set<Element> } }).seen; return { empty, drawn: drawn.size } })
  expect(drawn).toBe(1)
  // A few milliseconds. Left to React it is until the euros come, or the sign-in gives up: some eight seconds.
  expect(empty).toBeLessThan(2000)
  asked.forEach(({ pass }) => pass())
})

test('a link pressed while a choice is on its way is followed, whatever comes to the page meanwhile', async ({ page }) => {
  const { asked, late } = await eurosFirst(page)
  let pass = () => {}
  await page.route((url) => url.pathname === '/product', async (route) => {
    if (route.request().headers().rsc && !route.request().headers()['next-router-prefetch']) await new Promise<void>((go) => { pass = go })
    await route.continue().catch(() => undefined)
  })
  await page.locator('footer a[href="/product"]').first().click()
  await late()
  await page.waitForTimeout(300)
  // What the euros bring comes before the page of the link, whether or not the browser has called it off.
  const over = Promise.all(asked.map(() => new Promise<void>((done) => { for (const event of ['requestfinished', 'requestfailed'] as const) page.on(event as 'requestfinished', (request) => { if (new URL(request.url()).searchParams.get('currency') === 'EUR') done() }) })))
  asked.forEach((one) => one.pass())
  await over
  await page.waitForTimeout(1000)
  expect(new URL(page.url()).search, 'the euros gave way').toBe('')
  pass()
  await expect(page).toHaveURL(/\/product$/, { timeout: 20_000 })
  await page.waitForTimeout(1000)
  await expect(page).toHaveURL(/\/product$/)
})

for (const alone of [true, false]) test(`of two choices of one control the last one stays, also when it is the one in use, ${alone ? 'by themselves' : 'with a choice that comes beside them'}`, async ({ page }) => {
  let asked: Awaited<ReturnType<typeof held>>['asked'], late = async () => {}
  if (alone) {
    await page.goto('/commodities/qa-oil')
    const requests = await held(page, '/commodities/qa-oil')
    await euros(page)
    await requests.nth(1)
    asked = requests.asked
  } else ({ asked, late } = await eurosFirst(page))
  await page.getByRole('button', { name: /^Currency: / }).filter({ visible: true }).click()
  await page.getByRole('dialog', { name: 'Currency' }).locator('[data-currency-option=""]').click()
  await late()
  await page.waitForTimeout(300)
  // The euros come first, and the dollars are asked for after them.
  const euro = page.waitForURL(/[?&]currency=EUR/, { timeout: 40_000, waitUntil: 'commit' })
  asked.forEach(({ pass }) => pass())
  await euro
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await expect(page).toHaveURL((url) => !url.searchParams.has('currency'), { timeout: 40_000 })
  await expect(page.getByRole('button', { name: 'Currency: USD' }).filter({ visible: true })).toBeVisible()
})

for (const [minutes, stays] of [[0, true], [5, false]] as const) test(`a choice that waited in the tab ${stays ? 'goes on from there' : 'and was left there is of no later visit'}`, async ({ page }) => {
  // Once this page has taken its own look at what the tab keeps.
  await page.goto('/countries')
  await hydrated(page)
  await page.evaluate((at) => {
    const from = `${location.origin}/countries`
    sessionStorage.setItem('vesconte:address-turn', JSON.stringify({ id: 1, from, ahead: `${from}?columns=debt`, held: { with: 'qa-north.qa-south' }, asked: {}, at }))
  }, Date.now() - minutes * 60_000)
  await page.goto('/countries?columns=debt')
  await hydrated(page)
  const compared = page.getByRole('group', { name: /^Compared/ }).filter({ visible: true })
  if (stays) await expect(compared).toContainText('Qa South')
  else {
    await page.waitForTimeout(300)
    await expect(compared).toHaveCount(0)
    await expect(page).toHaveURL(/\?columns=debt$/)
  }
  expect(await page.evaluate(() => sessionStorage.getItem('vesconte:address-turn')), 'it is taken once').toBeNull()
})

/**
 * React marks a part as its own in one step, takes it over in another, and runs what the part does on its start, as finding its way to the
 * address, in a third. Here it goes one step at a time, and stops `later` steps after the mark: what is chosen then is heard by nobody, or
 * by a part that cannot go to an address yet.
 */
async function betweenReactsSteps(page: Page, path: string, part: Locator, later: number) {
  await page.addInitScript(() => {
    // A press before the click would have React do what it still had to.
    for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) window.addEventListener(kind, (event) => event.stopImmediatePropagation(), true)
    const post = MessagePort.prototype.postMessage, waiting: (() => void)[] = []
    MessagePort.prototype.postMessage = function (this: MessagePort, ...message: unknown[]) { waiting.push(() => post.apply(this, message as [unknown])) }
    Object.assign(window, { oneStep: () => waiting.shift()?.(), goOn: () => { MessagePort.prototype.postMessage = post; for (const go of waiting.splice(0)) go() } })
  })
  await page.goto(path, { waitUntil: 'commit' })
  await part.waitFor()
  await part.evaluate((one, later) => new Promise<void>((resolve) => {
    const react = window as unknown as { oneStep: () => void }, { now } = performance
    let left = later, past = 0
    const next = () => {
      if (Object.keys(one).some((key) => key.startsWith('__reactProps$')) && left-- === 0) { performance.now = now; return resolve() }
      // React does two steps at once while it has time: from its mark on it has none.
      if (left < later) performance.now = () => now.call(performance) + (past += 10)
      react.oneStep()
      setTimeout(next)
    }
    next()
  }), later)
  return () => page.evaluate(() => (window as unknown as { goOn: () => void }).goOn())
}

for (const [path, name, address] of [['/lab/features/sets', 'Compare Liquidity', /[?&]b=Liquidity/], ['/countries', /^Compare /, /[?&]with=[^&]+/]] as const) for (const later of [0, 1, 2, 3, 4, 5, 6]) {
  test(`a box that is ticked ${later} steps after React has marked it, and the address, say the same, ${path}`, async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('plan=internal;featureStats=none'), url: new URL(baseURL!).origin }])
    const box = page.getByRole('checkbox', { name }).filter({ visible: true }).first()
    const goOn = await betweenReactsSteps(page, path, box, later)
    await box.click()
    await goOn()
    await expect(page).toHaveURL(address)
    await expect(box).toBeChecked()
    if (path === '/countries') return
    // The turn has ended: the next choice is taken.
    await page.getByRole('checkbox', { name: 'Compare Volatility' }).click()
    await has(page, { b: 'Volatility' })
    await expect(box).not.toBeChecked()
  })
}
