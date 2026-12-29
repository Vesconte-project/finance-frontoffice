import { expect, test } from '@playwright/test'

/*
 * Pages behind a feature of the backend's catalogue (lib/surfaces.ts): the Model Lab and the
 * alerts inbox. The fixture access answer (`access` in the preview cookie) stands in for an
 * account the feature is open to, one it is closed to, a reader with no session once it is
 * released, and an answer that cannot be read. `plan=free` is the account that has no right to
 * a released feature.
 */
const LAB_PAGES = [
  '/lab', '/lab/new', '/lab/new/money', '/lab/questions', '/lab/measures', '/lab/runs', '/lab/runs/3f0e0f3c-6f0b-4b52-9c37-5d6b0e6a1c11', '/lab/compare', '/lab/features', '/lab/features/sets',
  '/lab/models', '/lab/models/panel', '/lab/models/ratings', '/lab/review', '/alerts',
  // An address the page itself refuses is closed like the others, before the page says anything.
  '/lab/theses/not-an-id', '/lab/runs/not-an-id', '/lab/models/not-an-id', '/lab/features/!!', '/lab/review/not-an-id',
]
/** The Lab's name, or a link into it as written in the page or in the data inside its scripts. */
const LAB_TRACE = /Model Lab|href(?:\\?":\\?"|=")\/(?:lab|alerts)/
/** The menu's own words for the closed destinations: nothing a browser receives may carry them. */
const HIDDEN_WORDS = ['Thesis and panel changes', 'Test ideas on history', 'Your figures, your order']

for (const state of ['closed', 'unreadable'] as const) {
  test.describe(`access ${state}`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: 'model_lab_preview', value: `access=${state}`, url: baseURL! }])
    })

    if (state === 'closed') {
      test('every page answers the same 404 as an address with no page', async ({ page }) => {
        for (const path of LAB_PAGES) {
          const response = await page.request.get(path)
          expect(response.status(), path).toBe(404)
          const html = await response.text()
          expect(html, path).toContain('<title>Not found · Vesconte</title>')
          // The whole response, scripts included: no other title, not the Lab's name and no link into it.
          // Next still sends a page's loading skeleton inside the scripts: shapes, with a label for screen readers.
          expect([...new Set(html.match(/[^"<>]+ · Vesconte/g))], path).toEqual(['Not found · Vesconte'])
          expect(html, path).not.toMatch(LAB_TRACE)
          expect(html.replace(/<script[\s\S]*?<\/script>/g, ''), path).not.toMatch(/Alerts|Lab\b/)
        }
        expect((await page.goto('/lab'))?.status()).toBe(404)
        await expect(page).toHaveTitle('Not found · Vesconte')
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page doesn’t exist')
        await expect(page.locator('[data-prompt-panel]').getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/')
      })

      test('its API answers 404, whatever is asked, and the menu gets no entry', async ({ page: { request } }) => {
        for (const path of ['viewer', 'theses', 'no-such-thing']) expect((await request.get(`/api/model-lab/${path}`)).status(), path).toBe(404)
        const refused = await request.post('/api/model-lab/runs', { data: { any: 'thing' } })
        expect(refused.status()).toBe(404)
        expect(await refused.text()).toBe('')
        const navigation = await request.get('/api/navigation')
        expect(navigation.status()).toBe(200)
        expect(await navigation.json()).toEqual({ links: [] })
      })
    } else {
      test('the page says it did not respond, and nothing opens', async ({ page }) => {
        for (const path of ['/lab', '/alerts']) {
          await page.goto(path)
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Model Lab didn’t respond')
          await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
        }
        expect((await page.request.get('/api/model-lab/viewer')).status()).toBe(503)
        expect((await page.request.get('/api/navigation')).status()).toBe(503)
      })
    }
  })
}

test.describe('released, a reader with no session', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: 'model_lab_preview', value: 'access=signed-out', url: baseURL! }])
  })

  test('every page sends to sign in and back to the address asked for, before it sends anything of its own', async ({ page: { request } }) => {
    for (const path of [...LAB_PAGES, '/lab/new/money?job=beat&step=target', '/lab/runs?job=beat']) {
      const response = await request.get(path, { maxRedirects: 0 })
      expect(response.status(), path).toBe(307)
      expect(response.headers().location, path).toBe(`/sign-in?redirect_url=${encodeURIComponent(path)}`)
      expect(await response.text(), path).not.toMatch(LAB_TRACE)
    }
    expect((await request.get('/api/model-lab/viewer')).status()).toBe(401)
    // An address with no page is still a 404: only the released pages say where they are.
    expect((await request.get('/lab/no-such-page', { maxRedirects: 0 })).status()).toBe(404)
  })

  test('a static page asks for the links when Today opens, and a click on one goes to sign in', async ({ page }) => {
    const asked: number[] = []
    page.on('response', (response) => { if (new URL(response.url()).pathname === '/api/navigation') asked.push(response.status()) })
    await page.goto('/pricing')
    await expect(page.locator('.site-header').getByRole('link', { name: 'Join' })).toBeVisible({ timeout: 15_000 })
    expect(asked).toEqual([])
    const today = page.locator('.site-header').getByRole('button', { name: 'Today' })
    const tiles = page.locator('#site-header-menu [data-menu-tile]')
    await today.click()
    await expect(tiles).toHaveCount(8)
    expect(await tiles.evaluateAll((all) => all.slice(5).map((tile) => [tile.getAttribute('aria-label'), tile.getAttribute('href')])))
      .toEqual([['Companies', '/companies'], ['Alerts', '/alerts'], ['Model Lab', '/lab']])
    // The answer is kept: another opening asks nothing.
    await today.click()
    await expect(today).toHaveAttribute('aria-expanded', 'false')
    await today.click()
    await expect(tiles).toHaveCount(8)
    expect(asked).toEqual([200])
    await page.locator('#site-header-menu').getByRole('link', { name: 'Model Lab', exact: true }).click()
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=%2Flab$/)
  })

  test('the phone menu of a company page lists them with the site', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/stocks/QAS')
    await page.locator('[data-ticker-mobile-menu-trigger]:visible').click()
    const site = page.getByRole('dialog', { name: 'Menu' }).getByRole('navigation', { name: 'Site' })
    await expect(site.getByRole('link', { name: 'Model Lab', exact: true })).toHaveAttribute('href', '/lab')
    await expect(site.getByRole('link', { name: 'Alerts', exact: true })).toHaveAttribute('href', '/alerts')
  })
})

test('released, an account with no plan finds the pages the visitor was shown, and what its plan leaves out', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'plan=free', url: baseURL! }])
  for (const path of ['/lab/new/money', '/lab/runs', '/alerts']) expect((await page.request.get(path)).status(), path).toBe(200)
  const { links } = await (await page.request.get('/api/navigation')).json() as { links: { href: string }[] }
  expect(links.map(({ href }) => href)).toEqual(['/companies', '/alerts', '/lab'])
  // The address the sign-in returns to.
  expect((await page.goto('/lab'))?.status()).toBe(200)
  await expect(page).toHaveTitle('Model Lab · Vesconte')
  await expect(page.locator('[data-allowance="free"]')).toContainText('Free plan')
})

test('a menu that got no answer asks again the next time it opens', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=unreadable', url: baseURL! }])
  await page.goto('/pricing')
  await expect(page.locator('.site-header').getByRole('link', { name: 'Join' })).toBeVisible({ timeout: 15_000 })
  const today = page.locator('.site-header').getByRole('button', { name: 'Today' })
  const tiles = page.locator('#site-header-menu [data-menu-tile]')
  const failed = page.waitForResponse('**/api/navigation')
  await today.click()
  expect((await failed).status()).toBe(503)
  await expect(tiles).toHaveCount(5)
  await today.click()
  await expect(today).toHaveAttribute('aria-expanded', 'false')
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=signed-out', url: baseURL! }])
  await today.click()
  await expect(tiles).toHaveCount(8)
})

test('closed, a visitor who opens Today gets the site’s own destinations and no more', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  await page.goto('/pricing')
  await expect(page.locator('.site-header').getByRole('link', { name: 'Join' })).toBeVisible({ timeout: 15_000 })
  const answer = page.waitForResponse('**/api/navigation')
  await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
  expect(await (await answer).json()).toEqual({ links: [] })
  await expect(page.locator('#site-header-menu [data-menu-tile]')).toHaveCount(5)
})

test('a 404 has one header and one main, wherever the page that refused sits', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  // Refused by a layout, by a page inside the shell, and two addresses with no page.
  for (const path of ['/lab/runs', '/alerts', '/calendar/no-such-category', '/lab/no-such-page', '/no-such-page']) {
    expect((await page.goto(path))?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('This page doesn’t exist')
    await expect(page.locator('main'), path).toHaveCount(1)
    await expect(page.locator('header.site-header'), path).toHaveCount(1)
    await expect(page, path).toHaveTitle('Not found · Vesconte')
    await expect(page.locator('meta[name="robots"][content^="noindex"]').first(), path).toBeAttached()
  }
})

test('open to the account, the pages load and the menu gets every entry', async ({ page }) => {
  for (const path of ['/lab', '/lab/runs', '/alerts']) {
    const response = await page.request.get(path)
    expect(response.status(), path).toBe(200)
    // Open, the page carries what the closed one must not, in its scripts too.
    const html = await response.text()
    expect(html, path).toMatch(LAB_TRACE)
    expect(html.match(/<script[\s\S]*?<\/script>/g)!.join(''), path).toMatch(/href\\":\\"\/(?:lab|alerts)/)
  }
  const { links } = await (await page.request.get('/api/navigation')).json() as { links: { label: string; href: string }[] }
  expect(links.map(({ label, href }) => [label, href])).toEqual([['Companies', '/companies'], ['Alerts', '/alerts'], ['Model Lab', '/lab']])
})

test('public pages never receive an entry of a page behind a feature', async ({ page, request }) => {
  const received: Promise<{ url: string; body: string }>[] = []
  page.on('response', (response) => {
    if (!/script|document|fetch|xhr/.test(response.request().resourceType()) || new URL(response.url()).hostname !== 'localhost') return
    received.push(response.text().then((body) => ({ url: response.url(), body }), () => ({ url: response.url(), body: '' })))
  })
  for (const path of ['/', '/picks/weekly']) await page.goto(path, { waitUntil: 'load' })
  const bodies = await Promise.all(received)
  expect(bodies.length).toBeGreaterThan(5)
  for (const { url, body } of bodies) for (const words of HIDDEN_WORDS) expect(body.includes(words), `${url}: ${words}`).toBe(false)
  for (const path of ['/lab', '/alerts', '/companies']) await expect(page.locator(`a[href^="${path}"]`)).toHaveCount(0)
  expect(await (await request.get('/sitemap.xml')).text()).not.toMatch(/\/(?:lab|alerts|companies)\b/)
})
