import { hydrated } from './fixtures/hydrated'
import { expect, test, type Locator, type Page } from './fixtures/test'

/** What is pressed before the page answers, on every page (components/early-input). The tabs of an instrument: instrument-tab-code.spec.ts. */

/** Opens a page whose scripts come only once `come` is called. What the server sends is in its place: a button of a waiting copy goes with the copy. */
async function withoutScripts(page: Page, path: string) {
  let come = () => {}
  const scripts = new Promise<void>((resolve) => { come = resolve })
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => { await scripts; await route.continue().catch(() => undefined) })
  await page.goto(path, { waitUntil: 'commit' })
  // Not `streamed`: that waits for the scripts too.
  await page.waitForFunction(() => document.readyState !== 'loading' && !document.querySelector('div[hidden][id^="S:"]'))
  return () => come()
}
const button = (page: Page, name: string | RegExp) => page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name }).filter({ visible: true }).first()
const choice = (page: Page, name: string | RegExp) => page.getByRole('radio', typeof name === 'string' ? { name, exact: true } : { name }).filter({ visible: true }).first()
const today = (page: Page) => page.locator('header').getByRole('button', { name: 'Today' })
const lab = (page: Page, baseURL: string, state: string) => page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: new URL(baseURL).origin }])
const opened = (one: Locator) => expect(one).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 })
const chosen = (one: Locator) => expect(one).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 })
const dialog = (page: Page) => expect(page.locator('[role="dialog"], dialog[open]').filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 })

const PAGES: readonly [name: string, path: string, press: (page: Page) => Locator, done: (one: Locator, page: Page) => Promise<unknown>][] = [
  ['the header', '/screener', today, opened],
  ['a company, its time range', '/stocks/QAS', (page) => choice(page, '5Y'), chosen],
  ['a company, its export', '/stocks/QAS', (page) => button(page, /^Export /), (_, page) => dialog(page)],
  ['the countries', '/countries', (page) => choice(page, 'Population'), chosen],
  ['a country, its figure', '/countries/qa-north', (page) => button(page, /^Figure: /), (_, page) => dialog(page)],
  // Its list is drawn in the browser: the header alone is there before it.
  ['the companies', '/companies', today, opened],
  ['the rankings', '/qa/rankings', (page) => choice(page, 'Income'), chosen],
  ['the calendar', '/calendar', (page) => button(page, /^Dividends/), (one) => expect(one).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 })],
]
for (const [name, path, press, done] of PAGES) test(`a press before the page answers is done once it does: ${name}`, async ({ page }) => {
  const come = await withoutScripts(page, path)
  await press(page).click()
  come()
  await done(press(page), page)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  for (const [name, path, press, done] of [
    ['the menu of a company', '/stocks/QAS', (page: Page) => button(page, 'Menu'), opened],
    ['a country, what is shown', '/countries/qa-north', (page: Page) => button(page, /^View: /), (_: Locator, page: Page) => dialog(page)],
    ['the rankings', '/qa/rankings', (page: Page) => choice(page, 'Income'), chosen],
  ] as const) test(`a tap before the page answers, and a second one in doubt: ${name}`, async ({ page }) => {
    const come = await withoutScripts(page, path)
    await press(page).tap()
    await press(page).tap()
    come()
    await done(press(page), page)
    await page.waitForTimeout(300)
    await done(press(page), page)
  })
})

test('the keyboard counts as the pointer does', async ({ page }) => {
  for (const key of ['Enter', ' ']) {
    const come = await withoutScripts(page, '/screener')
    await today(page).focus()
    await page.keyboard.press(key)
    come()
    await opened(today(page))
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  }
})

test('two different choices are both made; of one row only the last is, and nothing is asked for the others', async ({ page, baseURL }) => {
  let come = await withoutScripts(page, '/countries')
  await choice(page, 'Population').click()
  await choice(page, '1W').click()
  come()
  await chosen(choice(page, 'Population'))
  await chosen(choice(page, '1W'))

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await lab(page, baseURL!, 'world=runs')
  const asked: string[] = []
  page.on('request', (request) => { const url = new URL(request.url()); if (url.searchParams.has('_rsc') && !request.headers()['next-router-prefetch']) asked.push(url.search) })
  come = await withoutScripts(page, '/lab/runs')
  await choice(page, 'Kept').click()
  await choice(page, 'Not kept').click()
  come()
  await expect(page).toHaveURL(/[?&]kept=false/, { timeout: 15_000 })
  await chosen(choice(page, 'Not kept'))
  expect(asked.filter((query) => query.includes('kept=true'))).toEqual([])
})

test('a tick box is as it was left: pressed once it changes, pressed twice nothing does', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;featureStats=none')
  const tick = page.getByRole('checkbox', { name: 'Compare Liquidity' })
  let come = await withoutScripts(page, '/lab/features/sets')
  await tick.click()
  await tick.click()
  come()
  await hydrated(page)
  await page.waitForTimeout(300)
  await expect(tick).not.toBeChecked()
  await expect(page).toHaveURL(/\/lab\/features\/sets$/)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  come = await withoutScripts(page, '/lab/features/sets')
  await tick.click()
  come()
  await expect(page).toHaveURL(/[?&]b=Liquidity/, { timeout: 15_000 })
  await expect(tick).toBeChecked()
})

test('a press is let go after five seconds, and when the address has changed', async ({ page }) => {
  for (const wait of [async () => { await page.waitForTimeout(5_200) }, () => page.evaluate(() => window.history.replaceState(null, '', '?sort=name'))]) {
    const come = await withoutScripts(page, '/screener')
    await today(page).click()
    await wait()
    come()
    await hydrated(page)
    await page.waitForTimeout(300)
    await expect(today(page)).toHaveAttribute('aria-expanded', 'false')
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  }
})

test('a button that only the reader’s own press may do, or that sends a form, is not pressed later and shows no sign that it will be', async ({ page }) => {
  const mark: readonly ((one: HTMLElement) => void)[] = [
    // No page of the tests shows such a button before its scripts (tests/early-input.test.ts lists them): one that is there takes the mark.
    (one) => { one.dataset.inPerson = '' },
    (one) => { one.setAttribute('aria-disabled', 'true') },
    (one) => { const form = document.createElement('form'); form.id = 'of'; form.onsubmit = () => false; document.body.append(form); one.setAttribute('form', 'of'); one.setAttribute('type', 'submit') },
  ]
  for (const change of mark) {
    const come = await withoutScripts(page, '/screener')
    await today(page).evaluate(change)
    await today(page).click({ force: true })
    expect(await today(page).evaluate((one) => one.getAnimations().filter(({ id }) => id === 'early').length)).toBe(0)
    come()
    await hydrated(page)
    await page.waitForTimeout(300)
    await expect(today(page)).toHaveAttribute('aria-expanded', 'false')
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  }
})

test('a press that waits dims its button at once, moves nothing, and tells a screen reader nothing that is not so yet', async ({ page }) => {
  const look = (one: Locator) => one.evaluate((part) => ({ opacity: getComputedStyle(part).opacity, box: JSON.stringify(part.getBoundingClientRect()), markup: (part.cloneNode() as Element).outerHTML }))
  const come = await withoutScripts(page, '/countries'), population = choice(page, 'Population'), output = choice(page, 'Output')
  await population.scrollIntoViewIfNeeded()
  const before = await look(population)
  await population.click()
  const after = await look(population)
  expect(after.opacity).toBe('0.7')
  expect({ ...after, opacity: '' }).toEqual({ ...before, opacity: '' })
  // Another of the row takes the sign over.
  await output.click()
  expect((await look(population)).opacity).toBe('1')
  expect((await look(output)).opacity).toBe('0.7')
  await population.click()
  come()
  await chosen(population)
  await expect.poll(async () => (await look(population)).opacity).toBe('1')
  // A press that React hears at once has no sign.
  await output.click()
  expect((await look(output)).opacity).toBe('1')
})

test('a page that answers does each press once, and no page says that something went wrong', async ({ page }) => {
  const wrong: string[] = []
  page.on('pageerror', (error) => wrong.push(error.message))
  const come = await withoutScripts(page, '/screener')
  await today(page).click()
  come()
  await opened(today(page))
  await page.waitForTimeout(300)
  await today(page).click()
  await expect(today(page)).toHaveAttribute('aria-expanded', 'false')
  await page.waitForTimeout(300)
  await expect(today(page)).toHaveAttribute('aria-expanded', 'false')
  expect(wrong).toEqual([])
})
