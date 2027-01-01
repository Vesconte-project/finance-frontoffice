import { expect, test, type Page } from '@playwright/test'
import { countryPoints } from './fixtures/instrument-countries.mjs'
import { hydrated } from './fixtures/hydrated'
import { DRAWN, topsOf } from './fixtures/late-room'

/** The pages of countries on a backend's answers (e2e/fixtures/instrument-countries.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
const latest = (page: Page) => page.getByRole('list', { name: 'Latest figures' })
const percent = (slug: string, line: string) => `${Number(countryPoints(slug, line).at(-1)!.value).toFixed(1)}%`
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}

const PAGES = ['/countries/qa-north', '/countries/qa-north/calendar', '/countries/qa-north?figure=policy_rate', '/countries/qa-south', '/countries/qa-south?figure=government_debt', '/countries/qa-isle', '/countries/qa-north?currency=USD', '/countries/nigeria', '/countries/vietnam?currency=USD', '/countries', '/countries?columns=market', '/countries?columns=debt&with=qa-north.qa-south.qa-place-1.qa-isle'] as const
for (const width of [1440, 390, 360]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page fits, stands still and says nothing went wrong, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      const kept = window as unknown as { moved: number }
      kept.moved = 0
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const path of PAGES) {
      expect((await page.goto(path))!.status(), path).toBe(200)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      if (path.startsWith('/countries/')) expect(await waiting(page).count(), path).toBeGreaterThan(0)
      else await expect(waiting(page), path).toHaveCount(0)
      await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(path === '/countries/qa-isle' ? 1 : 0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
      if (path.startsWith('/countries?') || path === '/countries') {
        // Nothing of a panel runs past its padding, nor an option past its control.
        expect(await page.evaluate(() => [...document.querySelectorAll('[data-research-chapter="table"] :is(table, [role="radiogroup"], [role="group"])')].flatMap((node) => {
          const edge = node.getBoundingClientRect().right
          return [...node.querySelectorAll('td, th, li, p, button')].filter((inside) => inside.getBoundingClientRect().right > edge + 1).map((inside) => `${inside.tagName} ${inside.textContent}`)
        })), path).toEqual([])
      }
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('a figure of the list is drawn, and the band and the address say it', async ({ page }) => {
  await page.goto('/countries/qa-north')
  await expect(page.getByRole('heading', { name: 'Economic output' })).toBeVisible()
  await expect(band(page).locator('time').first()).toHaveText('2025')
  await latest(page).getByRole('link', { name: /^Inflation/ }).click()
  await page.waitForURL(/\/countries\/qa-north\?figure=inflation$/, DRAWN)
  await expect(chapter(page, 'study').getByRole('heading', { name: 'Inflation' })).toBeVisible()
  await expect(band(page).locator('[data-instrument-value]')).toContainText(percent('qa-north', 'inflation'))
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
  await expect(latest(page).getByRole('link', { name: /^Inflation/ })).toHaveAttribute('aria-current', 'true')
  await page.goto('/countries/qa-north?figure=government_debt')
  await expect(band(page).locator('time').first()).toHaveText('Q2 2026')
})

// The same letters are a little wider or narrower on another machine, and a line then takes a second row: 0.1 px a letter moved this page by 14 px.
for (const [width, height, letters] of [[1440, 900, 0], [1440, 900, 0.1], [1024, 900, 0], [1024, 900, -0.1], [768, 900, 0], [700, 900, 0], [390, 700, 0], [360, 700, 0], [320, 700, 0], [320, 700, -0.1]] as const) test(`figures that come late move no chapter under them, ${width} wide${letters ? `, letters ${letters} px wider` : ''}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  if (letters) await page.addInitScript((wider) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`* { letter-spacing: ${wider}px !important }`)
    document.adoptedStyleSheets = [sheet]
  }, letters)
  await page.goto('/countries/qa-tardy-figures?figure=inflation', { waitUntil: 'commit' })
  // From the top of the first chapter: the band over it has words of its own to wait for.
  const ids = ['study', 'sectors', 'stock-market', 'market-map'], before = await topsOf(page, ids, true, 'study'), after = await topsOf(page, ids, false)
  for (const [at, id] of ids.entries()) expect(Math.abs((after[at] - after[0]) - (before[at] - before[0])), `${id}: ${before} ${after}`).toBeLessThanOrEqual(12)
})

for (const width of [1024, 1110, 1200]) test(`a chosen figure that comes late gives the band no second line, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries/qa-tardy-figures?figure=inflation', { waitUntil: 'commit' })
  const band = page.locator('[data-instrument-band]').filter({ visible: true }), high = async () => (await band.boundingBox())!.height
  await topsOf(page, ['study'], true, 'study')
  await expect(band.locator('[data-instrument-value]')).toHaveCount(0)
  const waits = await high()
  await expect(band.locator('[data-instrument-value]')).toBeVisible({ timeout: 15_000 })
  expect(Math.abs((await high()) - waits)).toBeLessThanOrEqual(1)
})

for (const width of [1440, 1024, 768, 390, 360, 320]) test(`a list with a figure that few countries have keeps its place too, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries/qa-tardy-bonds?figure=inflation', { waitUntil: 'commit' })
  const [from, to] = await topsOf(page, ['study', 'sectors'], true, 'study'), [start, end] = await topsOf(page, ['study', 'sectors'], false)
  expect(Math.abs((end - start) - (to - from)), `${to - from} ${end - start}`).toBeLessThanOrEqual(8)
  await expect(latest(page).getByRole('listitem')).toHaveCount(12)
})

for (const width of [1440, 1024, 768, 390, 360]) test(`a country with few figures whose chart comes late too has no blank in its list, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries/qa-tardy-few', { waitUntil: 'commit' })
  const ids = ['study', 'sectors'], card = chapter(page, 'study').locator('[data-chapter-aside]'), chart = chapter(page, 'study').getByRole('slider')
  const waits = await topsOf(page, ids, true, 'study')
  await expect(chart).toBeVisible({ timeout: 15_000 })
  await expect(card.locator('[aria-busy="true"]').filter({ visible: true }), 'the list comes after the chart').toHaveCount(1)
  const drawn = await topsOf(page, ids, true, 'study'), came = await topsOf(page, ids, false, 'study')
  expect(Math.abs((came[1] - came[0]) - (drawn[1] - drawn[0])), `${drawn} ${came}`).toBeLessThanOrEqual(8)
  // Beside the chart nothing under them moves at all.
  if (width >= 1024) expect(Math.abs((came[1] - came[0]) - (waits[1] - waits[0])), `${waits} ${came}`).toBeLessThanOrEqual(8)
  const rows = latest(page).filter({ visible: true }).getByRole('listitem')
  await expect(rows).toHaveCount(4)
  for (const blank of await rows.evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height - row.firstElementChild!.getBoundingClientRect().height))) expect(blank).toBeLessThanOrEqual(3)
})

test('figures that are here with the page are in it, with no place that waits', async ({ page }) => {
  const sent = await (await page.request.get('/countries/egypt')).text(), body = sent.slice(0, sent.indexOf('data-research-chapter="connected"'))
  expect(body).toContain('data-research-chapter="sectors"')
  /** The chapter alone: up to the next one, or to where what is sent after it begins. */
  const chapterOf = (id: string) => { const [, own] = body.slice(body.lastIndexOf(`data-research-chapter="${id}"`)).split(/data-research-chapter=|<template id="P:/); return own }
  // A place that waits is a template with the block sent after the page: a slow browser draws it, and then moves.
  for (const id of ['study', 'falls', 'returns', 'sectors']) expect(chapterOf(id), id).not.toMatch(/<template id="B:|aria-busy="true"/)
})

test('the picture behind the page waits while the page has something to do, and never stops', async ({ page }) => {
  // A view that is chosen is drawn between frames: a picture that takes every frame holds it back for seconds on a slow machine.
  await page.addInitScript(() => {
    const kept = window as unknown as { drawn: number; idle: IdleRequestCallback[]; free: boolean }, asked = window.requestIdleCallback.bind(window), clear = CanvasRenderingContext2D.prototype.clearRect
    Object.assign(kept, { drawn: 0, idle: [], free: false })
    window.requestIdleCallback = (callback, options) => {
      if (kept.free) return asked(callback, options)
      if (options?.timeout) setTimeout(() => callback({ didTimeout: true, timeRemaining: () => 0 }), options.timeout)
      return kept.idle.push(callback)
    }
    CanvasRenderingContext2D.prototype.clearRect = function (...place) { if (this.canvas instanceof HTMLCanvasElement && this.canvas.matches('[data-ticker-universe]')) kept.drawn += 1; clear.apply(this, place) }
  })
  await page.goto('/countries/qa-north')
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn)
  await expect.poll(drawn).toBeGreaterThan(0)
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  const before = await drawn()
  await page.waitForTimeout(1500)
  const kept = await drawn() - before
  expect(kept, 'it is alive, and its height is that of the band').toBeGreaterThan(0)
  expect(kept, 'and leaves the frames to the page').toBeLessThanOrEqual(20)
  await page.evaluate(() => { const kept = window as unknown as { idle: IdleRequestCallback[]; free: boolean }; kept.free = true; for (const callback of kept.idle.splice(0)) callback({ didTimeout: false, timeRemaining: () => 10 }) })
  await expect.poll(async () => await drawn() - before).toBeGreaterThan(40)
})

test('a tab opened on a figure has it in the band, and one whose figure did not come keeps no empty place', async ({ page }) => {
  const rooms = band(page).locator('[aria-hidden="true"][style*="inline-size"]')
  for (const tab of ['companies', 'calendar']) {
    await page.goto(`/countries/qa-north/${tab}?figure=policy_rate`)
    await expect(band(page).locator('[data-instrument-value]'), tab).toContainText('%')
    await expect(band(page).getByText('Set by the central bank'), tab).toBeVisible()
    await expect(rooms, tab).toHaveCount(0)
  }
  for (const [path, line] of [['/countries/qa-down?figure=policy_rate', 'Country'], ['/countries/qa-limit', 'Country'], ['/yields/qa-limit', 'Government bonds'], ['/economy/qa-down', 'Indicator']] as const) {
    await page.goto(path)
    await expect(band(page).getByText(line, { exact: true }), path).toBeVisible()
    await expect(rooms, path).toHaveCount(0)
    await expect(band(page).locator('[data-instrument-value]'), path).toHaveCount(0)
  }
})

test('a late figure keeps its period, one that is not there says so, and never a zero', async ({ page }) => {
  await page.goto('/countries/qa-south')
  await expect(latest(page).getByRole('link', { name: /^Inflation/ })).toContainText('Q3 2025')
  await page.goto('/countries/qa-south?figure=government_debt')
  await page.goto('/countries/qa-isle')
  await expect(page.getByText('No figures for Qa Isle')).toBeVisible()
  await expect(band(page).locator('[data-being-built-badge]')).toHaveCount(1)
  await expect(chapter(page, 'connected').getByText('QQI')).toBeVisible()
  await page.getByRole('link', { name: 'See all countries' }).click()
  await expect(page).toHaveURL(/\/countries$/)
})

test('columns are asked for one set at a time, and countries compared stay', async ({ page }) => {
  await page.goto('/countries')
  const table = chapter(page, 'table')
  await table.getByRole('button', { name: /^Show all/ }).click()
  await table.getByRole('checkbox', { name: 'Compare Qa North' }).check()
  await table.getByRole('checkbox', { name: 'Compare Qa South' }).check()
  await expect(page).toHaveURL(/\?with=qa-north\.qa-south$/)
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Qa South')
  await table.getByRole('radio', { name: 'Debt' }).click()
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Government debt, Q2 2026')
  await expect(page).toHaveURL(/\?with=qa-north\.qa-south&columns=debt$/)
  await page.reload()
  await expect(table.getByRole('group', { name: /^Compared/ })).toContainText('Government debt, Q2 2026')
  await expect(table.getByRole('group', { name: /^Compared/ }).getByRole('button', { name: 'No source' }).first()).toBeVisible()
})

test('countries and columns chosen right after one another are both kept', async ({ page }) => {
  const table = chapter(page, 'table'), compared = table.getByRole('group', { name: /^Compared/ })
  const both = async () => {
    await expect(compared).toContainText('Government debt, Q2 2026')
    await expect(compared).toContainText('Qa South')
    await expect(page).toHaveURL((url) => url.searchParams.get('with') === 'qa-north.qa-south' && url.searchParams.get('columns') === 'debt')
  }
  await page.goto('/countries?with=qa-north')
  await table.getByRole('button', { name: /^Show all/ }).click()
  // The columns, before the page has drawn the address of the country.
  const south = await table.getByRole('checkbox', { name: 'Compare Qa South' }).elementHandle(), columns = await debt(page).elementHandle()
  await page.evaluate(([first, then]) => { (first as HTMLElement).click(); (then as HTMLElement).click() }, [south, columns])
  await both()

  // The country, while the columns are on their way.
  await page.goto('/countries?with=qa-north')
  await table.getByRole('button', { name: /^Show all/ }).click()
  const send = await hold(page, 'columns', 'debt', () => debt(page).click())
  await table.getByRole('checkbox', { name: 'Compare Qa South' }).check()
  await expect(compared).toContainText('Qa South')
  send()
  await both()
})

/** Holds the answer to one choice until it is let go. */
async function hold(page: Page, name: string, value: string, choose: () => Promise<unknown>) {
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve }), of = (url: URL) => url.searchParams.get(name) === value
  await page.route(of, async (route) => { await held; await route.continue().catch(() => undefined) })
  const asked = page.waitForRequest((request) => of(new URL(request.url())))
  await choose()
  await asked
  return () => send()
}
const debt = (page: Page) => chapter(page, 'table').getByRole('radio', { name: 'Debt' })

test('two choices of different blocks are both kept while the first is on its way', async ({ page }) => {
  const vertical = page.getByRole('combobox', { name: 'Vertical' }).filter({ visible: true })
  const columns = () => debt(page).click(), figure = () => vertical.selectOption({ label: 'Unemployment' })
  for (const [name, value, first, then] of [['columns', 'debt', columns, figure], ['y', 'unemployment', figure, columns]] as const) {
    await page.goto('/countries')
    const send = await hold(page, name, value, first)
    await then()
    send()
    await expect(page, name).toHaveURL((url) => url.searchParams.get('columns') === 'debt' && url.searchParams.get('y') === 'unemployment')
    await expect(debt(page), name).toBeChecked()
    await expect(vertical, name).toHaveValue('unemployment')
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  }
})

test('a choice of a list made before the page answers is taken once it does', async ({ page }) => {
  const vertical = page.getByRole('combobox', { name: 'Vertical' }).filter({ visible: true }), region = chapter(page, 'table').getByRole('combobox', { name: 'Region' })
  const hungary = chapter(page, 'table').getByRole('link', { name: 'Qa Hungary' })
  // The scripts of the page come only once both are chosen: one is kept in the address, the other by its block.
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve })
  await page.route(/\/_next\/static\/.*\.js/, async (route) => { await held; await route.continue().catch(() => undefined) })
  await page.goto('/countries?columns=market', { waitUntil: 'commit' })
  await vertical.selectOption({ label: 'Unemployment' })
  await region.selectOption('Asia Pacific')
  await expect(hungary, 'nothing answers yet').toBeVisible()
  await expect(page).toHaveURL(/\?columns=market$/)
  send()
  await expect(page).toHaveURL(/\?columns=market&y=unemployment$/, { timeout: 15_000 })
  await expect(hungary, 'of another region').toHaveCount(0)
  await hydrated(page)
  await expect(vertical).toHaveValue('unemployment')
  await expect(region).toHaveValue('Asia Pacific')
})

test('a list of a page that the reader comes back to stands as its block, whatever was chosen in it before', async ({ page }) => {
  const region = chapter(page, 'table').getByRole('combobox', { name: 'Region' }), hungary = chapter(page, 'table').getByRole('link', { name: 'Qa Hungary' })
  await page.goto('/countries?columns=market')
  await hydrated(page)
  await region.selectOption('Asia Pacific')
  await expect(hungary).toHaveCount(0)
  await page.goto('/countries/qa-north')
  await page.goBack()
  await hydrated(page)
  await expect(region).toHaveValue('All')
  await expect(hungary).toBeVisible()
})

/** Requests for the page again, once it answers, as they are asked for. Each is held until the test lets it through or makes it fail; the page itself, asked for whole, always comes. */
async function requests(page: Page) {
  await hydrated(page)
  const asked: { query: URLSearchParams; pass: () => void; fail: () => void }[] = []
  await page.route((url) => url.pathname === '/countries', async (route) => {
    if (!route.request().headers().rsc) return route.continue()
    const pass = await new Promise<boolean>((resolve) => { asked.push({ query: new URL(route.request().url()).searchParams, pass: () => resolve(true), fail: () => resolve(false) }) })
    await (pass ? route.continue() : route.abort()).catch(() => undefined)
  })
  return { asked, nth: async (count: number) => { await expect.poll(() => asked.length).toBe(count); return asked[count - 1] } }
}
const vertical = (page: Page) => page.getByRole('combobox', { name: 'Vertical' }).filter({ visible: true })
const inAddress = (page: Page, wanted: Record<string, string>) => expect(page).toHaveURL((url) => Object.entries(wanted).every(([name, value]) => url.searchParams.get(name) === value))

for (const width of [1440, 390, 360]) for (const moment of ['before the country is ticked', 'after the country is ticked'] as const) test(`a country stays when the request for other columns fails ${moment}, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries?with=qa-north')
  const table = chapter(page, 'table'), { nth } = await requests(page)
  await table.getByRole('button', { name: /^Show all/ }).click()
  const south = table.getByRole('checkbox', { name: 'Compare Qa South' })
  await expect(south).toBeVisible()
  await debt(page).click()
  const columns = await nth(1)
  if (moment === 'after the country is ticked') await south.check()
  else {
    // The browser asks for the whole page, and the old one is still here to be pressed: by itself, as an unfinished page holds the actions of a test.
    await page.route((url) => url.pathname === '/countries', async (route) => { if (route.request().isNavigationRequest()) await new Promise((resolve) => setTimeout(resolve, 600)); await route.fallback() })
    await south.evaluate((box: HTMLInputElement) => window.addEventListener('beforeunload', () => setTimeout(() => { box.click(); sessionStorage.setItem('test:ticked', String(box.checked)) }, 100)))
  }
  columns.fail()
  await inAddress(page, { with: 'qa-north.qa-south', columns: 'debt' })
  if (moment === 'before the country is ticked') expect(await page.evaluate(() => sessionStorage.getItem('test:ticked'))).toBe('true')
  const compared = table.getByRole('group', { name: /^Compared/ })
  await expect(compared).toContainText('Government debt, Q2 2026')
  await expect(compared).toContainText('Qa South')
})

for (const width of [1440, 390, 360]) for (const [first, then] of [['pass', 'pass'], ['pass', 'fail'], ['fail', 'pass']] as const) test(`one request at a time: a choice made meanwhile waits, and both stay when the first will ${first} and the second ${then}, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries')
  const { asked, nth } = await requests(page)
  await debt(page).click()
  const columns = await nth(1)
  await vertical(page).selectOption({ label: 'Unemployment' })
  await expect(vertical(page), 'what was chosen shows at once').toHaveValue('unemployment')
  await expect(debt(page)).toBeChecked()
  await page.waitForTimeout(300)
  expect(asked, 'the second waits').toHaveLength(1)
  columns[first]()
  // A request that fails opens its address as a whole page, which then asks for the rest in the same way.
  if (first === 'pass') {
    const figure = await nth(2)
    expect(figure.query.get('columns')).toBe('debt')
    expect(figure.query.get('y')).toBe('unemployment')
    figure[then]()
  }
  await inAddress(page, { columns: 'debt', y: 'unemployment' })
  await expect(debt(page)).toBeChecked()
  await expect(vertical(page)).toHaveValue('unemployment')
  await page.waitForTimeout(300)
  const count = first === 'pass' ? 2 : 1
  expect(asked).toHaveLength(count)
  // And the page answers to the next choice.
  await vertical(page).selectOption({ label: 'Inflation' })
  ;(await nth(count + 1)).pass()
  await inAddress(page, { columns: 'debt', y: 'inflation' })
})

test('the currency takes its turn too: an old request that fails late does not erase it', async ({ page }) => {
  await page.goto('/countries')
  const { asked, nth } = await requests(page)
  await debt(page).click()
  const columns = await nth(1)
  await page.getByRole('button', { name: 'Currency: USD' }).filter({ visible: true }).click()
  await page.getByRole('dialog', { name: 'Currency' }).locator('[data-currency-option="EUR"]').click()
  await page.waitForTimeout(300)
  expect(asked).toHaveLength(1)
  columns.fail()
  await inAddress(page, { columns: 'debt', currency: 'EUR' })
  await expect(page.getByRole('button', { name: 'Currency: EUR' }).filter({ visible: true })).toBeVisible()
  await expect(debt(page)).toBeChecked()
})

test('a reader who left while columns were on their way comes back to a page that answers', async ({ page }) => {
  await page.goto('/countries')
  const { nth } = await requests(page), table = chapter(page, 'table')
  await debt(page).click()
  await nth(1)
  await vertical(page).selectOption({ label: 'Unemployment' })
  // To a page where nothing takes turns, and so nothing sees that the reader has left.
  await page.locator('a[href="/pricing"]').filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/pricing$/)
  await expect(table).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/\/countries$/)
  await expect(debt(page)).not.toBeChecked()
  await expect(vertical(page)).not.toHaveValue('unemployment')
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await debt(page).click()
  await inAddress(page, { columns: 'debt' })
})

test('a choice that waited is not written into another address', async ({ page }) => {
  await page.goto('/countries?with=qa-north')
  const { nth } = await requests(page), table = chapter(page, 'table')
  await table.getByRole('button', { name: /^Show all/ }).click()
  await debt(page).click()
  await nth(1)
  await table.getByRole('checkbox', { name: 'Compare Qa South' }).check()
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  for (const address of ['/countries?with=qa-north', '/countries?with=qa-north&columns=debt']) {
    await page.goto(address)
    await expect(table.getByRole('group', { name: 'Columns' }).or(table.getByRole('radiogroup', { name: 'Columns' })).first()).toBeVisible()
    await page.waitForTimeout(300)
    await inAddress(page, { with: 'qa-north' })
  }
})

test('a country ticked while columns are on their way is not written into the page the reader goes back to', async ({ page }) => {
  await page.goto('/countries?with=qa-isle')
  const table = chapter(page, 'table')
  await table.getByRole('button', { name: /^Show all/ }).click()
  await expect(table.getByRole('checkbox', { name: 'Compare Qa South' })).toBeVisible()
  await page.evaluate(() => window.history.pushState(null, '', '/countries?with=qa-north'))
  await expect(table.getByRole('checkbox', { name: 'Compare Qa North' })).toBeChecked()
  const send = await hold(page, 'columns', 'debt', () => debt(page).click())
  await table.getByRole('checkbox', { name: 'Compare Qa South' }).check()
  await page.goBack({ waitUntil: 'commit' })
  await expect(page).toHaveURL(/\?with=qa-isle$/)
  send()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\?with=qa-isle$/)
  await expect(table.getByRole('checkbox', { name: 'Compare Qa South' })).not.toBeChecked()
})

test('the list keeps the focus of the reader who presses a figure', async ({ page }) => {
  await page.goto('/countries/qa-north')
  const link = latest(page).getByRole('link', { name: /^Policy rate/ })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(chapter(page, 'study').getByRole('heading', { name: 'Policy rate' })).toBeVisible()
  await expect(link).toBeFocused()
  await expect(link).toHaveAttribute('aria-current', 'true')
})

test('a country compared can be taken out where it is compared', async ({ page }) => {
  await page.goto('/countries?with=qa-north.qa-south.qa-place-1.qa-place-2')
  const table = chapter(page, 'table'), out = (name: string) => table.getByRole('button', { name: `Remove ${name}`, exact: true })
  await expect(table.getByRole('checkbox', { name: 'Compare Qa Place 18', exact: true })).toBeDisabled()
  await out('Qa South').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\?with=qa-north\.qa-place-1\.qa-place-2$/)
  await expect(out('Qa Place 1')).toBeFocused()
  await expect(table.getByRole('checkbox', { name: 'Compare Qa Place 18', exact: true })).toBeEnabled()
  await out('Qa Place 1').click()
  await out('Qa Place 2').click()
  await expect(page).toHaveURL(/\?with=qa-north$/)
  await expect(table.getByRole('group', { name: /^Compared/ })).toHaveCount(0)
})

test('two measures are chosen in the address', async ({ page }) => {
  await page.goto('/countries')
  const pair = chapter(page, 'two-measures')
  await expect(pair.getByRole('group', { name: 'Household debt and Government debt by country' })).toBeVisible()
  await pair.getByRole('combobox', { name: 'Vertical' }).selectOption({ label: 'Growth' })
  await expect(pair.getByRole('group', { name: 'Growth and Government debt by country' })).toBeVisible()
  await expect(page).toHaveURL(/\?y=growth$/)
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  await page.goto('/countries/qa-limit')
  await expect(page.getByText(/More pages like this open in about 4 minutes/)).toHaveCount(1)
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  for (const [slug, words] of [['qa-down', 'Qa Down didn’t load'], ['qa-broken', 'Qa Broken didn’t load'], ['qa-refused', 'Qa Refused']]) {
    await page.goto(`/countries/${slug}`)
    await expect(chapter(page, 'study').getByText(words).first(), slug).toBeVisible()
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }).first(), slug).toBeVisible()
  }
  await page.goto('/countries/qa-partial')
  for (const name of ['Latest figures', 'Output by sector', 'Connected to']) await expect(page.getByText(`${name} didn’t load`).filter({ visible: true })).toHaveCount(1)
  await expect(page.getByRole('slider', { name: 'Economic output' })).toBeVisible()
  expect((await page.goto('/countries/qa-nowhere'))!.status()).toBe(404)
})

test('figures that come after the band are said in it when they come, and one that never comes is said not to', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/countries/qa-slow', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Slow')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]').first()).toBeVisible()
  await expect(band(page).locator('time').first()).toHaveText('2025', { timeout: 15_000 })
  await page.goto('/countries/qa-stuck', { waitUntil: 'commit' })
  await expect(chapter(page, 'study').getByText('Qa Stuck didn’t load').first()).toBeVisible({ timeout: 20_000 })
})

test('the market of a country is read in the money of the address, and says what its change holds', async ({ page }) => {
  await page.goto('/countries/qa-north')
  const market = chapter(page, 'stock-market')
  await expect(market.getByRole('link', { name: 'Qa Prices' })).toHaveAttribute('href', '/indices/qa-prices')
  await expect(market.getByText(/without dividends/).filter({ visible: true }).first()).toBeVisible()
  await expect(market.getByText(/The change includes/)).toHaveCount(0)
  await page.goto('/countries/qa-north?currency=USD')
  await expect(market.getByText('The change includes that of the euro against the US dollar. The latest level is the published one, the ones before it are converted.').filter({ visible: true })).toHaveCount(1)
  await market.getByRole('radio', { name: '1Y' }).click()
  await expect(market.getByText(/in 1 year, without dividends, in US dollars/).filter({ visible: true }).first()).toBeVisible()
  await page.goto('/countries/vietnam?currency=USD')
  await expect(market.getByText('No rate in US dollars').filter({ visible: true })).toHaveCount(1)
  await market.getByRole('link', { name: 'See own currency' }).click()
  await expect(page).toHaveURL(/\/countries\/vietnam$/)
  await expect(market.getByRole('link', { name: 'Qa Prices' })).toBeVisible()
  await page.goto('/countries/nigeria')
  await expect(band(page).getByText('Qa Prices, without dividends')).toBeVisible()
  await expect(band(page).locator('[data-instrument-value]')).toContainText('10,408.70')
  await page.goto('/countries/nigeria?currency=USD')
  await expect(band(page).getByText(/without dividends, in US dollars/).first()).toBeVisible()
})

test('all markets: the map and the columns follow the money, and those with dividends stand apart', async ({ page }) => {
  await page.goto('/countries')
  const table = chapter(page, 'table'), map = page.getByRole('group', { name: 'Countries', exact: true })
  await expect(map.getByRole('link', { name: /^Qa Hungary: .*with dividends/ })).toBeVisible()
  await page.getByRole('radio', { name: '1W', exact: true }).click()
  await expect(map.getByRole('link', { name: /^Qa Vietnam: .*Change in 1 week no exchange rate/ })).toBeVisible()
  await table.getByRole('radio', { name: 'Market' }).click()
  await expect(page).toHaveURL(/\?columns=market$/)
  const apart = table.getByRole('table', { name: 'Stock markets, with dividends' }), without = table.getByRole('table', { name: 'Stock markets, without dividends' })
  await expect(apart.getByRole('link', { name: 'Qa Hungary' })).toBeVisible()
  await expect(without.getByRole('link', { name: 'Qa Hungary' })).toHaveCount(0)
  await expect(without.getByRole('row', { name: /Qa Vietnam/ })).toContainText('No exchange rate')
  await expect(without.getByRole('row', { name: /Qa Iceland/ })).toContainText('to Dec 21, 2026')
  await expect(table.getByRole('link', { name: 'Qa Isle' })).toBeVisible()
  const dollars = await apart.getByRole('row', { name: /Qa Hungary/ }).textContent()
  await page.goto('/countries?columns=market&currency=EUR')
  await expect(table.getByText(/^Changes in euros, to Dec 24, 2026/)).toBeVisible()
  expect(await apart.getByRole('row', { name: /Qa Hungary/ }).textContent()).not.toBe(dollars)
  await table.getByRole('combobox', { name: 'Region' }).selectOption('Asia Pacific')
  await expect(apart).toHaveCount(0)
  await table.getByRole('radio', { name: 'Economy' }).click()
  await expect(page).toHaveURL(/\/countries\?currency=EUR$/)
})

test('without JavaScript the pages have their figures', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  await page.goto('/countries/qa-north')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa North')
  await expect(band(page).locator('time').first()).toHaveText('2025')
  expect((await page.goto('/countries'))!.status()).toBe(200)
  await context.close()
})

test('the search opens a country, and says nothing waits before the page does', async ({ page }) => {
  await page.goto('/yields/qa-land')
  await page.getByRole('combobox').first().fill('qa north')
  const row = page.getByRole('option').filter({ hasText: 'Qa North' }).first()
  await expect(row).not.toContainText('Being built')
  await row.click()
  await expect(page).toHaveURL(/\/countries\/qa-north$/)
})

test('a finger reads a country of the map first, and opens it with the next tap', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), page = await context.newPage()
  await page.goto('/countries')
  const map = page.getByRole('group', { name: 'Countries', exact: true }), reading = map.locator('[data-chart-reading]'), of = (name: string) => map.getByRole('link', { name: new RegExp(`^${name}:`) })
  await of('Qa Vietnam').tap()
  await expect(reading).toContainText('No exchange rate')
  await expect(page).toHaveURL(/\/countries$/)
  await of('Qa Iceland').tap()
  await expect(reading).toContainText('Dec 21, 2026')
  await expect(page).toHaveURL(/\/countries$/)
  // No ball is smaller than a finger can find.
  for (const ball of await map.getByRole('link').all()) expect((await ball.boundingBox())!.width).toBeGreaterThanOrEqual(24)
  await of('Qa Iceland').tap()
  await expect(page).toHaveURL(/\/countries\/iceland$/)
  await context.close()
})

test('a pen reads first too, and a touch that became a scroll leaves the keys their reading', async ({ page }) => {
  await page.goto('/countries')
  const map = page.getByRole('group', { name: 'Countries', exact: true }), reading = map.locator('[data-chart-reading]'), of = (name: string) => map.getByRole('link', { name: new RegExp(`^${name}:`) })
  const touch = { pointerType: 'pen', bubbles: true, pointerId: 7 }
  for (const type of ['pointerover', 'pointerenter', 'pointerdown', 'click']) await of('Qa Iceland').dispatchEvent(type, touch)
  await expect(reading).toContainText('Dec 21, 2026')
  await expect(page).toHaveURL(/\/countries$/)
  await page.keyboard.press('Escape')
  await of('Qa Vietnam').dispatchEvent('pointerdown', { ...touch, pointerType: 'touch' })
  await of('Qa Vietnam').dispatchEvent('pointercancel', { ...touch, pointerType: 'touch' })
  await of('Qa Vietnam').focus()
  await expect(reading).toContainText('No exchange rate')
})

for (const width of [1440, 1024, 900, 768, 360]) test(`the band is as high from the first paint, whatever comes after it on a slow machine, ${width} wide`, async ({ page, context }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width, height: 900 })
  const slow = await context.newCDPSession(page)
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await slow.send('Network.enable')
  await slow.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 400_000, uploadThroughput: 200_000 })
  // Where the page under the band starts, each time it is another place, with what the band had by then.
  await page.addInitScript(() => {
    const seen: { top: number; had: string }[] = []
    Object.assign(window, { seen })
    const look = () => {
      const content = document.querySelector('[data-arrival-part="content"]'), top = content && Math.round(content.getBoundingClientRect().top)
      if (top !== null && top !== seen.at(-1)?.top) seen.push({ top, had: [...document.querySelectorAll('[data-instrument-band] [data-view-controls] > *')].map((one) => one.textContent).join(', ') })
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  // Its market comes long after the page, and says that there is a money to choose.
  await page.goto('/countries/vietnam', { waitUntil: 'commit' })
  await expect(band(page).locator('[data-view-controls="1"]')).toHaveCount(1, { timeout: 30_000 })
  await expect(band(page).locator('[data-view-controls="2"]')).toHaveCount(1, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  const seen = await page.evaluate(() => (window as unknown as { seen: { top: number; had: string }[] }).seen)
  expect(seen, JSON.stringify(seen)).toHaveLength(1)
})

test('a market since 1928 has each of its days on the line, and one with holes is broken there', async ({ page }) => {
  await page.goto('/countries/qa-century/calendar')
  const days = chapter(page, 'days'), marks = days.locator('g[data-tone]')
  await expect(marks).toHaveCount(20)
  const crash = days.getByRole('listitem').filter({ hasText: 'Oct 16 – 19, 1987' })
  await crash.hover()
  const [mark, plot] = [await days.locator('g[data-on]').boundingBox(), await days.locator('svg').first().boundingBox()]
  expect(mark!.y - plot!.y, 'high over the level of 1928').toBeLessThan(plot!.height * 0.7)
  await page.goto('/countries/qa-harbor/calendar')
  await expect(days.getByText(/No prices between Dec 18, 2014 and May 13, 2015, nor between/)).toBeVisible()
  await expect(days.locator('path[class*="line"]')).toHaveCount(3)
  await page.goto('/countries/qa-bent/calendar')
  await expect(days.getByText(/didn.t load/)).toBeVisible()
})

test('all of the months a market was shut read as such in its first chart', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/countries/qa-harbor')
  const market = chapter(page, 'stock-market'), chart = market.getByRole('slider')
  await market.getByRole('radio', { name: 'All', exact: true }).click()
  await chart.scrollIntoViewIfNeeded()
  const line = (await chart.locator('path[data-line="measure"]').boundingBox())!, first = Date.parse('1987-01-02'), last = Date.parse('2026-12-24')
  // Prices came back on May 13, 2015: three weeks before is far nearer to that than to the day they stopped.
  for (const day of ['2015-01-20', '2015-04-22']) {
    await page.mouse.move(line.x + line.width * (Date.parse(day) - first) / (last - first), line.y + line.height / 2)
    await expect(chart, day).toHaveAttribute('aria-valuetext', /^Dec \d+, 2014: No prices$/)
  }
})

for (const width of [1440, 390, 360]) test(`the calendar has the usual move on rate decisions beside the other days, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/countries/qa-north/calendar')
  const moves = chapter(page, 'moves'), usual = moves.getByRole('list', { name: 'Usual move in a day' }).getByRole('listitem')
  await expect(usual).toHaveText([/Decision days.*48 days.*0\.94%/, /Other days.*1,494 days.*1\.01%/])
  await expect(moves.getByRole('list', { name: 'Largest on decision days' }).getByRole('listitem')).toHaveCount(5)
  await expect(moves.getByText('Since Jan 27, 2021, without dividends, in euros')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  // No name, note or figure runs past the panel.
  expect(await moves.evaluate((node) => [...node.querySelectorAll('li *, h2, h3, p')].filter((inside) => inside.getBoundingClientRect().right > node.getBoundingClientRect().right + 1).map((inside) => inside.textContent))).toEqual([])
  await page.goto('/countries/hungary/calendar')
  await expect(moves.locator('[data-being-built]')).toHaveCount(1)
})

for (const [width, height] of [[1440, 900], [768, 900], [390, 700], [360, 700]] as const) test(`moves on rate decisions that come late, or that there are none of, move nothing under them, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  for (const [slug, has] of [['qa-tardy', true], ['qa-tardy-old', false]] as const) {
    await page.goto(`/countries/${slug}/calendar`, { waitUntil: 'commit' })
    const ids = ['moves', 'past', 'days'], before = await topsOf(page, ids, true, 'moves'), after = await topsOf(page, ids, false, 'moves')
    for (const [at, id] of ids.entries()) expect(Math.abs((after[at] - after[0]) - (before[at] - before[0])), `${slug} ${id}: ${before} ${after}`).toBeLessThanOrEqual(12)
    await expect(chapter(page, 'moves').getByText(has ? 'Usual move in a day' : 'Being built').filter({ visible: true })).toHaveCount(1)
  }
})

test('moves on rate decisions that did not load say so alone, and the keyboard reaches their button and nothing else', async ({ page }) => {
  await page.goto('/countries/qa-bent/calendar')
  const moves = chapter(page, 'moves'), retry = moves.getByRole('button')
  await expect(moves.getByText(/didn.t load/)).toBeVisible()
  await expect(retry).toHaveCount(1)
  /** Every stop of the Tab key inside the block, from the last one before it to the first one after it. */
  const stops = async () => {
    await page.evaluate(() => { const spot = document.querySelector('[data-research-chapter="moves"]')!; spot.setAttribute('tabindex', '-1'); (spot as HTMLElement).focus() })
    const found: string[] = []
    for (;;) {
      await page.keyboard.press('Tab')
      const at = await page.evaluate(() => (document.activeElement?.closest('[data-research-chapter="moves"]') ? document.activeElement.textContent!.trim() : null))
      if (at === null || found.length > 5) return found
      found.push(at)
    }
  }
  expect(await stops()).toEqual([await retry.innerText()])
  await retry.focus()
  const asked = page.waitForRequest((request) => request.url().includes('/countries/qa-bent/calendar'))
  await page.keyboard.press('Enter')
  await asked
  // What came has nothing to press: the keyboard goes past it.
  await page.goto('/countries/qa-north/calendar')
  await expect(moves.getByText('Usual move in a day')).toBeVisible()
  expect(await stops()).toEqual([])
})

test('the calendar has the best and worst days of the market, and each lights its place on the line', async ({ page }) => {
  await page.goto('/countries/qa-north/calendar')
  const days = chapter(page, 'days')
  await expect(days.getByText('Closes since Jan 2, 1990, without dividends, in euros')).toBeVisible()
  await expect(days.getByText('Largest falls', { exact: true })).toBeVisible()
  await expect(days.getByRole('listitem').filter({ hasText: 'Mar 1 – 4, 1996' })).toContainText('+2.5%')
  await expect(days.getByRole('listitem').first()).toContainText('Qa Reserve rate to 0.125% in force')
  await days.getByRole('listitem').first().hover()
  await expect(days.locator('g[data-on]')).toHaveCount(1)
  await page.goto('/countries/hungary/calendar')
  await expect(days.locator('[data-being-built]')).toHaveCount(1)
  await page.goto('/countries/qa-isle/calendar')
  await expect(days.getByText('No index').first()).toBeVisible()
})
