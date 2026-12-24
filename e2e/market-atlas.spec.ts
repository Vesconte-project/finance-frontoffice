import { expect, test, type Page } from '@playwright/test'
import { assertSignedOutReads } from '../lib/atlas-signed-out'

// Synthetic fixture atlas (e2e/fixtures/market-atlas.mjs) served signed out, as browser QA has no session.
// The free and Pro specs run against the same stub started with E2E_STUB_SIGNED_IN=1 or E2E_STUB_TIER=pro.
test.skip(Boolean(process.env.E2E_STUB_SIGNED_IN || process.env.E2E_STUB_TIER), 'the fixture backend answers as a signed-in reader')

/** Every atlas read the browser makes, to hold the signed-out map to what it may ask for. */
function watchAtlasReads(page: Page): string[] {
  const reads: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/atlas')) reads.push(`${url.pathname}${url.search}`)
  })
  return reads
}

/**
 * Every signed-out page here is watched: after each test its atlas reads must be ones a signed-out browser may
 * make (`assertSignedOutReads`: the base overview and anonymous company panels only). A test that expects a
 * read also asserts it happened, so the check never passes on an empty list by accident.
 */
let pageReads: string[] = []
test.beforeEach(async ({ page }) => {
  pageReads = watchAtlasReads(page)
})
test.afterEach(() => {
  assertSignedOutReads(pageReads)
})

/** A link drawn as a button must not paint its text in its own background colour (the P5 invisible-CTA bug). */
async function expectReadableButton(link: ReturnType<Page['getByRole']>) {
  const [color, background] = await link.evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.color, style.backgroundColor]
  })
  expect(color, 'text and fill differ').not.toBe(background)
}

/** Points across the map until one is on a density patch; its band is then said in a status. */
async function pointAtPatch(page: Page): Promise<string> {
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  const box = await map.boundingBox()
  if (!box) throw new Error('the map has no box')
  const status = page.getByRole('status').filter({ hasText: /companies here$/ })
  // from the middle outwards, so a phone finds a patch before the controls at its edges
  for (const row of [6, 5, 7, 4, 8, 3, 9, 2, 10]) {
    for (const column of [8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13]) {
      await page.mouse.move(box.x + (box.width * column) / 16, box.y + (box.height * row) / 14)
      if (await status.count()) return (await status.first().textContent()) ?? ''
    }
  }
  throw new Error('no density patch under any point')
}

function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

for (const width of [375, 1440]) {
  test(`the signed-out atlas draws the real map, with no explanation, at ${width}px`, async ({ page }) => {
    const errors = watchConsole(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/markets/network')
    const map = page.getByRole('application', { name: /Relationship atlas/ })
    // The first visit compiles the route under `next dev`.
    await expect(map).toBeVisible({ timeout: 30_000 })
    // No paragraph explains the map: it is the real one, its depth withheld.
    await expect(page.getByText(/sketch/i)).toHaveCount(0)
    // The time bar, and the movement it tracks, are Pro: locked, and a press says what unlocks them.
    await page.getByRole('button', { name: 'Earlier weeks: Pro' }).click()
    const upsell = page.getByRole('dialog', { name: 'A year of history with Pro' })
    await expect(upsell).toBeVisible()
    await expect(upsell.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', /^\/sign-in\?redirect_url=/)
    await expect(upsell.getByRole('link', { name: 'See plans' })).toBeFocused()
    await upsell.getByRole('button', { name: 'Close' }).click()
    await expect(upsell).toHaveCount(0)
    // The canvas is painted.
    await expect.poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const context = canvas.getContext('2d')
      if (!context) return 0
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
      let painted = 0
      for (let i = 3; i < data.length; i += 4 * 97) if (data[i] > 0) painted += 1
      return painted
    })).toBeGreaterThan(20)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    // the same regions as signed in, with their density in place of any ball: no company has a place
    await expect(map).toHaveAttribute('data-atlas-balls', '0')
    const html = await page.content()
    expect(html).not.toMatch(/\\?"nodes\\?":\[\{/)
    if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: `test-results/market-atlas-signed-out-${width}.png` })
    expect(errors).toEqual([])
  })
}

test('the list path opens a region and a company by keyboard, with the signed-out panels', async ({ page }) => {
  const errors = watchConsole(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  // The region strip is the list path: one tab stop, the arrow keys move between regions, Enter selects.
  const strip = page.getByRole('toolbar', { name: 'Regions, sized by companies' })
  await expect(strip).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Browse atlas' })).toHaveCount(0)
  const first = strip.getByRole('button').first()
  await expect(first).toHaveAccessibleName(/^Fixture Alpha, \d+ companies$/)
  await first.focus()
  await page.keyboard.press('ArrowRight')
  await expect(strip.getByRole('button').nth(1)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('complementary', { name: 'Details' })
  // The first panel compiles its local route under `next dev`.
  await expect(panel.getByRole('heading', { name: 'Fixture Alpha' })).toBeVisible({ timeout: 30_000 })
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByText('Largest companies')).toBeVisible()
  // the invite is the catalog's PromptPanel, and a sign-up comes back to this region
  await expect(panel.getByRole('heading', { name: 'See every company here' })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', `/sign-up?redirect_url=${encodeURIComponent('/markets/network?z=fx-zone-alpha')}`)
  // its largest companies link to their pages; the site search selects one on the map
  await expect(panel.getByRole('link', { name: /FXA1/ }).first()).toBeVisible()
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxa1')
  await page.getByRole('option', { name: /FXA1/ }).first().click()
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 1/ })).toBeVisible({ timeout: 30_000 })
  // Signed out a company gives its region, how its ties split and its five strongest ties; the rest are locked.
  await expect(panel.getByText(/FXA1\s+is in\s+FIXTURE ALPHA/)).toBeVisible()
  await expect(panel.getByText('Where its ties land')).toBeVisible()
  await expect(panel.getByText('+10 locked')).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'See where FXA1 sits' })).toBeVisible()
  // Escape on the map closes the details.
  await page.getByRole('application', { name: /Relationship atlas/ }).focus()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: 'test-results/market-atlas-strip-1440.png' })
  expect(errors).toEqual([])
})

test('the map controls read, filter and find, and keep to what a signed-out reader may see', async ({ page }) => {
  const errors = watchConsole(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  await expect(map).toBeVisible({ timeout: 30_000 })

  // Help is a modal overlay. Dismiss it before interacting with the map layers.
  const help = page.getByRole('button', { name: 'How to read' })
  await help.click()
  await expect(page.getByRole('dialog', { name: 'How to read the atlas' })).toBeVisible()
  // Signed out the guide explains only what is drawn: no wells, lines or bundles.
  await expect(page.getByRole('dialog', { name: 'How to read the atlas' }).getByText('Wells', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'How to read the atlas' })).not.toBeVisible()
  await expect(help).toBeFocused()
  await page.getByRole('button', { name: 'Layers' }).click()
  await expect(page.getByRole('dialog', { name: 'How to read the atlas' })).not.toBeVisible()
  const layers = page.getByRole('region', { name: 'Layers' })
  await expect(layers.getByLabel('Map key')).toHaveCount(0)
  await expect(layers.getByLabel('Names on the map')).toHaveCount(0)
  await page.getByRole('button', { name: 'Names on the map', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Names on the map' })).toHaveAttribute('aria-pressed', 'false')
  // Layers is a popover: a press elsewhere put it away; Escape closes it and gives focus back
  await expect(layers).toHaveCount(0)
  await page.getByRole('button', { name: 'Layers' }).click()
  await expect(layers).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(layers).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Layers' })).toBeFocused()

  // The site search works as on every page, but here a pick selects the company on the map instead of opening it.
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxb1')
  await page.getByRole('option', { name: /FXB1/ }).first().click()
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Beta Holding 1/ })).toBeVisible({ timeout: 30_000 })
  await expect(page).toHaveURL(/\/markets\/network$/)
  // Regions are found on the strip.
  await page.getByRole('toolbar', { name: /^Regions, sized by/ }).getByRole('button', { name: /^Fixture Gamma,/ }).press('Enter')
  await expect(panel.getByRole('heading', { name: 'Fixture Gamma' })).toBeVisible({ timeout: 30_000 })

  // Signed out there is no reach, so no "Most connected" list, and no correlation sentence.
  await expect(page.getByRole('list', { name: 'Most connected companies' })).toHaveCount(0)
  // Only counts are served signed out: one way to size the strip, so no Size by control (FV-29).
  await expect(page.getByRole('radiogroup', { name: 'Size regions by' })).toHaveCount(0)
  await page.getByRole('button', { name: 'This map', exact: true }).click()
  const info = page.getByRole('region', { name: 'This map' })
  await expect(info.getByText(/Week of/)).toBeVisible()
  await expect(info.getByText(/Average correlation \d/)).toHaveCount(0)
  await expect(info.getByText('Shown with a free account.').first()).toBeVisible()
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: 'test-results/market-atlas-controls-1440.png' })
  expect(errors).toEqual([])
})

test('the local atlas routes keep the backend answers: one company signed out, refusals for the rest', async ({ request }) => {
  // A company off the signed-out map still answers for itself: five ties at most, never positions.
  const small = await request.get('/api/atlas/companies/FXA6')
  expect(small.status()).toBe(200)
  const panel = await small.json()
  expect(panel.neighbours.length).toBeLessThanOrEqual(5)
  expect([panel.x ?? null, panel.y ?? null, panel.level ?? null]).toEqual([null, null, null])
  const unknown = await request.get('/api/atlas/companies/ZZZZ')
  expect(unknown.status()).toBe(404)
  expect((await request.get('/api/atlas?level=3')).status()).toBe(403)
  expect((await request.get('/api/atlas?level=1&bbox=0,0,1,1')).status()).toBe(403)
  expect((await request.get('/api/atlas?level=x')).status()).toBe(400)
  // a spent budget keeps its wait through the local route
  const limited = await request.get('/api/atlas/companies/FXLIMIT')
  expect(limited.status()).toBe(429)
  expect(limited.headers()['retry-after']).toBe('10800')
  expect((await request.get('/api/atlas/companies/..%2Fadmin')).status()).toBe(400)
})

test('signed out the regions show their density: a patch says its band, zooming in invites an account, nothing deeper is read', async ({ page }) => {
  const errors = watchConsole(page)
  const reads = watchAtlasReads(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  await expect(map).toBeVisible({ timeout: 30_000 })
  // at rest: patches, never balls, and no invite yet
  await expect(map).toHaveAttribute('data-atlas-balls', '0')
  const invite = page.locator('[data-atlas-density-invite]')
  await expect(invite).toHaveCount(0)
  expect(await pointAtPatch(page)).toMatch(/^(3–5|6–10|11–20|21\+) companies here$/)
  // the region panel says its patches in words, for the keyboard and screen readers
  await page.getByRole('toolbar', { name: /^Regions, sized by/ }).getByRole('button', { name: /^Fixture Alpha,/ }).press('Enter')
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: 'Fixture Alpha' })).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByRole('list', { name: 'Patches by companies in each' }).getByRole('listitem').first()).toBeVisible()
  await expectReadableButton(panel.getByRole('link', { name: 'Create account' }))
  await page.getByRole('button', { name: 'Close details' }).click()
  // zoomed in over the patches, a quiet invite; a sign-up comes back to the region in view
  for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(invite.getByRole('heading', { name: 'See every company here' })).toBeVisible()
  await expect(invite.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', /^\/sign-up\?redirect_url=%2Fmarkets%2Fnetwork%3Fz%3Dfx-zone-alpha$/)
  await expectReadableButton(invite.getByRole('link', { name: 'Create account' }))
  // the invite stays clear of the zoom corner
  const inviteBox = await invite.boundingBox()
  const zoomBox = await page.getByRole('group', { name: 'Zoom and reading' }).boundingBox()
  expect(inviteBox && zoomBox && (inviteBox.y + inviteBox.height <= zoomBox.y || inviteBox.x + inviteBox.width <= zoomBox.x)).toBe(true)
  // it can be put away for the visit, and focus stays on the map
  await invite.getByRole('button', { name: 'Hide the account invite' }).click()
  await expect(invite).toHaveCount(0)
  await expect(map).toBeFocused()
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: 'test-results/market-atlas-density-1440.png' })
  await expect(map).toHaveAttribute('data-atlas-balls', '0')
  // zooming and pointing at patches reads nothing at all: the density came with the page
  expect(reads).toEqual([])
  expect(errors).toEqual([])
})

test('at a phone\'s size the invite never covers the zoom corner', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/markets/network')
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  await expect(map).toBeVisible({ timeout: 30_000 })
  // zoom in on a patch, the pointer kept still over it
  await pointAtPatch(page)
  for (let step = 0; step < 6; step += 1) {
    await page.mouse.wheel(0, -250)
    await page.waitForTimeout(60)
  }
  const invite = page.locator('[data-atlas-density-invite]')
  await expect(invite).toBeVisible()
  const inviteBox = await invite.boundingBox()
  for (const name of ['Show the whole map', 'Names on the map']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox()
    if (!inviteBox || !box) throw new Error('missing box')
    const apart = inviteBox.y + inviteBox.height <= box.y || box.y + box.height <= inviteBox.y || inviteBox.x + inviteBox.width <= box.x || box.x + box.width <= inviteBox.x
    expect(apart, name).toBe(true)
  }
})

test('a searched company off the signed-out map answers with its region, its split and its locked ties', async ({ page }) => {
  const errors = watchConsole(page)
  const reads = watchAtlasReads(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toBeVisible({ timeout: 30_000 })
  // FXA3 is a level-2 company: not on the signed-out map
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxa3')
  await page.getByRole('option', { name: /FXA3/ }).first().click()
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByText(/FXA3\s+is in\s+FIXTURE ALPHA/)).toBeVisible()
  await expect(panel.getByRole('img', { name: /FXA3 at the centre/ })).toBeVisible()
  await expect(panel.getByText('+10 locked')).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'See where FXA3 sits' })).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', `/sign-up?redirect_url=${encodeURIComponent('/markets/network?c=FXA3')}`)
  await expectReadableButton(panel.getByRole('link', { name: 'Create account' }))
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toHaveAttribute('data-atlas-balls', '0')
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: 'test-results/market-atlas-search-1440.png' })
  // the company panel is the one read for it; nothing locked is asked for
  expect(reads.some((read) => read.startsWith('/api/atlas/companies/FXA3'))).toBe(true)
  assertSignedOutReads(reads)
  expect(errors).toEqual([])
})

test('a pick made while the search list is still opening selects the company on the map', async ({ page }) => {
  const errors = watchConsole(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toBeVisible({ timeout: 30_000 })
  // A busy CI compositor can leave the list's opening transition unstarted for several frames: its rows
  // sit still, clipped by the list's max-height 0. Hold the transition at its start the same way.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxa3')
  const listbox = page.getByRole('listbox', { name: 'Suggestions' }).first()
  await expect(listbox).toHaveAttribute('data-open', 'true')
  // The shut list must not scroll to show a row: that put the press on its edge, outside the row (CI, 2db7259).
  expect(await listbox.evaluate((element) => {
    element.scrollTop = 32
    return element.scrollTop
  })).toBe(0)
  const pick = page.getByRole('option', { name: /FXA3/ }).first().click()
  // Released, the list opens and the press lands on the row.
  await page.waitForTimeout(300)
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await pick
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toBeVisible({ timeout: 30_000 })
  await expect(search).toHaveValue('FXA3')
  expect(errors).toEqual([])
})

test('over the browsing limit, the panel invites an account and says when more opens', async ({ page }) => {
  const errors = watchConsole(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  // a view carried back from a link opens the company; FXLIMIT answers 429 with three hours to wait
  await page.goto('/markets/network?c=FXLIMIT')
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: 'Keep exploring with an account' })).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByText('More companies open in about 3 hours without an account.')).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', `/sign-up?redirect_url=${encodeURIComponent('/markets/network?c=FXLIMIT')}`)
  await expect(panel.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expectReadableButton(panel.getByRole('link', { name: 'Create account' }))
  // the view leaves the address once read
  await expect(page).toHaveURL(/\/markets\/network$/)
  if (process.env.PLAYWRIGHT_CAPTURE) await page.screenshot({ path: 'test-results/market-atlas-limited-1440.png' })
  // the browser's 429 for the panel is the limit itself, not an error of the page
  expect(errors.filter((error) => !/429/.test(error))).toEqual([])
})

test('a link to a company signed out (?c=) opens its anonymous panel in its region, reading only that panel', async ({ page }) => {
  const errors = watchConsole(page)
  const reads = watchAtlasReads(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network?c=FXA3')
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByText(/FXA3\s+is in\s+FIXTURE ALPHA/)).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'See where FXA3 sits' })).toBeVisible()
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toHaveAttribute('data-atlas-balls', '0')
  // the one read it needs happened, and it is an allowed one
  expect(reads.filter((read) => read.startsWith('/api/atlas/companies/FXA3'))).not.toHaveLength(0)
  assertSignedOutReads(reads)
  expect(errors).toEqual([])
})

test('a link to a region signed out (?z=) opens its panel from the page, with no read at all', async ({ page }) => {
  const errors = watchConsole(page)
  const reads = watchAtlasReads(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network?z=fx-zone-beta')
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: 'Fixture Beta' })).toBeVisible({ timeout: 30_000 })
  await expect(panel.getByText('Where its companies are')).toBeVisible()
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toHaveAttribute('data-atlas-balls', '0')
  // its panel is built from the overview on the page: no /zones read, nothing else
  expect(reads).toEqual([])
  expect(errors).toEqual([])
})

test('a searched company lights its region on the map, and a sign-up from there comes back to it', async ({ page }) => {
  await page.addInitScript(() => {
    const drawn: string[] = []
    ;(window as unknown as { drawnText: string[] }).drawnText = drawn
    const fillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, text: string, ...rest: [number, number, number?]) {
      drawn.push(text)
      return fillText.call(this, text, ...rest)
    } as typeof fillText
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  await expect(map).toBeVisible({ timeout: 30_000 })
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxa3')
  await page.getByRole('option', { name: /FXA3/ }).first().click()
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => page.evaluate(() => (window as unknown as { drawnText: string[] }).drawnText.join(''))).toContain('FXA3 is in FIXTURE ALPHA')
  // the map went there: with nothing selected, what a sign-up reopens is the region in view
  await page.getByRole('button', { name: 'Close details' }).click()
  await page.getByRole('button', { name: 'Earlier weeks: Pro' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', /z%3Dfx-zone-alpha$/)
})

test('the invite follows the map as it moves: its link lets go of a region left behind', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network')
  const map = page.getByRole('application', { name: /Relationship atlas/ })
  await expect(map).toBeVisible({ timeout: 30_000 })
  await page.getByRole('toolbar', { name: /^Regions, sized by/ }).getByRole('button', { name: /^Fixture Alpha,/ }).press('Enter')
  await page.getByRole('button', { name: 'Close details' }).click()
  for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: 'Zoom in' }).click()
  const link = page.locator('[data-atlas-density-invite]').getByRole('link', { name: 'Create account' })
  await expect(link).toHaveAttribute('href', /z%3Dfx-zone-alpha$/)
  await map.focus()
  await expect(async () => {
    await page.keyboard.press('ArrowRight')
    await expect(link).not.toHaveAttribute('href', /fx-zone-alpha/, { timeout: 100 })
  }).toPass({ timeout: 20_000 })
})

test('while a company is read its panel says so, and an answer that comes late is not shown for another', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/markets/network?c=FXA3')
  const panel = page.getByRole('complementary', { name: 'Details' })
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toBeVisible({ timeout: 30_000 })
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/atlas/companies/FXB3', async (route) => {
    await held
    await route.continue().catch(() => {})
  })
  const search = page.getByRole('combobox', { name: 'Search by name or code' }).first()
  await search.fill('fxb3')
  await page.getByRole('option', { name: /FXB3/ }).first().click()
  await expect(panel.getByRole('heading', { name: /Fixture Alpha Holding 3/ })).toHaveCount(0)
  await expect(panel.getByRole('status')).toBeVisible()
  await page.getByRole('toolbar', { name: /^Regions, sized by/ }).getByRole('button', { name: /^Fixture Gamma,/ }).press('Enter')
  await expect(panel.getByRole('heading', { name: 'Fixture Gamma' })).toBeVisible()
  release()
  await page.waitForTimeout(500)
  await expect(panel.getByRole('heading', { name: 'Fixture Gamma' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: /Fixture Beta Holding 3/ })).toHaveCount(0)
})
