import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'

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
  test('no Lab bar and no row of places: the eyebrow, then the title row with the allowance and New thesis', async ({ page }) => {
    await page.goto('/lab')
    // Round-3 HomeMap "1.3" (FV-32): no Lab-wide tab row; "Model Lab" is the eyebrow above the title (FV-29: no bar).
    await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
    await expect(page.locator('main nav').filter({ hasText: 'Lab home' })).toHaveCount(0)
    await expect(page.locator('[data-lab-eyebrow]')).toHaveText('Model Lab')
    // Every Lab place is reached from where the boards link it: the home links to Runs, New thesis, the Feature Lab (HomeMap) and Models.
    for (const href of ['/lab/runs', '/lab/new', '/lab/features', '/lab/models']) await expect(page.locator(`main a[href^="${href}"]`).first()).toBeVisible()
    await page.locator('[data-feature-lab-link]').click()
    await expect(page).toHaveURL(/\/lab\/features$/)
    await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
    // Models, whose board opens with the eyebrow, leads back to the home through it.
    await page.goto('/lab/models')
    await page.locator('[data-lab-eyebrow]').getByRole('link', { name: 'Model Lab' }).click()
    await expect(page).toHaveURL(/\/lab$/)
    await expect(page.locator('[data-review-link]')).toHaveCount(0)
    const title = page.locator('[data-lab-home-title]')
    await expect(title.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    await expect(title.locator('[data-allowance="meter"]').getByRole('img', { name: /^Allowance: [\d.]+ of 100 coins left, renews [A-Z][a-z]{2} \d{1,2}/ })).toBeVisible()
    await expect(title.getByRole('link', { name: 'New thesis' })).toHaveAttribute('href', '/lab/new')
    // The title row's action is the one entry; the places line does not repeat it.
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

  test('an admin reads a budget and finds Review on the Lab home', async ({ page }) => {
    await preview(page, 'role=admin', 'lab')
    await page.goto('/lab')
    await expect(page.locator('[data-allowance="meter"]:visible').getByRole('img', { name: /^Budget: / })).toBeVisible()
    // ADMIN_REVIEW_SERVED since F5.1: with no row of places (FV-32), Review is a link in the home's title row.
    const review = page.locator('[data-lab-home-title]').getByRole('link', { name: 'Review' })
    await expect(review).toHaveAttribute('href', '/lab/review')
    await review.click()
    await expect(page.getByRole('heading', { name: 'Review', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  })
})

test.describe('the home', () => {
  test('groups theses by job, each with its mark, its latest run and its kept count', async ({ page }) => {
    await page.goto('/lab')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    await expect(page.locator('[data-home-stats]')).toHaveText(/^\d+ theses? · \d+ kept$/)
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    // One group per job, in the catalogue's order; a thesis whose sentence derives no job comes last.
    await expect(list.locator('[data-job-group]').first()).toHaveAttribute('data-job-group', 'beat')
    await expect(list.getByRole('heading', { name: 'Beat a benchmark', level: 2 })).toBeVisible()
    await expect(list.locator('[data-job-group]').last()).toHaveAttribute('data-job-group', 'none')
    const beat = list.locator('[data-job-group="beat"]')
    await expect(beat.getByRole('link', { name: 'Runs of Beat a benchmark' })).toHaveAttribute('href', '/lab/runs?job=beat')
    const row = list.locator('a[href^="/lab/theses/"]').filter({ hasText: 'Cheap, profitable' }).first()
    await expect(row.locator('[data-family]')).toHaveAttribute('data-family', 'value')
    await expect(row.locator('[data-latest-run] time')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/)
    await expect(row.locator('[data-latest-run]')).toContainText(/[+−]\d+\.\d%\s*vs [+−]\d+\.\d%/)
    await expect(row.locator('[data-kept]')).toHaveText('Kept')
    // No check counts, no lede; one shared footnote at the foot.
    expect(await list.innerText()).not.toMatch(/checks hold|\d+ ?\/ ?5\b/)
    await expect(page.locator('[data-past-data-note]')).toHaveText('Past data only. Not a forecast, not advice.')
  })

  test('a thesis row prints the same after-costs figure as Recent runs and the Runs table for the same run (served in percent)', async ({ page }) => {
    const figure = /[+−]\d+\.\d%/
    const read = (s: string | null) => s?.match(figure)?.[0] ?? null
    await page.goto('/lab')
    // Each thesis row's run and its figure; a set has none (per variant).
    const rows = new Map<string, string | null>()
    for (const row of await page.locator('[data-thesis-run]').all()) rows.set((await row.getAttribute('data-thesis-run'))!, read(await row.locator('[data-latest-run]').innerText()))
    const jobs = await page.locator('[data-job-group]').evaluateAll((groups) => groups.map((g) => g.getAttribute('data-job-group')).filter((j) => j && j !== 'none'))
    let compared = 0
    const recent = page.getByRole('region', { name: 'Recent runs' })
    for (const link of await recent.locator('[data-recent-run]').all()) {
      const run = (await link.getAttribute('data-recent-run'))!
      if (!rows.has(run)) continue
      expect(rows.get(run), `Recent runs, run ${run}`).toBe(read(await link.innerText()))
      if (rows.get(run) !== null) compared++
    }
    for (const job of jobs) {
      await page.goto(`/lab/runs?job=${job}`)
      for (const row of await page.locator('[data-run-row]').all()) {
        const run = (await row.getAttribute('data-run-row'))!
        if (!rows.has(run)) continue
        // The return after costs is the first number column of the row.
        expect(rows.get(run), `Runs table, run ${run}`).toBe(read(await row.locator('td.text-right.font-mono').first().innerText()))
        if (rows.get(run) !== null) compared++
      }
    }
    // Not an empty proof: the default fixtures have a single completed run on both lists.
    expect(compared).toBeGreaterThan(0)
  })

  test('the kept models are counted and split by job; the recent runs are one job, with links to the others', async ({ page }) => {
    await page.goto('/lab')
    const kept = page.getByRole('region', { name: 'Kept models' })
    await expect(kept.locator('[data-kept-count]')).toHaveText('3')
    await expect(kept.getByRole('heading', { level: 3 })).toHaveText(['Beat a benchmark', 'Go up'])
    await expect(kept.getByRole('link', { name: 'Models', exact: true })).toHaveAttribute('href', '/lab/models')
    const recent = page.getByRole('region', { name: 'Recent runs' })
    await expect(recent.getByRole('heading', { level: 3 })).toHaveCount(1)
    await expect(recent.locator('[data-runs-link]')).toHaveAttribute('href', /^\/lab\/runs\?job=[a-z_]+$/)
    await expect(recent.locator('[data-runs-link]')).toHaveText(/^Runs · \d+$/)
    // Never a list of every run.
    await expect(page.getByRole('link', { name: /^All runs/ })).toHaveCount(0)
  })

  test('before the run index is installed, recent runs say so with their tag; a failed read says so in its place', async ({ page }) => {
    await preview(page, 'runIndex=absent')
    await page.goto('/lab')
    const recent = page.getByRole('region', { name: 'Recent runs' })
    // The tag's word and its reason share one element (the reason is for screen readers).
    await expect(recent).toHaveAttribute('data-recent-runs', 'not-open')
    await expect(recent.getByText(/^Not yet\b/).first()).toBeVisible()
    await expect(page.getByRole('region', { name: 'Theses', exact: true })).toBeVisible()
    await preview(page, 'runIndex=fail')
    await page.reload()
    await expect(page.getByRole('region', { name: 'Recent runs' }).locator('[data-prompt-panel][data-status="error"]')).toBeVisible()
  })

  test('many theses: a job group shows three and opens the rest; drafts are not tested', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/lab')
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    const beat = list.locator('[data-job-group="beat"]')
    await expect(beat.locator('a[href^="/lab/theses/"]:visible')).toHaveCount(3)
    await beat.getByText(/^Show \d+ more$/).click()
    expect(await beat.locator('a[href^="/lab/theses/"]:visible').count()).toBeGreaterThan(3)
    await expect(list.locator('[data-missing-value][data-reason="Not tested"]')).toHaveCount(2)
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

  test('first use draws the example as a row, offers the ideas and the jobs a run can do', async ({ page }) => {
    await preview(page, 'account=empty')
    await page.goto('/lab')
    const example = page.getByRole('region', { name: 'A thesis and its run' })
    await expect(example.getByText('Example', { exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Start from an idea' }).getByRole('link')).toHaveCount(4)
    const jobs = page.getByRole('region', { name: 'Start by job' })
    await expect(jobs.locator('[data-job="beat"]')).toContainText('Available')
    // A job the platform serves as not built yet carries its tag (its reason is for screen readers).
    await expect(jobs.locator('[data-job="size"]').getByText(/^Not yet\b/).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Compare' })).toHaveCount(0)
  })

  test('at 390 px: one column, theses then recent runs then kept models, inside one screen plus a fold', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/lab')
    const y = async (name: string, exact = false) => (await page.getByRole('region', { name, exact }).boundingBox())!.y
    const theses = await y('Theses', true)
    const recent = await y('Recent runs')
    const kept = await y('Kept models')
    expect(theses).toBeLessThan(recent)
    expect(recent).toBeLessThan(kept)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    // The budget is for four theses, whatever earlier specs added to the shared fixture world (the
    // flow spec adds one): rows past the fourth are taken off, a missing fourth is added at the
    // tallest row's height. A new job group's heading stays counted, so this only ever errs strict.
    const rows = await page.locator('[data-thesis-row]').evaluateAll((all) => all.filter((r) => r.checkVisibility()).map((r) => r.getBoundingClientRect().height))
    expect(rows.length).toBeGreaterThanOrEqual(3)
    const extra = rows.length >= 4 ? rows.slice(4).reduce((sum, h) => sum + h, 0) : -(4 - rows.length) * Math.max(...rows)
    const note = await page.locator('[data-past-data-note]').boundingBox()
    expect(note!.y - extra, `${rows.length} theses`).toBeLessThanOrEqual(1700)
  })
})

test('every Lab page opens 16–56 px below the site header, at 1440 and 390 px (round-3 boards: about 32–48 px)', async ({ page }) => {
  const pages = ['/lab', '/lab/models', '/lab/runs', '/lab/new', '/lab/features', `/lab/runs/${fixtureId('test:one-2')}`]
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of pages) {
      await page.goto(path)
      const first = page.locator('main').locator('[data-lab-eyebrow], nav[aria-label="Path"]').first()
      await expect(first).toBeVisible()
      const header = await page.getByRole('banner').first().boundingBox()
      const top = (await first.boundingBox())!.y
      const gap = top - (header!.y + header!.height)
      expect(gap, `${path} at ${width}`).toBeGreaterThanOrEqual(16)
      expect(gap, `${path} at ${width}`).toBeLessThanOrEqual(56)
    }
  }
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
    await expect(page.getByText(/^(Waiting for review|Approved|Declined)$/).first()).toBeVisible()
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
