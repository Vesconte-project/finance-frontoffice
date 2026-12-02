import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab home unit on its synthetic fixtures: the Lab frame, /lab and
 * /lab/review, in the states the fixtures "States" switcher
 * can force (MODEL_LAB_FIXTURES=true). Signed out is not reachable here: the
 * fixture source does not read a session.
 */

/** Sets the fixture state cookie the way the States switcher writes it, for this test's origin. */
async function preview(page: Page, state: string, depth?: string) {
  // Cookies do not carry a port: this reaches the app on whichever local port the run uses.
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  const cookies = [{ name: 'model_lab_preview', value: encodeURIComponent(state), url }]
  if (depth) cookies.push({ name: 'model_lab_depth', value: depth, url })
  await page.context().addCookies(cookies)
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test.describe('the Lab frame', () => {
  test('no Lab bar: one collection draws no tab row; the title row holds the allowance and New thesis', async ({ page }) => {
    await page.goto('/lab')
    // One collection is not a choice, so there is no tab row (FV-29), and no Alerts item.
    await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
    const title = page.locator('[data-lab-home-title]')
    await expect(title.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    await expect(title.locator('[data-allowance="meter"]').getByRole('img', { name: /^Allowance: [\d.]+ of 100 coins left, renews [A-Z][a-z]{2} \d{1,2}/ })).toBeVisible()
    await expect(title.getByRole('link', { name: 'New thesis' })).toHaveAttribute('href', '/lab/new')
    await expect(page.getByRole('link', { name: 'New thesis' })).toHaveCount(1)
    // The detail switch changes nothing on the home, so it is not here.
    await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  })

  for (const width of [390, 320]) {
    test(`at ${width} px the title row keeps New thesis and the allowance inside the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/lab')
      const title = page.locator('[data-lab-home-title]')
      const button = title.getByRole('link', { name: 'New thesis' })
      const meter = title.locator('[data-allowance="meter"]')
      await expect(button).toBeVisible()
      await expect(meter).toBeVisible()
      for (const box of [await button.boundingBox(), await meter.boundingBox()]) {
        expect(box).not.toBeNull()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      }
      // New thesis stays beside the title; the allowance takes its own line under them.
      const h1 = await title.getByRole('heading', { level: 1 }).boundingBox()
      expect(Math.abs((await button.boundingBox())!.y - h1!.y)).toBeLessThan(h1!.height)
      expect((await meter.boundingBox())!.y).toBeGreaterThan(h1!.y + h1!.height - 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    })
  }

  test('the old addresses open their new place', async ({ page }) => {
    await page.goto('/models')
    await expect(page).toHaveURL(/\/lab$/)
    await page.goto('/models/alerts')
    await expect(page).toHaveURL(/\/alerts$/)
    await page.goto('/models/compare')
    await expect(page).toHaveURL(/\/lab$/)
  })

  test('the old addresses redirect permanently and keep their query string', async ({ request }) => {
    const response = await request.get('/models/new?idea=momentum&edit=1', { maxRedirects: 0 })
    expect(response.status()).toBe(308)
    const location = new URL(response.headers()['location'] ?? '', 'http://x')
    expect(location.pathname).toBe('/lab/new')
    expect(location.search).toBe('?idea=momentum&edit=1')
  })

  test('a free account reads its plan, how long Pro results are kept, and where the plans are', async ({ page }) => {
    await preview(page, 'plan=free')
    await page.goto('/lab')
    const free = page.locator('[data-allowance="free"]:visible')
    await expect(free).toContainText('Free plan')
    await expect(free).toContainText(/Pro results kept until [A-Z][a-z]{2} \d{1,2}, \d{4}/)
    await expect(free.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
  })

  test('an admin reads a budget and a tab row with a choice: Theses and Review', async ({ page }) => {
    await preview(page, 'role=admin', 'lab')
    await page.goto('/lab')
    await expect(page.locator('[data-allowance="meter"]:visible').getByRole('img', { name: /^Budget: / })).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Model Lab' })
    await expect(nav.getByRole('link')).toHaveText(['Theses', 'Review'])
    await expect(nav.getByRole('link', { name: 'Theses' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('radiogroup')).toHaveCount(0)
  })
})

test.describe('the home', () => {
  test('answers each thesis with marks: path, return after costs, freshness; checks once as not built', async ({ page }) => {
    await page.goto('/lab')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    const first = list.locator('a[href^="/lab/theses/"]').first()
    await expect(first.getByRole('img', { name: /checks hold/ })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'All your theses' }).locator('[data-missing-value][data-reason="Not built yet"]')).toHaveCount(1)
    await expect(first.getByRole('img', { name: 'Path after costs against the benchmark' })).toBeVisible()
    await expect(first).toContainText(/[+−]\d+\.\d%\s*vs [+−]\d+\.\d%/)
    await expect(first.locator('time')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/)
    // No lede under the title; one shared footnote at the foot.
    await expect(page.locator('[data-past-data-note]')).toHaveText('Past data only. Not a forecast, not advice.')
  })

  test('filtered to nothing offers Clear filters with focus back on the search', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/lab')
    const rows = page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/lab/theses/"]')
    // The fixture world is shared by the run: a composer test may have added a thesis.
    const all = await rows.count()
    expect(all).toBeGreaterThanOrEqual(12)
    await page.getByLabel('Search theses').fill('nothing like this')
    const empty = page.locator('[data-prompt-panel][data-status="empty"]')
    await expect(empty.getByRole('heading', { name: 'No theses match', level: 3 })).toBeVisible()
    await empty.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.getByLabel('Search theses')).toBeFocused()
    await expect(rows).toHaveCount(all)
  })

  test('many theses: drafts are not tested, a missing value is the dashed mark with its reason', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/lab')
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    await expect(list.locator('[data-missing-value][data-reason="Not tested"]')).toHaveCount(2)
    // Two summaries lack returns or a path, and a thesis whose latest run is a set has no figures to show.
    await expect(list.locator('[data-missing-value][data-reason="Not calculated"]')).toHaveCount(4)
    await expect(list.locator('[data-missing-value][data-reason="Not known"]')).toHaveCount(1)
    await page.getByRole('radio', { name: 'Return' }).click()
    const returns = await list.locator('a[href^="/lab/theses/"] [data-return]').allTextContents()
    const values = returns.map((r) => Number(r.replace('−', '-').replace(/[^\d.+-]/g, '')))
    expect(values.length).toBeGreaterThan(5)
    expect([...values].sort((a, b) => b - a)).toEqual(values)
    const status = page.getByRole('group', { name: 'Status' })
    await status.getByRole('button', { name: /Drafts/ }).click()
    await expect(list.locator('a[href^="/lab/theses/"]')).toHaveCount(2)
  })

  test('unread alerts are one link into the site inbox, never a second list; a failed inbox says so in its place', async ({ page }) => {
    // The busy inbox: other specs mark the default inbox read on this shared fixture world.
    await preview(page, 'alerts=many')
    await page.goto('/lab')
    const link = page.locator('[data-alerts-link]')
    await expect(link).toHaveAttribute('href', '/alerts?show=unread')
    await expect(link).toContainText(/\d+ unread alerts?/)
    await expect(link.getByRole('img', { name: /^(OK|Warning|Problem)$/ }).first()).toBeVisible()
    await expect(page.locator('[data-alert-id]')).toHaveCount(0)
    await preview(page, 'alerts=fail')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Alerts didn’t load', level: 3 })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Theses', exact: true })).toBeVisible()
    await preview(page, 'alerts=closed')
    await page.reload()
    await expect(page.locator('[data-alerts-link]')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Alerts didn’t load' })).toHaveCount(0)
  })

  test('first use draws the example as a row and offers the ideas', async ({ page }) => {
    await preview(page, 'account=empty')
    await page.goto('/lab')
    const example = page.getByRole('region', { name: 'A thesis and its run' })
    await expect(example.getByText('Example', { exact: true })).toBeVisible()
    await expect(example.getByRole('list', { name: 'The five checks' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Start from an idea' }).getByRole('link')).toHaveCount(4)
    await expect(page.getByRole('link', { name: 'Compare' })).toHaveCount(0)
  })
})

test.describe('review', () => {
  test('closed to investors on a PromptPanel page', async ({ page }) => {
    await page.goto('/lab/review')
    await expect(page.getByRole('heading', { name: 'Not open to your account', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open theses' })).toHaveAttribute('href', '/lab')
  })

  test('one page, no tabs: shared theses, then candidates with their review state and no check marks', async ({ page }) => {
    await preview(page, 'role=admin', 'lab')
    await page.goto('/models/admin?tab=candidates')
    await expect(page).toHaveURL(/\/lab\/review/)
    await expect(page.getByRole('heading', { name: 'Review', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Admin sections' })).toHaveCount(0)
    const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
    expect(headings.indexOf('Shared theses')).toBeLessThan(headings.indexOf('Candidates'))
    await expect(page.getByText('Approval happens in the backoffice.')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Readiness', exact: true })).toHaveCount(0)
    await expect(page.getByText(/^(Waiting for approval|Approved|Declined)$/).first()).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Model Lab' }).getByRole('link', { name: 'Review' })).toHaveAttribute('aria-current', 'page')
  })

  test('an empty account has an empty state in each block', async ({ page }) => {
    await preview(page, 'role=admin;account=empty', 'lab')
    await page.goto('/lab/review')
    await expect(page.getByRole('heading', { name: 'Nothing shared yet', level: 3 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'No candidates yet', level: 3 })).toBeVisible()
  })
})

test('no page of the unit scrolls sideways at 320 px, and none logs an error', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 320, height: 568 })
  await preview(page, 'account=many;role=admin', 'lab')
  for (const path of ['/lab', '/lab/review', '/alerts']) {
    await page.goto(path)
    expect(await overflow(page), path).toBeLessThanOrEqual(0)
  }
  expect(errors).toEqual([])
})
