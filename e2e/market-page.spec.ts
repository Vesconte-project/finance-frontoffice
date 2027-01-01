import { createServer, request as ask } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type BrowserContext, type Page } from './fixtures/test'
import { BEING_BUILT, blocksOf } from '../lib/instruments/being-built'
import { levelOn } from './fixtures/instrument-markets.mjs'
import { heightOf } from './fixtures/late-room'
import { streamed } from './fixtures/streaming'

/** The pages of indexes, coins and company credit on a backend's answers (e2e/fixtures/instrument-markets.mjs). */

const band = (page: Page) => page.locator('[data-instrument-band]')
const value = (page: Page) => band(page).locator('[data-instrument-value]')
/** With the hidden ones too: to say how many there are, that one is hidden, or what a page without JavaScript was sent. */
const anywhere = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`)
/** Only what the reader sees: for a moment React keeps a hidden copy of a part that it streams (e2e/fixtures/streaming.ts). */
const chapter = (page: Page, id: string) => anywhere(page, id).filter({ visible: true })
const waiting = (page: Page) => page.locator('[data-being-built]')
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
async function open(page: Page, path: string) {
  const response = await page.goto(path)
  await streamed(page)
  return response!
}
function troubles(page: Page) {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') seen.push(`${message.text()} ${message.location().url}`) })
  return seen
}
/** A tab nobody answers waits whole. */
const whole = (kind: 'index' | 'crypto' | 'credit', tab: string) => blocksOf(BEING_BUILT[kind][tab]).length
/** Each page with how many of its blocks wait. */
const PAGES = [['/indices/qa-prices', 1], ['/indices/qa-paid?figure=price_only', 1], ['/indices/qa-prices/members', whole('index', 'members')], ['/indices/qa-swings', 0], ['/crypto/qa-bit?currency=EUR', 0], ['/crypto/qa-young', 0], ['/crypto/qa-ether', 2], ['/crypto/qa-fresh', 2], ['/crypto/qa-bit/funds-companies', whole('crypto', 'funds-companies')], ['/credit/qa-bonds', 2], ['/credit/qa-bonds/refinancing', whole('credit', 'refinancing')]] as const
for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page fits, stands still and has its figures, ${width} wide, ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const seen = troubles(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      const kept = window as unknown as { moved: number }
      kept.moved = 0
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
    })
    for (const [path, waits] of PAGES) {
      expect((await open(page, path)).status(), path).toBe(200)
      await expect(waiting(page), path).toHaveCount(waits)
      await expect(page.locator('[aria-busy="true"]'), path).toHaveCount(0)
      await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(0)
      await expect(band(page).locator('[data-being-built-badge]'), path).toHaveCount(0)
      expect(await overflow(page), path).toBeLessThanOrEqual(0)
      await page.waitForTimeout(300)
      expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${path} moved`).toBeLessThan(0.05)
    }
    expect(seen).toEqual([])
  })
}

test('the reader chooses whether an index counts dividends, and the band, the chapter and the address follow', async ({ page }) => {
  await open(page, '/indices/qa-prices')
  await expect(value(page)).toContainText(levelOn('index:qa-prices', 'level', '2026-12-24')!.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  await expect(band(page)).toContainText('without dividends')
  await expect(band(page).locator('time').first()).toHaveText('Dec 24, 2026')
  await band(page).getByRole('button', { name: /Dividends/ }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'With dividends' }).click()
  await expect(page).toHaveURL(/\/indices\/qa-prices\?figure=total_return$/)
  await expect(value(page)).toContainText(levelOn('index:qa-prices', 'total_return', '2026-12-24')!.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  await expect(band(page)).toContainText('with dividends')
  await expect(chapter(page, 'study').getByText(/since Jan 2, 1990, with dividends/)).toBeVisible()
  await page.getByRole('link', { name: 'Fund holdings', exact: true }).first().click()
  await expect(page).toHaveURL(/\/indices\/qa-prices\/members\?figure=total_return$/)
  await expect(value(page)).toContainText(levelOn('index:qa-prices', 'total_return', '2026-12-24')!.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
})

test('an index opens on five of its falls on a phone, and on all of them on a wide screen', async ({ page }) => {
  await open(page, '/indices/qa-prices')
  const falls = chapter(page, 'falls'), oldest = falls.getByText('Sep 1929 to Jun 1932')
  await expect(falls.getByText('12 falls since 1928')).toBeVisible()
  await expect(oldest).toBeVisible()
  await page.setViewportSize({ width: 390, height: 900 })
  await expect(oldest).toBeHidden()
  await falls.getByRole('button', { name: 'Show all 12' }).click()
  await expect(oldest).toBeVisible()
  await expect(chapter(page, 'returns').getByText('Since 1928', { exact: true }).filter({ visible: true }).first()).toBeVisible()
})

test('the markets of the world are put in order each beside its own sort, and lead to their pages', async ({ page }) => {
  await open(page, '/indices/qa-small')
  const prices = page.getByRole('table', { name: 'World markets, without dividends' }), paid = page.getByRole('table', { name: 'World markets, with dividends' })
  await expect(prices.getByRole('row')).toHaveCount(5)
  await expect(paid.getByRole('row')).toHaveCount(4)
  await expect(prices.getByRole('row').filter({ hasText: 'Qa Small' })).toContainText('to Dec 21, 2026')
  const before = await prices.getByRole('rowheader').allTextContents()
  await prices.getByRole('button', { name: '5Y' }).click()
  await expect.poll(() => prices.getByRole('rowheader').allTextContents()).not.toEqual(before)
  await paid.getByRole('link', { name: 'Qa Prices' }).click()
  await expect(page).toHaveURL(/\/indices\/qa-prices\?figure=total_return$/)
})

test('an index in points has its level and its days, and no tab or block of an index of shares', async ({ page }) => {
  await open(page, '/indices/qa-swings')
  await expect(chapter(page, 'study').getByText(/(Up|Down) [\d.]+ pts since Jan 3, 1995/)).toBeVisible()
  await expect(chapter(page, 'levels').getByText(/of days lower/)).toHaveCount(4)
  for (const id of ['related', 'beside', 'map']) await expect(anywhere(page, id)).toHaveCount(0)
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Fund holdings', exact: true })).toHaveCount(0)
})

for (const width of [1440, 390]) for (const [slug, name] of [['qa-slow-swings', 'its level alone is late'], ['qa-soon-swings', 'its falls and changes are first'], ['qa-late-swings', 'its falls and changes are late too']] as const) test(`the same when its figures come after the band, in the places that were kept, ${name}, ${width} wide`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/indices/${slug}`, { waitUntil: 'commit' })
  const order = () => page.evaluate(() => [...document.querySelectorAll('[data-research-chapter]')].filter((one) => one.getClientRects().length > 0).map((one) => `${one.getAttribute('data-research-chapter')}: ${one.querySelector('h2')!.textContent}`))
  const places = (waits: boolean) => page.waitForFunction((waits) => {
    const at = ['study', 'falls', 'returns'].map((id) => [...document.querySelectorAll(`[data-research-chapter="${id}"]`)].find((one) => one.getClientRects().length > 0))
    return document.fonts.status === 'loaded' && at.every(Boolean) && (at[0]!.querySelector('[aria-busy="true"]') !== null) === waits && at.slice(1).map((one) => { const { y, height } = one!.getBoundingClientRect(); return { y: y + scrollY, height } })
  }, waits, { timeout: 15_000 }).then((seen) => seen.jsonValue() as Promise<{ y: number; height: number }[]>)
  // Its changes are in points, and the whole page says so once they are here, long before the level: what moves for it has moved then.
  if (slug !== 'qa-late-swings') for (const [id, title] of [['study', 'Level'], ['returns', 'Change by period']]) await expect(chapter(page, id).getByRole('heading', { level: 2 })).toHaveText(title)
  const kept = await places(true)
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Level', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(chapter(page, 'levels')).toBeVisible()
  await expect(page.locator('[data-research-chapter] [aria-busy="true"]').filter({ visible: true })).toHaveCount(0, { timeout: 10_000 })
  await streamed(page)
  expect(await order()).toEqual(['study: Level', 'falls: Falls of 20% or more', 'returns: Change by period', 'levels: Days at each level'])
  await expect(chapter(page, 'falls').getByText(/^Levels in \d of \d falls since 1970$/)).toHaveCount(1)
  await expect(chapter(page, 'returns').getByRole('table', { name: 'Change by period' })).toHaveCount(1)
  await expect(chapter(page, 'returns').getByText('Change in points', { exact: true })).toHaveCount(1)
  // Both are as tall as they were. They stand where they stood too, but on a phone when nothing said before the level that it is in points: the place of the main chart is then that of an index of shares.
  const now = await places(false), stands = slug !== 'qa-late-swings' || width > 767
  for (const [which, { y, height }] of now.entries()) {
    expect(Math.abs(height - kept[which].height), `${which} height`).toBeLessThanOrEqual(24)
    if (stands) expect(Math.abs(y - kept[which].y), `${which} y`).toBeLessThanOrEqual(24)
  }
  for (const id of ['related', 'beside', 'map', 'due', 'moved', 'moved-with', 'positions']) await expect(anywhere(page, id).filter({ visible: true })).toHaveCount(0)
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Fund holdings', exact: true })).toHaveCount(0)
  await expect(band(page)).toContainText('pts')
})

test('figures that come after the band are said in it when they come, with the choice', async ({ page }) => {
  await page.goto('/indices/qa-slow', { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Slow')
  await expect(chapter(page, 'study').locator('[aria-busy="true"]')).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Growth', exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(band(page)).toContainText('without dividends', { timeout: 15_000 })
})

/** When the sign-in starts, React draws a part whose piece of the page is still to come from its figures, if those are here. It is put in once, and the copy that comes late is never seen: here the copies count. */
const withoutSignIn = (context: BrowserContext) => context.route(/\/npm\/@clerk\//, (route) => route.abort())

test('the chart that the server sends is the one that stays, when the choice that comes with it is there first', async ({ context, page }) => {
  await withoutSignIn(context)
  // The same site, with the piece of the page that has the chart a second and a half after the figures it is drawn from.
  const site = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100')
  let late = false
  // It is asked for under its own address: a new browser is sent to the sign-in first, and comes back to the one the site was asked under.
  const proxy = createServer((asked, answer) => {
    const going = ask({ hostname: site.hostname, port: site.port, path: asked.url, method: asked.method, headers: { ...asked.headers, 'accept-encoding': 'identity' } }, (came) => {
      answer.writeHead(came.statusCode ?? 502, came.headers)
      if (!came.headers['content-type']?.startsWith('text/html')) return void came.pipe(answer)
      // The mark of the chart's piece can come in two halves: the end of what came waits for what follows it.
      let kept = '', sent = Promise.resolve()
      const mark = /<div hidden(="")? id="S:[^"]*"><section id="study"/, longest = 80
      came.setEncoding('utf8').on('data', (piece: string) => { sent = sent.then(async () => {
        kept += piece
        const at = late ? -1 : kept.search(mark)
        if (at >= 0) { late = true; answer.write(kept.slice(0, at)); kept = kept.slice(at); await new Promise((done) => { setTimeout(done, 1500) }) }
        const ready = late ? kept.length : Math.max(0, kept.length - longest)
        answer.write(kept.slice(0, ready))
        kept = kept.slice(ready)
      }) }).on('end', () => { void sent.then(() => answer.end(kept)) })
    })
    going.on('error', () => answer.destroy())
    asked.pipe(going)
  })
  await new Promise<void>((done) => { proxy.listen(0, done) })
  try {
    await page.addInitScript(() => {
      const charts: Element[] = []
      Object.assign(window, { charts })
      new MutationObserver(() => { for (const one of document.querySelectorAll('section#study [role="slider"][aria-label="Growth"]')) if (!charts.includes(one)) charts.push(one) }).observe(document, { childList: true, subtree: true })
    })
    await page.goto(`http://${site.hostname}:${(proxy.address() as AddressInfo).port}/indices/qa-slow`)
    expect(late, 'the chart came in a piece of its own').toBe(true)
    const chart = chapter(page, 'study').getByRole('slider', { name: 'Growth', exact: true })
    // React holds it: what it would throw away is gone by then.
    await expect.poll(() => chart.evaluate((one) => Object.keys(one).some((key) => key.startsWith('__reactProps')))).toBe(true)
    await expect(band(page)).toContainText('without dividends')
    expect(await page.evaluate(() => (window as unknown as { charts: Element[] }).charts.length), 'charts that were ever in the page').toBe(1)
  } finally { proxy.closeAllConnections(); proxy.close() }
})

// The level comes while the falls are still out, or have just not come: what says which index it is then comes a moment after the chart.
for (const [slug, name] of [['qa-late-swings', 'Level'], ['qa-slow', 'Growth']] as const) test(`the main chart is put on the page once, also when its level comes first (${slug})`, async ({ context }) => {
  test.setTimeout(60_000)
  await context.addInitScript(() => {
    const charts: Element[] = []
    Object.assign(window, { charts })
    new MutationObserver(() => {
      for (const one of document.querySelectorAll('[data-research-chapter="study"] [role="slider"][aria-label="Level"], [data-research-chapter="study"] [role="slider"][aria-label="Growth"]')) if (one.getClientRects().length && !charts.includes(one)) charts.push(one)
    }).observe(document, { childList: true, subtree: true, attributes: true })
  })
  const counted = await Promise.all(Array.from({ length: 6 }, async () => {
    const page = await context.newPage()
    await page.goto(`/indices/${slug}`, { waitUntil: 'commit' })
    await expect(chapter(page, 'study').getByRole('slider', { name, exact: true })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('[data-research-chapter] [aria-busy="true"]').filter({ visible: true })).toHaveCount(0, { timeout: 15_000 })
    await streamed(page)
    await page.waitForTimeout(1000)
    return page.evaluate(() => (window as unknown as { charts: Element[] }).charts.length)
  }))
  expect(counted).toEqual([1, 1, 1, 1, 1, 1])
})

test('when the level of an index in points does not come, its falls and changes say what it is', async ({ page }) => {
  await open(page, '/indices/qa-lost-swings')
  await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(chapter(page, 'study').getByRole('heading', { level: 2 })).toHaveText('Level')
  await expect(chapter(page, 'returns').getByRole('heading', { level: 2 })).toHaveText('Change by period')
  await expect(chapter(page, 'returns').getByRole('table', { name: 'Change by period' })).toHaveCount(1)
  for (const id of ['related', 'beside', 'map', 'due', 'moved', 'moved-with', 'positions']) await expect(anywhere(page, id).filter({ visible: true })).toHaveCount(0)
  await expect(page.getByText(/^Falls of 20% or more and Change by period · Source: /)).toHaveCount(1)
  // The holdings hang on the level alone: their tab asks for no falls, and does not wait for any.
  const asked = async () => (await (await fetch(`http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}/__qa/calls?instrument=index:qa-lost-swings`)).json() as string[]).filter((read) => read.includes('/times'))
  expect(await asked()).toHaveLength(1)
  await open(page, '/indices/qa-lost-swings/members')
  await expect(waiting(page).first()).toBeVisible()
  expect(await asked()).toEqual([])
  // Nothing says what this one is: it stays as an index of shares.
  await open(page, '/indices/qa-down')
  await expect(chapter(page, 'study').getByRole('heading', { level: 2 })).toHaveText('Growth')
  await expect(chapter(page, 'returns').getByRole('heading', { level: 2 })).toHaveText('Returns by period')
})

for (const tab of ['', '/members']) test(`the line of the address is the one said and drawn when the figures come late, on ${tab || 'the overview'}`, async ({ page }) => {
  await page.goto(`/indices/qa-slow${tab}?figure=total_return`, { waitUntil: 'commit' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qa Slow')
  await expect(value(page)).toContainText(levelOn('index:qa-prices', 'total_return', '2026-12-24')!.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), { timeout: 20_000 })
  await expect(band(page)).toContainText('with dividends')
  if (tab) return
  await expect(band(page).getByRole('button', { name: 'Dividends: With dividends' })).toBeVisible()
  await expect(chapter(page, 'study').getByText(/since Jan 2, 1990, with dividends/)).toBeVisible()
})

test('no name on the wheel covers another, a ball or the edge, on any width, and one without room is written when it is read', async ({ page }) => {
  for (const width of [1440, 390, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, '/indices/qa-crowd')
    const wheel = chapter(page, 'related').locator('[data-relationship-orbit]')
    await wheel.scrollIntoViewIfNeeded()
    const balls = wheel.locator('a[aria-label], button[aria-label]').filter({ visible: true })
    await expect(balls).toHaveCount(20)
    // Its name, or word that it has none, once everything has come in.
    await expect.poll(() => balls.evaluateAll((all) => {
      const names = all.flatMap((ball) => { const name = ball.querySelector('span')!; return ball.hasAttribute('data-unnamed') ? [] : [{ ball, text: name.textContent, box: name.getBoundingClientRect() }] })
      const covers = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      return names.flatMap((one, index) => [
        ...names.slice(index + 1).filter((two) => covers(one.box, two.box)).map((two) => `${one.text} covers ${two.text}`),
        ...(one.box.left < 0 || one.box.right > window.innerWidth ? [`${one.text} runs over the edge`] : []),
      ])
    }), `${width}`).toEqual([])
    if (width === 1440) continue
    const quiet = wheel.locator('[data-unnamed]').filter({ visible: true }).first()
    await expect(quiet.locator('span')).toHaveCSS('opacity', '0')
    await quiet.focus()
    await expect(quiet.locator('span')).toHaveCSS('opacity', '1')
  }
  // Beside the wheel, what a change counts and the day it starts on are read whole, in the space the block had before they came.
  for (const width of [320, 360, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/indices/qa-early', { waitUntil: 'commit' })
    const small = chapter(page, 'related').locator('small').filter({ visible: true })
    await expect(small.filter({ hasText: 'since Nov 24, 2025' }).first()).toBeVisible({ timeout: 15_000 })
    await expect(small.filter({ hasText: /^with dividends, since Nov 24, 2025$/ })).toHaveCount(1)
    expect(await small.evaluateAll((all) => all.filter((one) => { const words = document.createRange(); words.selectNodeContents(one); return words.getBoundingClientRect().right > one.parentElement!.getBoundingClientRect().right + 0.5 }).length), `${width} wide`).toBe(0)
  }
})

test('a money no page offers is not chosen over dollars', async ({ page }) => {
  await open(page, '/crypto/qa-bit?currency=XYZ')
  await expect(value(page)).toContainText('$')
  await expect(chapter(page, 'study').getByText(/^since .*, in US dollars$/)).toBeVisible()
  await expect(band(page).getByRole('button', { name: /Currency/ })).not.toHaveAccessibleName(/XYZ/)
})

test("a coin follows the reader's currency, and its years and its orbit with it", async ({ page }) => {
  await open(page, '/crypto/qa-bit?currency=EUR')
  await expect(value(page)).toContainText('€')
  await expect(band(page).locator('time').first()).toHaveText('Dec 23, 2026')
  await expect(chapter(page, 'study').getByText(/since .*, in euros/)).toBeVisible()
  await expect(chapter(page, 'entry').getByText('In euros')).toBeVisible()
  await expect(chapter(page, 'related').getByText('12 months, in euros')).toBeVisible()
  await expect(chapter(page, 'others').getByText('In US dollars, over 3 months')).toBeVisible()
  // The wheel has coins and nothing else.
  await expect(chapter(page, 'related').getByText('Qa Prices')).toHaveCount(0)
})

test('the reader chooses the year a fund with a part of the coin starts', async ({ page }) => {
  await open(page, '/crypto/qa-bit')
  const slice = chapter(page, 'slice')
  await expect(slice.getByText(/in US dollars, Dec 30, 2020 to/)).toBeVisible()
  await slice.getByLabel('Start').selectOption('2023')
  await expect(slice.getByText(/in US dollars, Dec 30, 2022 to/)).toBeVisible()
  await expect(slice.getByText(/not a forecast and not advice/)).toBeVisible()
})

test('a coin without a portfolio says why, and a slow or failed calculation leaves the rest of the page', async ({ page }) => {
  for (const [slug, words] of [['qa-young', /Qa Young does not have three whole calendar years/], ['qa-ether', /We are missing some recent prices/], ['qa-no-fund', /We are missing prices of the world shares fund/], ['qa-no-rates', /We are missing some exchange rates/], ['qa-unheard', /We cannot show this for Qa Unheard right now/]] as const) {
    await open(page, `/crypto/${slug}`)
    await expect(chapter(page, 'slice').getByText(words), slug).toBeVisible()
    await expect(chapter(page, 'slice').getByText('Too new'), slug).toHaveCount(slug === 'qa-young' ? 1 : 0)
  }
  // The last one closes the portfolio alone.
  await expect(chapter(page, 'others').getByRole('link', { name: 'Large US companies' })).toBeVisible()
  await open(page, '/crypto/qa-no-ties')
  await expect(page.getByText('Portfolio with Qa No Ties didn’t load')).toBeVisible()
  await expect(page.getByText('Correlation didn’t load')).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
  await expect(chapter(page, 'others').getByText('In US dollars, over 3 months')).toBeVisible()
  await expect(chapter(page, 'entry').getByRole('combobox')).toBeVisible()
  await page.goto('/crypto/qa-late-ties', { waitUntil: 'commit' })
  // While it is waited for, its room is kept and the price is there.
  await expect.poll(() => page.evaluate(() => {
    const at = (id: string, what: string) => document.querySelector(`[data-research-chapter="${id}"] ${what}`)
    return Boolean(at('study', '[role="slider"][aria-label="Price"]')) && (at('slice', '[aria-busy="true"]')?.getBoundingClientRect().height ?? 0) > 200
  }).catch(() => false), { intervals: [50] }).toBe(true)
  await expect(chapter(page, 'slice').getByText(/not a forecast and not advice/)).toBeVisible({ timeout: 10_000 })
})

for (const width of [390, 1440]) test(`a portfolio that comes late takes the room that was kept for it, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/crypto/qa-late-ties', { waitUntil: 'commit' })
  const kept = await heightOf(page, 'slice', true)
  await expect(chapter(page, 'slice').getByText(/not a forecast and not advice/)).toBeVisible({ timeout: 10_000 })
  await expect(chapter(page, 'slice').locator('[data-chart-table], svg').first()).toBeAttached()
  await expect.poll(async () => Math.abs(await heightOf(page, 'slice', false) - kept) / kept).toBeLessThan(0.06)
})

test('the reader chooses the period of the correlations with the keyboard, and one without it keeps its place', async ({ page }) => {
  await open(page, '/indices/qa-prices')
  const part = chapter(page, 'moved-with'), rows = part.getByRole('listitem'), first = rows.first(), period = part.getByRole('radio', { name: '3 years' })
  await expect(rows).toHaveCount(5)
  await expect(first).toContainText('−0.45Opposite')
  await expect(rows.last()).toContainText('Both since Aug 2025')
  await period.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(part.getByRole('radio', { name: '1 year' })).toBeChecked()
  // The fund of one year is the furthest from 0 in it.
  await expect(first).toContainText('Qa New Fund')
  await expect(first).toContainText('+0.55Together')
  await expect(first.getByRole('img', { name: /3 years: Both since Aug 2025/ })).toBeVisible()
  await expect(first.getByRole('link', { name: 'Qa New Fund' })).toHaveAttribute('href', '/stocks/QANEW')
  await part.getByText('Exact figures').focus()
  await page.keyboard.press('Enter')
  const table = part.getByRole('table')
  await expect(table.getByRole('row', { name: /^US bonds 1977–86 \+0\.31 / })).toContainText('Qa government bonds before 2007, 10-year, worked out from its yield')
  await expect(table.getByRole('row')).toHaveCount(1 + 3 + 5 * 3 + 8)
})

for (const touch of [false, true]) test.describe(`a link through time by ${touch ? 'touch at 390' : 'keyboard at 1440'}`, () => {
  test.use({ hasTouch: touch, viewport: { width: touch ? 390 : 1440, height: 900 } })
  test('the line and the weeks of each are fetched only when they are asked for', async ({ page }) => {
    const seen = troubles(page), asked: string[] = [], scripts: string[] = []
    await page.emulateMedia({ reducedMotion: 'reduce' })
    page.on('request', (request) => { if (request.url().includes('/moved-with')) asked.push(request.url()) })
    await open(page, '/crypto/qa-bit?currency=EUR')
    const others = chapter(page, 'others'), name = others.getByText('Through time', { exact: true }), press = async (one: ReturnType<Page['locator']>, key = 'Enter') => { if (touch) await one.tap(); else { await one.focus(); await page.keyboard.press(key) } }
    await expect(others.getByText('Exact figures')).toBeVisible()
    expect(asked).toEqual([])
    await press(name)
    const line = others.getByRole('slider', { name: /^Correlation of Qa Bit with Large US companies over the year before each date/ })
    await expect(line).toBeVisible()
    await expect(others.getByText('Range', { exact: true })).toBeVisible()
    await expect(others.getByText(/over the last 12 months/)).toBeVisible()
    await others.getByRole('combobox', { name: 'With' }).selectOption({ label: 'Qa Dollar' })
    const opened = others.getByRole('region', { name: 'Qa Dollar', exact: true })
    await expect(opened.getByText('−0.34 over 3 years')).toBeVisible()
    await expect(opened.getByText('−0.30 over the last 12 months')).toBeVisible()
    await expect(others.getByRole('slider', { name: /with Qa Dollar over the year/ })).toHaveAttribute('aria-valuetext', /−0\.30/)
    // A script that was asked for before is not one of these, whether or not it has come.
    page.on('request', (request) => { if (request.resourceType() === 'script') scripts.push(request.url()) })
    await press(others.getByRole('radio', { name: 'By week' }))
    await expect(opened.getByLabel('Weeks of Qa Bit and of Qa Dollar').first()).toBeVisible()
    expect(scripts.length).toBeGreaterThan(0)
    // The table inside is closed, and its arrow says so.
    const arrow = (text: string) => others.getByText(text, { exact: true }).first().evaluate((one) => getComputedStyle(one, '::after').transform)
    expect(await arrow('Table')).toBe(await arrow('Exact figures'))
    expect(await arrow('Table')).not.toBe(await arrow('Through time'))
    await press(others.getByRole('radio', { name: '10 years' }))
    await expect(opened.getByText('One week in 3 is drawn.')).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    // Closed, the focus is on its name; opened again it is as it was, and nothing is asked twice.
    await press(name)
    await expect(opened).toBeHidden()
    await expect(name).toBeFocused()
    await press(name)
    await expect(opened.getByLabel('Weeks of Qa Bit and of Qa Dollar').first()).toBeVisible()
    expect(asked.map((url) => new URL(url).search)).toEqual(['?currency=EUR'])
    expect(seen).toEqual([])
  })
})

test('a link through time that is late, fails or has no point says so in its place', async ({ page }) => {
  let turn = 0
  await page.route('**/moved-with*', async (route) => { turn += 1; if (turn === 1) { await new Promise((done) => setTimeout(done, 1500)); await route.fulfill({ status: 502, json: { error: 'backend_unavailable' } }) } else await route.continue() })
  await open(page, '/indices/qa-prices')
  const part = chapter(page, 'moved-with')
  await part.getByText('Through time', { exact: true }).click()
  await expect(part.getByRole('status', { name: 'Loading the link through time' })).toBeVisible()
  await expect(part.getByText('The link through time didn’t load')).toBeVisible()
  await expect(part.getByRole('listitem')).toHaveCount(5)
  await part.getByRole('button', { name: 'Try again' }).click()
  await expect(part.getByRole('slider', { name: /with Qa Dollar over the year/ })).toBeVisible()
  await part.getByRole('combobox', { name: 'With' }).selectOption({ label: 'Qa New Fund' })
  const young = part.getByRole('region', { name: 'Qa New Fund', exact: true })
  await expect(young.getByText('Not measured')).toBeVisible()
  await part.getByRole('radio', { name: 'By week' }).click()
  await expect(young.getByText('Not measured')).toBeVisible()
  await part.getByRole('radio', { name: '1 year' }).click()
  await expect(young.getByLabel('Weeks of Qa Prices and of Qa New Fund').first()).toBeVisible()
  expect(turn).toBe(2)
})

for (const width of [320, 390, 768, 1100, 1280, 1440]) test(`no words of the correlations cover others or a dot, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  for (const path of ['/indices/qa-prices', '/stocks/QAFLC/exposure', '/crypto/qa-bit']) {
    await open(page, path)
    const block = page.locator('[data-correlation]').filter({ visible: true })
    for (const span of ['1 year', '3 years', '10 years']) {
      await block.getByRole('radio', { name: span }).click()
      const covered = await block.evaluate((root) => {
        const box = (one: Element | Range) => one.getBoundingClientRect(), faults: string[] = []
        const seen = (one: Element) => box(one).width > 1 && box(one).height > 1
        // Every piece of text that is drawn, and every dot.
        const words: { name: string; box: DOMRect }[] = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          const parent = node.parentElement!
          if (!node.textContent!.trim() || !seen(parent) || parent.closest('.sr-only, table, summary, [role="radiogroup"]')) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          for (const rect of range.getClientRects()) words.push({ name: node.textContent!, box: rect })
        }
        const dots = [...root.querySelectorAll('li i[class*="past"], li i[class*="dot"]')].filter(seen).map((one) => ({ name: one.className, box: box(one) }))
        const over = (a: DOMRect, b: DOMRect, by: number) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > by && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > by
        const all = [...words, ...dots]
        all.forEach((one, at) => all.slice(at + 1).forEach((other) => { if (over(one.box, other.box, 2)) faults.push(`${one.name} / ${other.name}`) }))
        const edge = box(root)
        for (const one of all) if (one.box.left < edge.left - 1 || one.box.right > edge.right + 1) faults.push(`${one.name} over the edge`)
        return faults
      })
      expect(covered, `${path} ${span}`).toEqual([])
    }
    expect(await overflow(page), path).toBeLessThanOrEqual(0)
  }
})

for (const [path, id, rows] of [['/crypto/qa-late-ties', 'others', 5], ['/indices/qa-late-ties', 'moved-with', 4], ['/stocks/QAFEO/exposure', 'moved-with', 8]] as const) for (const width of [320, 390, 1440]) test(`the correlations of ${path} that come late take the room that was kept for them, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(path, { waitUntil: 'commit' })
  const kept = await heightOf(page, id, true)
  await expect(chapter(page, id).getByText('Exact figures')).toBeVisible({ timeout: 10_000 })
  await expect(chapter(page, id).locator('[data-correlation] li')).toHaveCount(rows)
  await expect.poll(async () => Math.abs(await heightOf(page, id, false) - kept)).toBeLessThanOrEqual(24)
})

for (const [path, id] of [['/crypto/qa-late-ties', 'others'], ['/indices/qa-late-ties', 'moved-with'], ['/stocks/QAFEO/exposure', 'moved-with']] as const) test(`the room for the correlations of ${path} is right at every width, and in letters a little narrower or wider`, async ({ page }) => {
  const widths = [320, 360, 375, 384, 390, 404, 412, 430, 480, 600, 1266, 1280], kept: number[] = []
  const at = (width: number) => page.setViewportSize({ width, height: 900 })
  await at(widths[0])
  await page.goto(path, { waitUntil: 'commit' })
  await heightOf(page, id, true)
  for (const width of widths) { await at(width); kept.push(await heightOf(page, id, true)) }
  await expect(chapter(page, id).getByText('Exact figures')).toBeVisible({ timeout: 10_000 })
  const off: string[] = []
  // Two browsers do not draw a line of text as wide as each other: no height may hang on one that only just fits.
  for (const spacing of [-0.1, 0, 0.1]) {
    await page.addStyleTag({ content: `[data-correlation] * { letter-spacing: ${spacing}px !important; }` })
    for (const [index, width] of widths.entries()) {
      await at(width)
      const more = await heightOf(page, id, false) - kept[index]
      if (Math.abs(more) > 24) off.push(`${width} wide, letters ${spacing}px apart: ${Math.round(more)}px`)
    }
  }
  expect(off).toEqual([])
})

test('both closed parts of the correlations open for a reader who presses before the scripts are there', async ({ page }) => {
  let let_go = () => {}
  const held = new Promise<void>((done) => { let_go = done })
  await page.route(/\/_next\/static\/.*\.js/, async (route) => { await held; await route.continue() })
  await page.goto('/indices/qa-prices', { waitUntil: 'commit' })
  const part = chapter(page, 'moved-with')
  for (const name of ['Through time', 'Exact figures']) await part.getByText(name, { exact: true }).click()
  await expect(part.getByRole('table')).toHaveCount(0)
  let_go()
  await expect(part.getByRole('slider', { name: /with Qa Dollar over the year/ })).toBeVisible({ timeout: 15_000 })
  await expect(part.getByRole('table', { name: 'Correlation of Qa Prices' })).toBeVisible()
})

for (const width of [390, 1440]) test(`bars, links and ranges are where their figures say, and a very long name covers none, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await open(page, '/indices/qa-prices')
  const part = chapter(page, 'moved-with')
  await expect(part.getByText('Exact figures')).toBeVisible()
  const faults = await part.locator('[data-correlation]').evaluate((root) => {
    const wrong: string[] = [], box = (one: Element | null) => one!.getBoundingClientRect(), middle = (one: Element | null) => { const { left, width } = box(one); return left + width / 2 }, number = (text: string | null | undefined) => Number(text?.replace('\u2212', '-').replace('%', ''))
    for (const row of root.querySelectorAll('li')) {
      const name = row.querySelector('a')!.textContent, lines = row.querySelectorAll('[class$="_grid"] > i'), left = middle(lines[0]), whole = middle(lines[4]) - left, at = (value: number) => left + (value + 1) / 2 * whole
      for (const side of row.querySelectorAll('[class$="_side"]')) {
        const move = number(side.querySelector('[class$="_move"]')?.textContent), field = side.querySelector('[class$="_field"]')!, zero = box(field).top + parseFloat(getComputedStyle(field, '::before').top), bar = box(side.querySelector('[class$="_bar"]'))
        if (move > 0 ? Math.abs(bar.bottom - zero) > 1.5 : move < 0 ? Math.abs(bar.top - zero) > 1.5 : false) wrong.push(`${name}: a bar of ${move} on the wrong side`)
      }
      const chosen = row.querySelector('[class$="_lane"][data-chosen]'), value = number(row.querySelector('[class$="_value"] strong')?.textContent)
      if (!chosen || Number.isNaN(value)) continue
      const range = box(chosen.querySelector('[class$="_range"]')), ends = [...chosen.querySelectorAll('[class$="_end"]')].map((one) => number(one.textContent)), dot = chosen.querySelector('[class$="_dot"]')!
      if (Math.abs(middle(dot) - at(value)) > 2) wrong.push(`${name}: the dot`)
      if (ends.length !== 2 || Math.abs(range.left - at(ends[0])) > 2 || Math.abs(range.right - at(ends[1])) > 2) wrong.push(`${name}: the range`)
      if ((ends[0] < 0 && ends[1] > 0) !== (getComputedStyle(dot).backgroundColor === getComputedStyle(root.closest('[data-instrument-panel]')!).backgroundColor)) wrong.push(`${name}: hollow or not`)
    }
    const row = root.querySelector('li')!, long = row.querySelector('a')!
    long.textContent = 'Q'.repeat(90)
    const { right, bottom } = box(long)
    for (const one of row.querySelectorAll('[class$="_value"] strong, [class$="_bars"], [class$="_lanes"]')) { const other = box(one); if (other.left < right && other.top < bottom && other.bottom > box(long).top && other.right > box(long).left) wrong.push(`the long name over ${one.className}`) }
    return wrong
  })
  expect(faults).toEqual([])
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('by week, each axis has the moves of the one it names', async ({ page }) => {
  await open(page, '/crypto/qa-bit')
  const others = chapter(page, 'others'), answered = page.waitForResponse(/moved-with/)
  await others.getByText('Through time', { exact: true }).click()
  const { weeks } = (await (await answered).json())['currency:qa-dollar'], opened = others.getByRole('region', { name: 'Qa Dollar', exact: true })
  await others.getByRole('radio', { name: 'By week' }).click()
  await opened.getByText('Table', { exact: true }).click()
  const table = opened.getByRole('table'), heads = await table.locator('thead th').allTextContents(), last = await table.getByRole('row').filter({ hasText: 'Week to Dec 18, 2026' }).locator('th, td').allTextContents()
  const read = (name: string) => Number(last[heads.findIndex((head) => head.startsWith(name))].replace('\u2212', '-').replace('%', ''))
  expect(Math.abs(read('Qa Dollar') - weeks.other.at(-1))).toBeLessThan(0.06)
  expect(Math.abs(read('Qa Bit') - weeks.own.at(-1))).toBeLessThan(0.06)
})

test('a money without a rate says so and leads to dollars, and one the backend does not count in leaves dollars', async ({ page }) => {
  await open(page, '/crypto/qa-bit?currency=KRW')
  await expect(chapter(page, 'study').getByText('No rate in South Korean won')).toBeVisible()
  await chapter(page, 'study').getByRole('link', { name: 'See in dollars' }).click()
  await expect(page).toHaveURL(/\/crypto\/qa-bit$/)
  await open(page, '/crypto/qa-bit?currency=CZK')
  await expect(chapter(page, 'study').getByText(/^since .*, in US dollars$/)).toBeVisible()
})

test('a coin without a year that ended has no return by year, and says why', async ({ page }) => {
  await open(page, '/crypto/qa-fresh')
  await expect(chapter(page, 'entry').getByText('Too new')).toBeVisible()
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Price', exact: true })).toBeVisible()
})

test('company credit says how many of its months were lower, over the range the reader chooses', async ({ page }) => {
  await open(page, '/credit/qa-bonds')
  await expect(band(page).locator('time').first()).toHaveText('Nov 2026')
  const said = chapter(page, 'earned').getByText(/of months .* were lower than Nov 2026/)
  await expect(said).toContainText('since 1973')
  await chapter(page, 'earned').locator('[data-analytics-id="credit_months_range:10Y"]').click()
  await expect(said).toContainText('over 10 years')
  await expect(chapter(page, 'related').locator('[data-being-built]').first()).toBeVisible()
})

test('the extra yield of company bonds is read in two parts, month by month', async ({ page }) => {
  await open(page, '/credit/qa-bonds')
  const earned = chapter(page, 'earned'), figure = (line: string) => levelOn('credit:qa-bonds', line, '2026-11-01')!
  await expect(earned.getByRole('heading', { name: 'Extra yield breakdown' })).toBeVisible()
  await expect(earned).toContainText(`Explained by defaults ${(figure('spread') - figure('excess_premium')).toFixed(2)} pts`)
  await expect(earned).toContainText(`Not explained by defaults ${figure('excess_premium').toFixed(2)} pts`)
  await expect(earned).toContainText('“excess bond premium”')
  await earned.locator('[data-analytics-id="instrument_chart_range:All"]').click()
  const chart = earned.getByRole('slider', { name: 'Extra yield in two parts', exact: true })
  await chart.focus()
  await page.keyboard.press('Home')
  await expect(chart).toHaveAttribute('aria-valuetext', /Jan 1973/)
})

for (const width of [360, 1440]) test(`the two parts come late, wait or fail without moving the page, ${width} wide`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width, height: 900 })
  await page.addInitScript(() => {
    const kept = window as unknown as { moved: number }
    kept.moved = 0
    new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) kept.moved += entry.value }).observe({ type: 'layout-shift', buffered: true })
  })
  for (const [slug, drawn] of [['qa-bonds-late', true], ['qa-bonds-thinned-late', false], ['qa-bonds-thinned', false], ['qa-bonds-whole', false]] as const) {
    await page.goto(`/credit/${slug}`, { waitUntil: 'commit' })
    const earned = chapter(page, 'earned'), parts = earned.getByRole('slider', { name: 'Extra yield in two parts', exact: true })
    // The page is laid out first, with a room for what is on its way.
    const high = () => earned.evaluate((part) => part.getBoundingClientRect().height)
    if (slug.endsWith('-late')) await expect(earned.locator('[aria-busy="true"]').first(), slug).toBeVisible({ timeout: 20_000 })
    const before = slug.endsWith('-late') ? await high() : null
    await expect(earned.getByText(/of months .* were lower than Nov 2026/), slug).toBeVisible({ timeout: 20_000 })
    if (drawn) await expect(parts, slug).toBeVisible()
    else {
      await expect(earned.locator('[data-being-built]'), slug).toHaveCount(1)
      await expect(parts, slug).toHaveCount(0)
    }
    // The months under it take a line or two more on a phone than their room.
    if (before !== null) expect(Math.abs(await high() - before), `${slug} height`).toBeLessThanOrEqual(24)
    expect(await overflow(page), slug).toBeLessThanOrEqual(0)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as unknown as { moved: number }).moved), `${slug} moved`).toBeLessThan(0.05)
  }
  // The premium comes a month after the extra yield: the parts stand up to the last month of both.
  await open(page, '/credit/qa-bonds-behind')
  const behind = chapter(page, 'earned').getByRole('slider', { name: 'Extra yield in two parts', exact: true })
  await behind.focus()
  await page.keyboard.press('End')
  await expect(behind).toHaveAttribute('aria-valuetext', /Oct 2026/)
  await open(page, '/credit/qa-bonds-down')
  await expect(chapter(page, 'earned').getByText('Extra yield breakdown didn’t load')).toBeVisible()
})

test('a limit, a failure, a refusal and a broken answer keep the page and say what happened', async ({ page }) => {
  for (const path of ['/indices/qa-limit', '/crypto/qa-limit-coin']) {
    await open(page, path)
    await expect(page.getByText(/More pages like this open in about 4 minutes/), path).toHaveCount(1)
  }
  for (const [slug, name] of [['qa-down', 'Qa Down'], ['qa-broken', 'Qa Broken'], ['qa-refused', 'Qa Refused']]) {
    await open(page, `/indices/${slug}`)
    await expect(page.getByRole('heading', { level: 1 }), slug).toHaveText(name)
    await expect(chapter(page, 'study').getByRole('button', { name: 'Try again' }), slug).toBeVisible()
  }
  await open(page, '/indices/qa-partial')
  await expect(chapter(page, 'study').getByRole('slider', { name: 'Growth', exact: true })).toBeVisible()
  await expect(page.getByText('Related indexes didn’t load')).toBeVisible()
})

test('an answer that never comes is said not to have loaded, and the rest of the page stands', async ({ page }) => {
  test.setTimeout(60_000)
  for (const [path, name] of [['/indices/qa-stuck', 'Qa Stuck'], ['/credit/qa-stuck-bonds', 'Qa Stuck Bonds']]) {
    await page.goto(path, { waitUntil: 'commit' })
    await expect(chapter(page, 'study').getByText(`${name} didn’t load`).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  }
})

test('one the backend lists and has no figure of waits, and one nobody has is no page', async ({ page }) => {
  for (const [path, name] of [['/indices/qa-new', 'Qa New'], ['/indices/sp-500', 'S&P 500'], ['/crypto/bitcoin', 'Bitcoin'], ['/credit/united-states', 'US corporate bonds']]) {
    await open(page, path)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(name)
    await expect(waiting(page).first(), path).toBeVisible()
  }
  for (const path of ['/indices/qa-nobody', '/crypto/qa-nobody', '/credit/qa-nobody']) expect((await page.goto(path))!.status(), path).toBe(404)
})

test('without JavaScript the page has its name, its figure and what waits, or what is calculated in its place', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage()
  for (const [path, name] of [['/indices/qa-prices', 'Qa Prices'], ['/crypto/qa-bit', 'Qa Bit'], ['/credit/qa-bonds', 'Qa company bonds']]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(name)
    await expect(value(page), path).toContainText(/\d/)
    await expect(path.startsWith('/crypto') ? page.getByText(/not a forecast and not advice/) : waiting(page).first(), path).toBeAttached()
  }
  await context.close()
})

test('the search finds one of each kind by its name, and does not say that it is being built', async ({ page }) => {
  for (const [name, address] of [['Qa Prices', /\/indices\/qa-prices$/], ['Qa Ether', /\/crypto\/qa-ether$/], ['Qa company bonds', /\/credit\/qa-bonds$/]] as const) {
    await open(page, '/countries')
    await page.getByRole('combobox').first().fill(name)
    const row = page.getByRole('option').filter({ hasText: name }).first()
    await expect(row, name).not.toContainText('Being built')
    await row.click()
    await expect(page, name).toHaveURL(address)
  }
})

test('nothing runs over the edge of the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  for (const path of ['/indices/qa-prices', '/indices/qa-swings', '/crypto/qa-young', '/credit/qa-bonds']) { await open(page, path); expect(await overflow(page), path).toBeLessThanOrEqual(0) }
})
