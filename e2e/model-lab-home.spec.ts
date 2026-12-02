import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab home unit on its synthetic fixtures: the Lab frame, /models,
 * /models/compare and /models/admin, in the states the fixtures "States" switcher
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
  test('draws the allowance as a length with its renewal, and the unread count', async ({ page }) => {
    await page.goto('/models')
    const meter = page.locator('[data-allowance="meter"]')
    await expect(meter.getByRole('img', { name: /^Allowance: [\d.]+ of 100 coins left, renews [A-Z][a-z]{2} \d{1,2}/ })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Model Lab' }).getByRole('link', { name: /^Alerts \(\d+\)$/ })).toBeVisible()
  })

  test('a free account reads its plan, how long Pro results are kept, and where the plans are', async ({ page }) => {
    await preview(page, 'plan=free')
    await page.goto('/models')
    const free = page.locator('[data-allowance="free"]')
    await expect(free).toContainText('Free plan')
    await expect(free).toContainText(/Pro results kept until [A-Z][a-z]{2} \d{1,2}, \d{4}/)
    await expect(free.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
  })

  test('an admin reads a budget and the Admin page in the navigation', async ({ page }) => {
    await preview(page, 'role=admin', 'lab')
    await page.goto('/models')
    await expect(page.locator('[data-allowance="meter"]').getByRole('img', { name: /^Budget: / })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Model Lab' }).getByRole('link', { name: 'Admin' })).toBeVisible()
  })
})

test.describe('the home', () => {
  test('answers each thesis with marks: checks, path, return after costs, freshness', async ({ page }) => {
    await page.goto('/models')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    const first = list.locator('a[href^="/models/theses/"]').first()
    await expect(first.getByRole('img', { name: /^\d of 5 checks hold$/ })).toBeVisible()
    await expect(first.getByRole('img', { name: 'Path after costs against the benchmark' })).toBeVisible()
    await expect(first).toContainText(/[+−]\d+\.\d%\s*vs [+−]\d+\.\d%/)
    await expect(first.locator('time')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/)
    // No lede under the title; one shared footnote at the foot.
    await expect(page.locator('[data-past-data-note]')).toHaveText('Past data only. Not a forecast, not advice.')
  })

  test('the checks strip filters the list, and filtered to nothing offers Clear filters with focus back on the search', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/models')
    const rows = page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/models/theses/"]')
    // The fixture world is shared by the run: a composer test may have added a thesis.
    const all = await rows.count()
    expect(all).toBeGreaterThanOrEqual(12)
    const band = page.getByRole('region', { name: 'All your theses' })
    const four = band.getByRole('button', { name: /^4 of 5 checks hold: \d+ theses?$/ })
    const count = Number((await four.getAttribute('aria-label'))?.match(/: (\d+)/)?.[1])
    await four.click()
    await expect(four).toHaveAttribute('aria-pressed', 'true')
    await expect(rows).toHaveCount(count)
    await page.getByLabel('Search theses').fill('nothing like this')
    const empty = page.locator('[data-prompt-panel][data-status="empty"]')
    await expect(empty.getByRole('heading', { name: 'No theses match', level: 3 })).toBeVisible()
    await empty.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.getByLabel('Search theses')).toBeFocused()
    await expect(rows).toHaveCount(all)
    await expect(four).toHaveAttribute('aria-pressed', 'false')
  })

  test('many theses: drafts are not tested, a missing value is the dashed mark with its reason', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/models')
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    await expect(list.locator('[data-missing-value][data-reason="Not tested"]')).toHaveCount(2)
    await expect(list.locator('[data-missing-value][data-reason="Not calculated"]')).toHaveCount(2)
    await expect(list.locator('[data-missing-value][data-reason="Not known"]')).toHaveCount(1)
    await page.getByRole('radio', { name: 'Return' }).click()
    const returns = await list.locator('a[href^="/models/theses/"] [data-return]').allTextContents()
    const values = returns.map((r) => Number(r.replace('−', '-').replace(/[^\d.+-]/g, '')))
    expect(values.length).toBeGreaterThan(5)
    expect([...values].sort((a, b) => b - a)).toEqual(values)
    const status = page.getByRole('group', { name: 'Status' })
    await status.getByRole('button', { name: /Drafts/ }).click()
    await expect(list.locator('a[href^="/models/theses/"]')).toHaveCount(2)
  })

  test('the alerts feed shows what changed in the inbox marks, and a failed inbox says so in its place', async ({ page }) => {
    // The busy inbox: other specs mark the default inbox read on this shared fixture world.
    await preview(page, 'alerts=many')
    await page.goto('/models')
    const feed = page.getByRole('region', { name: 'Since you last looked' })
    await expect(feed.getByRole('img', { name: /^(OK|Warning|Problem)$/ }).first()).toBeVisible()
    await expect(feed.getByRole('link', { name: /^\d+ unread$/ })).toHaveAttribute('href', '/models/alerts')
    await preview(page, 'alerts=fail')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Alerts didn’t load', level: 3 })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Theses', exact: true })).toBeVisible()
    await preview(page, 'alerts=closed')
    await page.reload()
    await expect(page.getByRole('region', { name: 'Since you last looked' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Alerts didn’t load' })).toHaveCount(0)
  })

  test('first use draws the example as a row and offers the ideas', async ({ page }) => {
    await preview(page, 'account=empty')
    await page.goto('/models')
    const example = page.getByRole('region', { name: 'A thesis and its test' })
    await expect(example.getByText('Example', { exact: true })).toBeVisible()
    await expect(example.getByRole('img', { name: '3 of 5 checks hold' })).toBeVisible()
    await expect(example.getByRole('list', { name: 'The five checks' }).getByRole('img', { name: 'Does not hold' })).toHaveCount(1)
    await expect(page.getByRole('region', { name: 'Start from an idea' }).getByRole('link')).toHaveCount(4)
    await expect(page.getByRole('link', { name: 'Compare' })).toHaveCount(0)
  })
})

test.describe('compare', () => {
  test('the picker draws each thesis, caps at four and waits for two', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/models/compare')
    const boxes = page.getByRole('checkbox')
    const button = page.getByRole('button', { name: 'Compare', exact: true })
    await expect(button).toBeDisabled()
    for (const i of [0, 1, 2, 3]) await boxes.nth(i).check()
    await expect(boxes.nth(4)).toBeDisabled()
    await expect(page.getByText('4 of 4 picked')).toBeVisible()
    await button.click()
    await expect(page).toHaveURL(/ids=/)
    const checks = page.getByRole('list', { name: 'Each check for each thesis' })
    // The "Checks hold" row plus the five checks, each with a mark per thesis.
    await expect(checks.locator(':scope > li')).toHaveCount(6)
    await expect(checks.getByRole('img', { name: /^(Holds|Partly|Does not hold)$/ })).toHaveCount(20)
    // Each check's findings open from its row and close again.
    const toggle = checks.locator('summary').first()
    await expect(toggle.getByText('Show findings')).toBeVisible()
    await expect(toggle.getByText('Hide findings')).toBeHidden()
    await toggle.click()
    await expect(toggle.getByText('Hide findings')).toBeVisible()
    await expect(checks.locator('details[open] li')).toHaveCount(4)
    await expect(page.getByRole('img', { name: /^Return after costs [+−]/ })).toHaveCount(4)
    await expect(page.getByRole('img', { name: 'Each thesis and the benchmark, after costs' })).toBeVisible()
    await page.getByRole('link', { name: 'Choose again' }).click()
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(4)
  })

  test('fewer than two tested theses is an empty state that leads to a test; a bad address is not found', async ({ page }) => {
    await preview(page, 'account=empty')
    await page.goto('/models/compare')
    await expect(page.getByRole('heading', { name: 'Two tested theses needed', level: 3 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Test a thesis' })).toHaveAttribute('href', '/models/new')
    await page.goto('/models/compare?ids=nope')
    await expect(page.getByRole('heading', { name: 'Not in your Model Lab', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Choose again' })).toBeVisible()
  })
})

test.describe('admin', () => {
  test('closed to investors on a PromptPanel page', async ({ page }) => {
    await page.goto('/models/admin')
    await expect(page.getByRole('heading', { name: 'Not open to your account', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open theses' })).toHaveAttribute('href', '/models')
  })

  test('candidates show readiness marks and their review state', async ({ page }) => {
    await preview(page, 'role=admin', 'lab')
    await page.goto('/models/admin?tab=candidates')
    await expect(page.getByText('Approval happens in the backoffice.')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Readiness', exact: true }).first().getByRole('img')).toHaveCount(5)
    await expect(page.getByText(/^(Waiting for approval|Approved|Declined)$/).first()).toBeVisible()
  })

  test('an empty account has an empty state on each tab', async ({ page }) => {
    await preview(page, 'role=admin;account=empty', 'lab')
    await page.goto('/models/admin')
    await expect(page.getByRole('heading', { name: 'Nothing shared yet', level: 3 })).toBeVisible()
    await page.getByRole('link', { name: 'Candidates' }).click()
    await expect(page.getByRole('heading', { name: 'No candidates yet', level: 3 })).toBeVisible()
  })
})

test('no page of the unit scrolls sideways at 320 px, and none logs an error', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 320, height: 568 })
  await preview(page, 'account=many;role=admin', 'lab')
  for (const path of ['/models', '/models/compare', '/models/admin', '/models/admin?tab=candidates']) {
    await page.goto(path)
    expect(await overflow(page), path).toBeLessThanOrEqual(0)
  }
  await page.goto('/models/compare')
  for (const i of [0, 1, 2]) await page.getByRole('checkbox').nth(i).check()
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Each check for each thesis' })).toBeVisible()
  expect(await overflow(page), 'compare').toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})
