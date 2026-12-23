import { expect, test } from '@playwright/test'

/*
 * Pages behind a feature of the backend's catalogue (lib/surfaces.ts): the Model Lab and the
 * alerts inbox. The fixture access answer (`access` in the preview cookie) stands in for an
 * account the feature is open to, one it is closed to, and an answer that cannot be read.
 */
const LAB_PAGES = [
  '/lab', '/lab/new', '/lab/runs', '/lab/runs/3f0e0f3c-6f0b-4b52-9c37-5d6b0e6a1c11', '/lab/compare', '/lab/features', '/lab/features/sets',
  '/lab/models', '/lab/models/panel', '/lab/models/ratings', '/lab/panels', '/lab/panels/new', '/lab/review', '/alerts',
  // An address the page itself refuses is closed like the others, before the page says anything.
  '/lab/theses/not-an-id', '/lab/runs/not-an-id', '/lab/panels/not-an-id', '/lab/models/not-an-id', '/lab/features/!!', '/lab/review/not-an-id',
]
/** The Lab's name, or a link into it as written in the page or in the data inside its scripts. */
const LAB_TRACE = /Model Lab|href(?:\\?":\\?"|=")\/(?:lab|alerts)/
/** The menu's own words for the closed destinations: nothing a browser receives may carry them. */
const HIDDEN_WORDS = ['Thesis and panel changes', 'Test ideas on history']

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

test('open to the account, the pages load and the menu gets both entries', async ({ page }) => {
  for (const path of ['/lab', '/lab/runs', '/alerts']) {
    const response = await page.request.get(path)
    expect(response.status(), path).toBe(200)
    // Open, the page carries what the closed one must not, in its scripts too.
    const html = await response.text()
    expect(html, path).toMatch(LAB_TRACE)
    expect(html.match(/<script[\s\S]*?<\/script>/g)!.join(''), path).toMatch(/href\\":\\"\/(?:lab|alerts)/)
  }
  const { links } = await (await page.request.get('/api/navigation')).json() as { links: { label: string; href: string }[] }
  expect(links.map(({ label, href }) => [label, href])).toEqual([['Alerts', '/alerts'], ['Model Lab', '/lab']])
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
  for (const path of ['/lab', '/alerts']) await expect(page.locator(`a[href^="${path}"]`)).toHaveCount(0)
  expect(await (await request.get('/sitemap.xml')).text()).not.toMatch(/\/(?:lab|alerts)\b/)
})
