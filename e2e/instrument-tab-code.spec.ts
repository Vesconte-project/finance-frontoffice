import { expect, test, type Page } from './fixtures/test'
import { DRAWN } from './fixtures/late-room'
import { signInComes } from './fixtures/sign-in'

/** A tab brings its own code when the reader is about to open it, and a page that is being read leaves the processor alone. */

/** A title of the Curve tab of a bond, and of no other. */
const CURVE = 'Break-even yield rise'
/** Every tab of each kind. Which of them have styles of their own is up to how the build packs them. */
const PAGES = [
  '/countries/qa-north', '/countries/qa-north/companies', '/countries/qa-north/property', '/countries/qa-north/cost-of-living', '/countries/qa-north/calendar',
  '/yields/qa-land', '/yields/qa-land/curve', '/yields/qa-land/stocks',
  '/central-banks/qa-reserve', '/central-banks/qa-reserve/rate-changes', '/central-banks/qa-reserve/path',
  '/currencies/qa-mark', '/currencies/qa-mark/rates',
  '/commodities/qa-oil', '/commodities/qa-corn/supply-demand', '/commodities/qa-oil/companies', '/commodities/qa-oil/economy',
  '/indices/qa-followed', '/indices/qa-followed/members',
  '/crypto/qa-bit', '/crypto/qa-bit/funds-companies',
  '/credit/qa-bonds', '/credit/qa-bonds/refinancing',
  '/economy/qa-prices', '/economy/qa-year/releases', '/economy/qa-jobs/expected',
  '/stocks/QAFLC', '/stocks/QAFLC/holdings', '/stocks/QAFLC/exposure', '/stocks/QAFLC/income',
]
const row = (page: Page, name: string) => page.getByRole('navigation', { name: `${name} pages` })
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
/** The script files asked for from now on. */
function scriptsOf(page: Page) {
  const seen: string[] = []
  page.on('request', (request) => { if (request.resourceType() === 'script' && request.url().includes('/_next/')) seen.push(request.url()) })
  return seen
}
/** Those of them that draw a block, by its title: other files come too, for the links of the page. */
const drawing = async (page: Page, files: readonly string[], title: string) => (await Promise.all(files.map(async (url) => ((await (await page.request.get(url)).text()).includes(title) ? [url] : [])))).flat()
/** Opened and at rest: nothing is on its way. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
}

for (const width of [1440, 360]) for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`a tab reached by keyboard is fetched before it is opened, and opens in its place, ${width} wide, motion ${reducedMotion}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error' && message.location().url.includes('localhost')) errors.push(message.text()) })
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width, height: 800 })
    await open(page, '/countries/qa-north/companies')
    const scripts = scriptsOf(page), tabs = row(page, 'Qa North')
    await tabs.getByRole('link', { name: 'Cost of living' }).focus()
    await page.keyboard.press('Tab')
    const calendar = tabs.getByRole('link', { name: 'Calendar' })
    await expect(calendar).toBeFocused()
    await expect.poll(async () => (await drawing(page, scripts, 'Largest daily moves')).length, 'its code').toBe(1)
    await page.waitForLoadState('networkidle')
    const before = scripts.length, bar = (await tabs.boundingBox())!.y
    await page.keyboard.press('Enter')
    await page.waitForURL(/\/countries\/qa-north\/calendar$/, DRAWN)
    await expect(chapter(page, 'days').getByRole('heading', { name: 'Largest daily moves' })).toBeVisible()
    await expect(calendar).toBeFocused()
    await expect(calendar).toHaveAttribute('aria-current', 'page')
    expect(await drawing(page, scripts.slice(before), 'Largest daily moves'), 'it is not sent twice').toEqual([])
    expect((await tabs.boundingBox())!.y, 'the row stands where it was').toBe(bar)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
}

test('a tab under the pointer is fetched once, and one that was opened is not fetched again', async ({ page }) => {
  await open(page, '/yields/qa-land')
  const scripts = scriptsOf(page), tabs = row(page, 'Qa Land government bond yields'), curve = tabs.getByRole('link', { name: 'Curve', exact: true })
  await curve.hover()
  await expect.poll(async () => (await drawing(page, scripts, 'All maturities')).length).toBe(1)
  await page.waitForLoadState('networkidle')
  const before = scripts.length
  await page.mouse.move(5, 700)
  await curve.click()
  await page.waitForURL(/\/yields\/qa-land\/curve$/, DRAWN)
  await expect(page.getByRole('heading', { name: 'All maturities' })).toBeVisible()
  await tabs.getByRole('link', { name: 'Overview', exact: true }).click()
  await page.waitForURL(/\/yields\/qa-land$/, DRAWN)
  await expect(chapter(page, 'study')).toBeVisible()
  for (const title of ['All maturities', '10-year, by country']) expect(await drawing(page, scripts.slice(before), title), title).toEqual([])
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } })
  test('the next tab is fetched while the finger is still moving', async ({ page }) => {
    await open(page, '/countries/qa-north')
    const scripts = scriptsOf(page), touch = await page.context().newCDPSession(page)
    // On a heading, because a chart keeps its own gestures.
    const heading = chapter(page, 'connected').getByRole('heading', { name: 'Connected to' })
    await heading.scrollIntoViewIfNeeded()
    const y = (await heading.boundingBox())!.y + 8
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 280, y }] })
    for (const x of [260, 230, 200, 180]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    await expect.poll(() => scripts.length).toBeGreaterThan(0)
    expect(page.url()).toMatch(/\/countries\/qa-north$/)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  })
})

test('the first tab is in the page that the server sends, which asks for its code beside the rest', async ({ page }) => {
  const sent = await (await page.request.get('/countries/egypt')).text()
  expect(sent).toContain('data-research-chapter="study"')
  expect(sent.match(/<link rel="preload" href="\/_next\/static\/[^"]+\.js" as="script"/g)?.length ?? 0).toBeGreaterThan(0)
})

test('the styles of the opened tab are named with the first bytes, so that the tab does not wait for them', async ({ page }) => {
  for (const path of PAGES) {
    // The first answer after a start of the server can still be fetching the code.
    await page.request.get(path)
    const sent = await (await page.request.get(path)).text()
    // React's own order to show a part of the page, with the styles it has to wait for first.
    const waits = [...sent.matchAll(/\$RR\("[^"]+","[^"]+",(\[.*?\])\)/g)].map(([, styles]) => styles).filter((styles) => styles !== '[]')
    expect(waits, path).toEqual([])
  }
})

test('a page that is being read asks for no frame, and nothing in a drawing moves for ever', async ({ page }) => {
  // Each frame is work for the browser, and React draws what the reader chose between them: on a slow machine the new address stood seconds behind.
  await page.addInitScript(() => {
    const kept = window as unknown as { asked: number }, ask = window.requestAnimationFrame.bind(window)
    kept.asked = 0
    window.requestAnimationFrame = (callback) => { kept.asked += 1; return ask(callback) }
  })
  await open(page, '/countries/qa-north')
  await expect(page.locator('html')).toHaveAttribute('data-scroll-runtime', 'smooth')
  // The picture behind the band has its own pace (country-page.spec.ts).
  await page.evaluate(() => { document.querySelector<HTMLElement>('[data-ticker-universe]')!.style.display = 'none' })
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked)
  const rests = () => expect(async () => {
    const before = await asked()
    await page.waitForTimeout(500)
    expect(await asked() - before).toBeLessThanOrEqual(1)
  }).toPass({ timeout: 10_000 })
  await rests()
  expect(await page.evaluate(() => document.getAnimations().filter((one) => one.effect!.getComputedTiming().iterations === Infinity && one.playState === 'running' && (one.effect as KeyframeEffect).target instanceof SVGElement).length)).toBe(0)
  await expect(page.locator('[data-orbit-halo]').filter({ visible: true })).toHaveCount(1)
  // And it moves again when the reader scrolls, over more than one frame.
  await page.mouse.move(600, 500)
  const still = await asked()
  await page.mouse.wheel(0, 700)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400)
  expect(await asked() - still).toBeGreaterThan(5)
  await rests()
  // The scenes of the homepage have a clock of their own, which leaves with them, and is there again for who comes back.
  const go = async (to: string) => {
    await page.evaluate((path) => (window as unknown as { next: { router: { push: (path: string) => void } } }).next.router.push(path), to)
    await page.waitForURL((url) => url.pathname === to, DRAWN)
  }
  for (let visit = 0; visit < 2; visit += 1) {
    await go('/')
    const before = await asked()
    await expect.poll(async () => await asked() - before, 'the clock of the scenes').toBeGreaterThan(30)
    await go('/faq')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await rests()
  }
})

// A file can still be asked for as a test ends.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }))

/** Keeps the file that has a text in it, that of the Curve tab, from coming while `blocked`, and counts how often it is asked for. */
async function withoutCurve(page: Page, text = CURVE) {
  const file = { blocked: true, asked: 0 }
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    // A connection that is used again can have been closed by the server: only that is tried once more.
    const answer = await route.fetch({ maxRetries: 2 })
    if (!(await answer.text()).includes(text)) return route.fulfill({ response: answer })
    file.asked += 1
    return file.blocked ? route.abort() : route.fulfill({ response: answer })
  })
  return file
}
const failed = (page: Page) => page.getByRole('heading', { name: 'This page didn’t load' })

test('a tab whose code does not come says so in its place, and comes when it is tried again', async ({ page }) => {
  const file = await withoutCurve(page), tabs = row(page, 'Qa Land government bond yields')
  await open(page, '/yields/qa-land')
  await tabs.getByRole('link', { name: 'Curve' }).click()
  await expect(failed(page)).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('[data-instrument-band] [data-instrument-value]')).toBeVisible()
  await expect(tabs.getByRole('link', { name: 'Curve' })).toHaveAttribute('aria-current', 'page')
  // Another tab is not kept from the reader.
  await tabs.getByRole('link', { name: 'Overview' }).click()
  await expect(failed(page)).toHaveCount(0)
  await expect(chapter(page, 'study')).toBeVisible()
  await tabs.getByRole('link', { name: 'Curve' }).click()
  await expect(failed(page)).toBeVisible({ timeout: 15_000 })
  file.blocked = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(CURVE).filter({ visible: true }).first()).toBeVisible(DRAWN)
  await expect(failed(page)).toHaveCount(0)
})

test('a page opened on a tab whose code does not come keeps what the server sent, and answers once it comes', async ({ page }) => {
  const file = await withoutCurve(page)
  await page.goto('/yields/qa-land/curve')
  const drawn = page.getByText(CURVE).filter({ visible: true }).first()
  await expect.poll(() => file.asked, { message: 'asked for again', timeout: 15_000 }).toBeGreaterThan(3)
  await expect(drawn).toBeVisible()
  await expect(failed(page)).toHaveCount(0)
  file.blocked = false
  // It answers: the slider has another date once it is pressed.
  const slider = page.getByRole('slider').filter({ visible: true }).first(), day = await slider.getAttribute('aria-valuetext')
  await expect(async () => {
    await slider.press('ArrowLeft', { timeout: 1_000 })
    expect(await slider.getAttribute('aria-valuetext')).not.toBe(day)
  }).toPass({ timeout: 20_000 })
  await expect(failed(page)).toHaveCount(0)
})

test('a page opened on a tab whose code does not come says so once the reader asks for something else of it', async ({ page }) => {
  await signInComes(page)
  const file = await withoutCurve(page, 'Change in yields'), drawn = page.getByText('Change in yields').filter({ visible: true }).first()
  await page.goto('/yields/qa-land')
  await expect.poll(() => file.asked, { message: 'asked for again', timeout: 15_000 }).toBeGreaterThan(3)
  await expect(drawn).toBeVisible()
  // What the server sent is of another maturity.
  await page.locator('[data-instrument-band]').getByRole('button', { name: 'Maturity: 10-year' }).click()
  await page.getByRole('link', { name: '2-year', exact: true }).filter({ visible: true }).first().click()
  await expect(failed(page)).toBeVisible({ timeout: 15_000 })
  file.blocked = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(drawn).toBeVisible(DRAWN)
})

test('a page opened on a tab whose code does not come still opens its other tabs, and says so on the way back', async ({ page }) => {
  await signInComes(page)
  await withoutCurve(page)
  await page.goto('/yields/qa-land/curve')
  const tabs = row(page, 'Qa Land government bond yields')
  await tabs.getByRole('link', { name: 'Overview' }).click()
  await expect(chapter(page, 'study')).toBeVisible(DRAWN)
  await expect(failed(page)).toHaveCount(0)
  await tabs.getByRole('link', { name: 'Curve' }).click()
  await expect(failed(page)).toBeVisible({ timeout: 15_000 })
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the list of another date ${reducedMotion === 'reduce' ? 'is in its place at once with reduced motion' : 'slides to its new order'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await open(page, '/indices/qa-followed/members')
    const list = page.locator('[data-dated-bars]').first()
    await list.scrollIntoViewIfNeeded()
    const moving = (action: string) => list.evaluate((root, name) => {
      root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!.click()
      return new Promise<{ rows: number; bars: number; ms: number[] }>((done) => { requestAnimationFrame(() => {
        const all = [...root.querySelectorAll('[data-row], [data-bar]')].flatMap((node) => node.getAnimations().filter((one) => one.playState === 'running').map((one) => ({ bar: node.matches('[data-bar]'), ms: Number(one.effect!.getTiming().duration) })))
        done({ rows: all.filter(({ bar }) => !bar).length, bars: all.filter(({ bar }) => bar).length, ms: [...new Set(all.map(({ ms }) => ms))] })
      }) })
    }, action)
    const date = await list.getAttribute('data-dated-bars'), went = await moving('Earlier date')
    expect(await list.getAttribute('data-dated-bars')).not.toBe(date)
    if (reducedMotion === 'reduce') expect(went).toEqual({ rows: 0, bars: 0, ms: [] })
    else {
      expect(went.bars).toBeGreaterThan(0)
      expect(went.ms).toEqual([320])
    }
    await expect.poll(() => list.evaluate((root) => [...root.querySelectorAll('[data-row], [data-bar]')].flatMap((node) => node.getAnimations()).length)).toBe(0)
    // Each bar is as long as its figure says, on the scale of the longest.
    const [first, second] = await list.locator('[data-bar]').evaluateAll((bars) => bars.slice(0, 2).map((bar) => bar.getBoundingClientRect().width))
    expect(first).toBeGreaterThanOrEqual(second)
  })
}

/** Holds every script of the site until it is let go. */
async function withoutScripts(page: Page) {
  let go = () => {}
  const scripts = new Promise<void>((resolve) => { go = resolve })
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => { await scripts; await route.continue() })
  return () => go()
}

test('what is pressed and chosen before any script has come is done once the tab answers, and the same button pressed again counts once', async ({ page }) => {
  let come = await withoutScripts(page)
  await page.goto('/countries/qa-north', { waitUntil: 'commit' })
  const span = chapter(page, 'study').getByRole('radio', { name: '5Y', exact: true })
  await span.click()
  await expect(span).toHaveAttribute('aria-checked', 'false')
  come()
  await expect(span).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 })

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  come = await withoutScripts(page)
  await page.goto('/yields/qa-land/curve', { waitUntil: 'commit' })
  const slider = page.locator('input[type="range"]').filter({ visible: true }).first(), earlier = page.getByRole('button', { name: 'Earlier date' }).filter({ visible: true }).first(), last = Number(await slider.inputValue())
  for (let press = 0; press < 3; press += 1) await earlier.click()
  come()
  await expect(slider).toHaveValue(String(last - 1), { timeout: 15_000 })
  // Passed on once, and a press that is heard is not passed on again.
  await earlier.click()
  await expect(slider).toHaveValue(String(last - 2))
  await page.waitForTimeout(300)
  await expect(slider).toHaveValue(String(last - 2))
})

test('the keys pressed in a drawing and in a row of choices before any script has come count, each once', async ({ page }) => {
  let come = await withoutScripts(page)
  await page.goto('/credit/qa-debt/refinancing', { waitUntil: 'commit' })
  const chart = page.getByRole('slider', { name: 'Debt to repay by year' }).filter({ visible: true }).first()
  await chart.focus()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  come()
  await expect(chart).toHaveAttribute('aria-valuetext', /^Due in 2027, /, { timeout: 15_000 })
  await page.keyboard.press('ArrowRight')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Due in 2028, /)
  // Passed on once, and a key that is heard is not passed on again.
  await page.waitForTimeout(300)
  await expect(chart).toHaveAttribute('aria-valuetext', /^Due in 2028, /)

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  come = await withoutScripts(page)
  await page.goto('/countries/qa-north', { waitUntil: 'commit' })
  const spans = chapter(page, 'study').getByRole('radiogroup').filter({ has: page.getByRole('radio', { name: '5Y', exact: true }) }).first().getByRole('radio')
  await expect(spans.nth(2)).toBeVisible()
  const checked = () => spans.evaluateAll((all) => all.findIndex((one) => one.getAttribute('aria-checked') === 'true')), at = await checked(), count = await spans.count()
  await spans.nth(at).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  expect(await checked()).toBe(at)
  come()
  await expect(spans.nth((at - 2 + count) % count)).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 })
})

test('a slider moved before any script has come stays where it was put, and what it dates follows', async ({ page }) => {
  const come = await withoutScripts(page)
  await page.goto('/yields/qa-land/curve', { waitUntil: 'commit' })
  const slider = page.locator('input[type="range"]').filter({ visible: true }).first(), said = await slider.getAttribute('aria-valuetext'), put = String(Number(await slider.inputValue()) - 24)
  await slider.fill(put)
  come()
  await expect(slider).not.toHaveAttribute('aria-valuetext', said!, { timeout: 15_000 })
  await expect(slider).toHaveValue(put)
})

test('on a slow processor a choice made just after the page shows is not lost', async ({ page }) => {
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // Made in the page: an order from outside waits until the page has time for it, and that is what is measured here.
  await page.addInitScript(() => {
    const look = () => {
      const list = [...document.querySelectorAll<HTMLSelectElement>('[data-research-chapter="countries"] select')].find((one) => one.getClientRects().length)
      // The countries can come after the list itself.
      const iceland = list && [...list.options].find(({ text }) => text === 'Qa Iceland')
      if (!iceland) return void setTimeout(look, 10)
      setTimeout(() => {
        list.value = iceland.value
        for (const type of ['input', 'change']) list.dispatchEvent(new Event(type, { bubbles: true }))
      }, 200)
    }
    look()
  })
  for (let visit = 0; visit < 3; visit += 1) {
    await page.goto('/yields/qa-land')
    await expect(chapter(page, 'countries').getByRole('heading', { name: /minus Qa Iceland$/ }).filter({ visible: true }).first(), `visit ${visit}`).toBeVisible({ timeout: 15_000 })
  }
})
