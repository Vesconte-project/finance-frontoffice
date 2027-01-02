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
  come = await withoutScripts(page, '/lab/runs?kind=money')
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

for (const [what, path, early, later] of [
  ['a tick box', '/lab/features/sets', ['checkbox', 'Compare Liquidity'], ['checkbox', 'Compare Liquidity']],
  ['one of a few', '/', ['radio', 'Random forest'], ['radio', 'Nearest neighbours']],
] as const) test(`what is chosen once React holds the page is not undone by what was chosen before: ${what}`, async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;featureStats=none')
  const first = page.getByRole(early[0], { name: early[1] }), last = page.getByRole(later[0], { name: later[1] })
  const come = await withoutScripts(page, path), isOn = await last.isChecked()
  await first.locator('..').click()
  await expect(first).toBeChecked()
  // At once when React holds it, which the end of a press has it do: before the early choice is passed on.
  const chosen = last.evaluate((one: HTMLInputElement) => new Promise<void>((resolve) => {
    const look = setInterval(() => {
      if (Array.isArray(window.__early)) return
      one.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      if (!Object.keys(one).some((key) => key.startsWith('__reactProps$'))) return
      clearInterval(look)
      one.click()
      resolve()
    })
  }))
  come()
  await chosen
  await hydrated(page)
  await page.waitForTimeout(500)
  // The box is out again; of the few the later one is chosen.
  await expect(last).toBeChecked({ checked: early[1] === later[1] ? isOn : true })
  if (early[1] !== later[1]) await expect(first).not.toBeChecked()
  else await expect(page).not.toHaveURL(/[?&]b=Liquidity/)
})

/**
 * A click that comes alone, as from assistive technology: no press before it has React take the part over, so the click itself does, with
 * the box already changed, and React then hears the click and sees no change. React's own turn is held back until the click has been.
 */
test('a tick box is changed also by a click that itself makes React take the box over', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;featureStats=none')
  let waits = () => {}
  const waiting = new Promise<void>((resolve) => { waits = resolve })
  await page.exposeFunction('reactWaits', () => waits())
  await page.addInitScript(() => {
    for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) window.addEventListener(kind, (event) => event.stopImmediatePropagation(), true)
    const post = MessagePort.prototype.postMessage, held: (() => void)[] = []
    const page = window as unknown as { reactWaits: () => void; goOn: () => void }
    MessagePort.prototype.postMessage = function (this: MessagePort, ...message: unknown[]) { held.push(() => post.apply(this, message as [unknown])); page.reactWaits() }
    page.goOn = () => { MessagePort.prototype.postMessage = post; for (const go of held) go() }
  })
  const come = await withoutScripts(page, '/lab/features/sets'), tick = page.getByRole('checkbox', { name: 'Compare Liquidity' })
  const isReacts = () => tick.evaluate((one) => Object.keys(one).some((key) => key.startsWith('__reactFiber')))
  await tick.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await tick.boundingBox())!
  come()
  await waiting
  expect(await isReacts()).toBe(false)
  await page.mouse.click(x + width / 2, y + height / 2)
  expect(await isReacts()).toBe(true)
  await page.evaluate(() => (window as unknown as { goOn: () => void }).goOn())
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

/** Milliseconds between two keys: more than the page waits between two tries to pass something on. */
const SLOWLY = { delay: 160 }

test('what is written in a field is never changed: a number with a point or a minus, and a word written in its middle', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;featureStats=none')
  for (const [path, name, numbers] of [['/stocks/QA30/valuation', 'Annual earnings per share growth', ['7.5', '-5']], ['/lab/new/money?step=rules', 'Exact value (%)', ['1.5', '2.05', '-5']]] as const) {
    await page.goto(path)
    await hydrated(page)
    for (const number of numbers) {
      const field = page.getByRole('spinbutton', { name }).filter({ visible: true }).first()
      await field.fill('')
      // Nothing of it is passed on again: each key is heard once.
      await field.evaluate((one) => { one.dataset.heard = ''; one.oninput = () => { one.dataset.heard += '.' } })
      await field.pressSequentially(number, SLOWLY)
      await page.waitForTimeout(300)
      expect(await field.inputValue(), `${path}: ${number}`).toBe(number)
      expect(await field.getAttribute('data-heard')).toBe('.'.repeat(number.length))
    }
  }
  await page.goto('/lab/features/sets')
  await hydrated(page)
  const search = page.getByRole('searchbox', { name: 'Search sets' })
  await search.pressSequentially('acd', SLOWLY)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('bX', SLOWLY)
  await expect(search).toHaveValue('abXcd')
})

test('on a page that answers a choice is heard once, also when it is pressed again', async ({ page }) => {
  await page.goto('/')
  await hydrated(page)
  const forest = page.getByRole('radio', { name: 'Random forest' })
  await forest.evaluate((one) => { one.dataset.heard = ''; one.addEventListener('change', () => { one.dataset.heard += '.' }) })
  for (let times = 0; times < 2; times++) {
    await forest.locator('..').click()
    await page.waitForTimeout(300)
    await expect(forest).toBeChecked()
    await expect(forest).toHaveAttribute('data-heard', '.')
  }
})

test('a field that another script puts on the page, as the sign-in does, is left alone', async ({ page }) => {
  await page.goto('/faq')
  await hydrated(page)
  const field = page.locator('#of-another')
  await page.evaluate(() => {
    const one = document.createElement('input')
    one.id = 'of-another'
    one.addEventListener('input', () => { one.dataset.heard = String(Number(one.dataset.heard ?? 0) + 1) })
    document.querySelector('main')!.prepend(one)
  })
  await field.pressSequentially('acd', SLOWLY)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('bX', SLOWLY)
  await page.waitForTimeout(300)
  await expect(field).toHaveValue('abXcd')
  await expect(field).toHaveAttribute('data-heard', '5')
})

test('what is written before the page answers is heard once it does, and the writing goes on undisturbed', async ({ page, baseURL }) => {
  await lab(page, baseURL!, 'plan=internal;featureStats=none')
  const search = page.getByRole('searchbox', { name: 'Search sets' })
  let come = await withoutScripts(page, '/lab/features/sets')
  await search.pressSequentially('Liqty', SLOWLY)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  come()
  await expect(page).toHaveURL(/[?&]q=Liqty/, { timeout: 15_000 })
  await page.keyboard.type('uidi', SLOWLY)
  await expect(search).toHaveValue('Liquidity')
  await expect(page).toHaveURL(/[?&]q=Liquidity/)
  await page.unrouteAll({ behavior: 'ignoreErrors' })

  // The page comes between two keys.
  come = await withoutScripts(page, '/lab/features/sets')
  await search.pressSequentially('Li', SLOWLY)
  come()
  await page.keyboard.type('quidity', SLOWLY)
  await expect(search).toHaveValue('Liquidity')
  await expect(page).toHaveURL(/[?&]q=Liquidity/, { timeout: 15_000 })
  await page.unrouteAll({ behavior: 'ignoreErrors' })

  come = await withoutScripts(page, '/stocks/QA30/valuation')
  const growth = page.getByRole('spinbutton', { name: 'Annual earnings per share growth' }).filter({ visible: true }).first()
  await growth.pressSequentially('7.', SLOWLY)
  come()
  await hydrated(page)
  await page.waitForTimeout(300)
  await page.keyboard.type('5')
  expect(await growth.inputValue()).toBe('7.5')
})

test('an early key does not take the reader back to where it was pressed', async ({ page }) => {
  const at = () => page.evaluate(() => [document.activeElement?.outerHTML.slice(0, 120), Math.round(window.scrollY)])
  const come = await withoutScripts(page, '/countries'), population = choice(page, 'Population')
  await population.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }))
  const before = await at()
  come()
  await hydrated(page)
  await page.waitForTimeout(300)
  expect(await at()).toEqual(before)
})

test('a button that has become another one since it was pressed is not pressed', async ({ page }) => {
  const mark: readonly ((one: HTMLElement) => void)[] = [
    (one) => { one.setAttribute('aria-label', 'Remove') },
    // Once the site's listener has the press, and before it passes it on.
    (one) => { const wait = setInterval(() => { if (!Array.isArray(window.__early)) { one.dataset.inPerson = ''; clearInterval(wait) } }) },
  ]
  for (const change of mark) {
    const come = await withoutScripts(page, '/screener')
    const one = await today(page).elementHandle()
    await one!.click()
    await one!.evaluate(change)
    come()
    await hydrated(page)
    await page.waitForTimeout(300)
    expect(await one!.getAttribute('aria-expanded')).toBe('false')
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  }
})
