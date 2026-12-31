import { expect, test, type Page } from '@playwright/test'
import { DRAWN } from './fixtures/late-room'

/** A tab brings its own code when the reader is about to open it, and a page that is being read leaves the processor alone. */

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
  await expect(async () => {
    const before = await asked()
    await page.waitForTimeout(500)
    expect(await asked() - before).toBeLessThanOrEqual(1)
  }).toPass({ timeout: 10_000 })
  expect(await page.evaluate(() => document.getAnimations().filter((one) => one.effect!.getComputedTiming().iterations === Infinity && one.playState === 'running' && (one.effect as KeyframeEffect).target instanceof SVGElement).length)).toBe(0)
  await expect(page.locator('[data-orbit-halo]').filter({ visible: true })).toHaveCount(1)
  // And it moves again when the reader scrolls, over more than one frame.
  await page.mouse.move(600, 500)
  const still = await asked()
  await page.mouse.wheel(0, 700)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400)
  expect(await asked() - still).toBeGreaterThan(5)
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
