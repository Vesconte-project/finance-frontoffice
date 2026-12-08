import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'

/*
 * The Model Lab home unit on its synthetic fixtures: the Lab frame, /lab and
 * /lab/review, in the states the fixtures "States" switcher
 * can force (MODEL_LAB_FIXTURES=true). Signed out is not reachable here: the
 * fixture source does not read a session.
 */

/**
 * Sets the fixture state cookie the way the States switcher writes it, for this test's origin, in
 * this spec's own fixture world (`world=home`): other specs' writes never change its counts.
 */
async function preview(page: Page, state: string) {
  // Cookies do not carry a port: this reaches the app on whichever local port the run uses.
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100').origin
  const cookies = [{ name: 'model_lab_preview', value: encodeURIComponent(`${state ? `${state};` : ''}world=home`), url }]
  await page.context().addCookies(cookies)
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

/** The theses stream in behind "Loading your theses": wait for the first row before measuring or counting anything. */
async function settled(page: Page) {
  await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
  await expect(page.locator('[data-past-data-note]')).toBeVisible()
}

/** Every row drawn on a phone: each fold and each "Show N more" opened by its toggle, as a reader would. */
async function openFolds(page: Page) {
  const shut = page.locator('[data-fold-toggle][aria-expanded="false"]:visible')
  while ((await shut.count()) > 0) await shut.first().click()
}

/** Where the home's content ends: the lowest of its blocks (FV-35's budget is on where the content ends, not on the site footer). */
const noteBottom = async (page: Page) => {
  const bottoms = await page.locator('[data-past-data-note], [data-start-by-job], [data-kept-models], [data-recent-runs], [data-home-links], [data-home-theses]').evaluateAll((nodes) =>
    nodes.filter((n) => (n as HTMLElement).checkVisibility()).map((n) => n.getBoundingClientRect().bottom + window.scrollY))
  return Math.max(...bottoms)
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await preview(page, '')
})

test.describe('the Lab frame', () => {
  test('no Lab bar, no row of places and no title announcing the page: the counts and the coins open it', async ({ page }) => {
    await page.goto('/lab')
    await settled(page)
    // Round-3 HomeMap "1.3" (FV-32): no Lab-wide tab row (FV-29: no bar).
    await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
    await expect(page.locator('main nav').filter({ hasText: 'Lab home' })).toHaveCount(0)
    // No eyebrow; the h1 is for screen readers and the compact header only, and the Lab's name starts the opening line (FV, 2026-12-08, after FV-44).
    await expect(page.locator('[data-lab-home-name]')).toHaveText('Model Lab')
    await expect(page.locator('main [data-lab-eyebrow]')).toHaveCount(0)
    const h1 = page.getByRole('heading', { name: 'Your theses', level: 1 })
    await expect(h1).toHaveCount(1)
    await expect(h1).toHaveClass(/\bsr-only\b/)
    const h1Box = (await h1.boundingBox())!
    expect(h1Box.width * h1Box.height).toBeLessThanOrEqual(1)
    // No line of counts, key or links above the work (FV, 2026-12-08): the first job panel and the coins open the page.
    await expect(page.locator('[data-home-stats]')).toHaveCount(0)
    const header = (await page.getByRole('banner').first().boundingBox())!
    const stats = (await page.locator('[data-job-group]').first().boundingBox())!
    const coinsBox = (await page.locator('[data-home-coins]').boundingBox())!
    const firstDrawn = await page.locator('main').evaluate((main) => {
      const top = [...main.querySelectorAll('*')].filter((n) => n.checkVisibility() && !n.closest('.sr-only') && n.getBoundingClientRect().height > 1 && n.children.length === 0 && (n.textContent ?? '').trim()).map((n) => n.getBoundingClientRect().top)
      return Math.min(...top)
    })
    // The bell's count sits on its corner, 4 px above the row.
    expect(Math.min(stats.y, coinsBox.y)).toBeLessThanOrEqual(firstDrawn + 5)
    expect(stats.y).toBeGreaterThan(header.y + header.height)
    // Every Lab place is reached from where the boards link it: the home links to Runs, New thesis, the Feature Lab (HomeMap) and Models.
    for (const href of ['/lab/runs', '/lab/new', '/lab/features', '/lab/models']) await expect(page.locator(`main a[href^="${href}"]`).first()).toBeVisible()
    // The Feature Lab has its own panel in the rail, under Recent runs.
    const featureLink = page.locator('[data-feature-lab-link]')
    expect((await featureLink.boundingBox())!.y).toBeGreaterThan((await page.locator('[data-recent-runs]').boundingBox())!.y + (await page.locator('[data-recent-runs]').boundingBox())!.height)
    await featureLink.click()
    await expect(page).toHaveURL(/\/lab\/features$/)
    await expect(page.getByRole('heading', { name: 'Feature Lab', level: 1 })).toBeVisible()
    // Models, whose board opens with the eyebrow, leads back to the home through it.
    await page.goto('/lab/models')
    await page.locator('[data-lab-eyebrow]').getByRole('link', { name: 'Model Lab' }).click()
    await expect(page).toHaveURL(/\/lab$/)
    await expect(page.locator('[data-review-link]')).toHaveCount(0)
    await expect(page.locator('[data-lab-home-title]')).toHaveText('Your theses')
    // The coins ring and New thesis head the rail: the balance inside the ring, its limit and renewal one hover away.
    const coins = page.locator('[data-home-coins]')
    const ring = coins.locator('[data-allowance="meter"]')
    await expect(ring.getByRole('img', { name: /^Coins: [\d.]+ of 100 coins left, renews [A-Z][a-z]{2} \d{1,2}/ })).toBeVisible()
    await expect(ring).toHaveText(/^[\d.]+$/)
    await ring.getByRole('button').hover()
    await expect(ring.getByRole('tooltip')).toHaveText(/[\d.]+ of 100 coinsRenews [A-Z][a-z]{2} \d{1,2}/)
    await page.mouse.move(0, 0)
    await ring.getByRole('button').focus()
    await page.keyboard.press('Enter')
    await expect(ring.getByRole('tooltip')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(ring.getByRole('tooltip')).toHaveCount(0)
    await expect(coins.getByRole('link', { name: 'New thesis' })).toHaveAttribute('href', '/lab/new')
    // The coins block's action is the one entry; the places line does not repeat it.
    await expect(page.getByRole('link', { name: 'New thesis' })).toHaveCount(1)
    // No depth modes anywhere (FV-38), so no detail switch here.
    await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
  })

  for (const width of [390, 320]) {
    test(`at ${width} px the coins ring and New thesis stay inside the screen, over the theses`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/lab')
      const coins = page.locator('[data-home-coins]')
      const button = coins.getByRole('link', { name: 'New thesis' })
      const meter = coins.locator('[data-allowance="meter"]')
      await expect(button).toBeVisible()
      await expect(meter).toBeVisible()
      for (const box of [await button.boundingBox(), await meter.boundingBox()]) {
        expect(box).not.toBeNull()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      }
      // HomePhone without counts: one row, the Lab's name, New thesis, the ring and the bell, then the theses.
      const theses = (await page.locator('[data-home-theses]').boundingBox())!
      const m = (await meter.boundingBox())!
      const b = (await button.boundingBox())!
      expect(m.y + m.height).toBeLessThanOrEqual(theses.y)
      expect(Math.abs(b.y + b.height / 2 - (m.y + m.height / 2))).toBeLessThanOrEqual(2)
      // The Lab's name leads the row on the left; New, the ring and the bell end it on the right (FV, 2026-12-08).
      const name = page.locator('[data-lab-home-name]')
      await expect(name).toHaveText('Model Lab')
      const n = (await name.boundingBox())!
      expect(Math.abs(n.x - 16)).toBeLessThanOrEqual(1)
      expect(Math.abs(n.y + n.height / 2 - (b.y + b.height / 2))).toBeLessThanOrEqual(3)
      expect(b.x).toBeGreaterThan(n.x + n.width)
      expect(m.x).toBeGreaterThan(b.x + b.width)
      expect(b.height).toBeGreaterThanOrEqual(44)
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
    await preview(page, 'role=admin')
    await page.goto('/lab')
    await expect(page.locator('[data-allowance="meter"]:visible').getByRole('img', { name: /^Budget: / })).toBeVisible()
    // ADMIN_REVIEW_SERVED since F5.1: with no row of places (FV-32), Review is a link at the page's foot.
    const review = page.locator('[data-home-links]').getByRole('link', { name: 'Review' })
    await expect(review).toHaveAttribute('href', '/lab/review')
    await review.click()
    await expect(page.getByRole('heading', { name: 'Review', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
  })
})

test.describe('the home', () => {
  test('groups theses by job, each with its mark, its run strip, its latest run and its kept count', async ({ page }) => {
    await page.goto('/lab')
    await expect(page.getByRole('heading', { name: 'Your theses', level: 1 })).toBeVisible()
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    // One group per job, in the catalogue's order; a thesis whose sentence derives no job comes last.
    await expect(list.locator('[data-job-group]').first()).toHaveAttribute('data-job-group', 'beat')
    await expect(list.getByRole('heading', { name: 'Beat a benchmark', level: 2 })).toBeVisible()
    await expect(list.locator('[data-job-group]').last()).toHaveAttribute('data-job-group', 'none')
    // The beat job's axis is points ahead of the benchmark, after costs (BE-38 `excess_points`).
    const beat = list.locator('[data-job-group="beat"]')
    await expect(beat.locator('[data-board-element="home.strip-axis"]')).toContainText('Points ahead of SPY, after costs')
    const winners = beat.locator('[data-thesis-row]').first()
    await expect(winners.locator('[data-thesis-benchmark]')).toHaveText('vs SPY')
    await expect(winners.locator('[data-thesis-runs]')).toHaveText(/^\d+ runs?$/)
    await expect(winners.locator('[data-board-element="home.run-strip"]')).toHaveAttribute('data-strip-marks', /^[1-9]\d*$/)
    // The beat thesis's latest run is a set: its line serves no 90% range (`test_is_a_set`), so no strip
    // draws one, and a legend keys marks, not a run's state: no "Chance range" item (the row says "Per variant").
    await expect(page.locator('[data-board-element="home.legend"]:visible')).toHaveText(/^Latest run\s*Earlier\s*Kept$/, { useInnerText: true })
    await expect(page.locator('[data-legend-range]')).toHaveCount(0)
    await expect(page.locator('[data-band]')).toHaveCount(0)
    const row = list.locator('a[href^="/lab/theses/"]').filter({ hasText: 'Cheap, profitable' }).first()
    await expect(row.locator('[data-family]')).toHaveAttribute('data-family', 'value')
    await expect(row.locator('[data-latest-run] time')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/)
    await expect(row.locator('[data-latest-run] [data-return]')).toHaveText(/[+−]\d+\.\d%/)
    await expect(row.locator('[data-kept]')).toHaveText('1 kept')
    // No check counts, no lede; one shared footnote at the foot.
    expect(await list.innerText()).not.toMatch(/checks hold|\d+ ?\/ ?5\b/)
    await expect(page.locator('[data-past-data-note]')).toHaveText('Past data only. Not a forecast, not advice.')
  })

  test('a thesis row prints the same figure as Recent runs and the Runs table for the same run, in its job’s measure', async ({ page }) => {
    const figure = /[+−]\d+\.\d%?/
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
        expect(rows.get(run), `Runs table, run ${run}`).toBe(read(await row.locator('[data-run-value]').innerText()))
        if (rows.get(run) !== null) compared++
      }
    }
    // Not an empty proof: the default fixtures have a single completed run on both lists.
    expect(compared).toBeGreaterThan(0)
  })

  test('the kept models are counted and split by job; the recent runs are grouped by job, with a link to Runs', async ({ page }) => {
    await page.goto('/lab')
    const kept = page.getByRole('region', { name: 'Kept models' })
    await expect(kept.locator('[data-all-count]')).toHaveText('3')
    await expect(kept.getByRole('heading', { level: 3 })).toHaveText(['Beat a benchmark', 'Go up'])
    // The head's link counts them and opens the Models page.
    await expect(kept.locator('[data-models-link]')).toHaveAttribute('href', '/lab/models')
    await expect(kept.locator('[data-models-link]')).toHaveText(/^All 3 kept models$/)
    const recent = page.getByRole('region', { name: 'Recent runs' })
    // Round-3 Home: one heading per job read, each with its own measure.
    await expect(recent.getByRole('heading', { level: 3 })).toHaveText(['Beat a benchmark', 'Go up'])
    await expect(recent.locator('[data-runs-link]')).toHaveAttribute('href', /^\/lab\/runs\?job=[a-z_]+$/)
    await expect(recent.locator('[data-runs-link]')).toHaveText(/^All \d+ runs$/)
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

  test('many theses: a job group shows three and opens the rest; drafts are not run', async ({ page }) => {
    await preview(page, 'account=many')
    await page.goto('/lab')
    const list = page.getByRole('region', { name: 'Theses', exact: true })
    const beat = list.locator('[data-job-group="beat"]')
    await expect(beat.locator('a[href^="/lab/theses/"]:visible')).toHaveCount(3)
    await beat.locator('[data-fold-toggle="rows"]:visible').click()
    expect(await beat.locator('a[href^="/lab/theses/"]:visible').count()).toBeGreaterThan(3)
    // Round-3 Home: a draft's strip says "Not run" and its latest cell "Draft"; never a number.
    // Four drafts, the two `fall-less` theses among them: no job, so never run (finance-backend `job_of`).
    await expect(list.locator('[data-thesis-row]').filter({ has: page.getByText('Not run', { exact: true }) })).toHaveCount(4)
    await expect(list.locator('[data-latest-run]').getByText('Draft', { exact: true })).toHaveCount(4)
    // A thesis whose job is not recorded has no run results.
    await expect(list.locator('[data-job-group="none"] [data-strip-marks]')).toHaveCount(0)
  })

  test('unread alerts are one link into the site inbox, never a second list; a failed inbox says so in its place', async ({ page }) => {
    // The busy inbox: other specs mark the default inbox read on this shared fixture world.
    await preview(page, 'alerts=many')
    await page.goto('/lab')
    const link = page.locator('[data-alerts-link]')
    await expect(link).toHaveAttribute('href', '/alerts?show=unread')
    await expect(link).toContainText(/\d+ unread alerts?/)
    await expect(link.locator('[data-alerts-count]')).toHaveText(/^\d+\+?$/)
    // The tones are one hover (or focus) away, in the contract's words.
    await link.hover()
    await expect(page.getByRole('tooltip').getByRole('img', { name: /^(OK|Warning|Problem)$/ }).first()).toBeVisible()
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
    // A job that can be run today is a link that opens a new thesis on it.
    await expect(jobs.locator('a[data-job="beat"]')).toHaveAttribute('href', '/lab/new?job=beat')
    await expect(jobs.locator('a[data-job]')).toHaveCount(3)
    // The rest are blocks too, each with the site's state picture and its status in words; none is a link.
    await expect(jobs.locator('[data-jobs-coming] [data-job="size"] [data-job-status]')).toHaveText(/^Not yet\b/)
    await expect(jobs.locator('[data-jobs-coming] a')).toHaveCount(0)
    await jobs.locator('a[data-job="rise"]').click()
    await expect(page.getByRole('list', { name: 'Jobs' }).locator('[data-job="rise"]')).toHaveAttribute('aria-pressed', 'true')
    await page.goto('/lab')
    await expect(page.getByRole('link', { name: 'Compare' })).toHaveCount(0)
  })

  test('at 390 px: one column, theses then recent runs, kept models one tap away in the same place, inside one screen plus a fold', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/lab')
    await settled(page)
    const y = async (name: string, exact = false) => (await page.getByRole('region', { name, exact }).boundingBox())!.y
    const theses = await y('Theses', true)
    const recent = await y('Recent runs')
    expect(theses).toBeLessThan(recent)
    // One list at a time on a phone, chosen with the site's segmented control (FV, 2026-12-08): neither is dropped.
    await expect(page.getByRole('region', { name: 'Kept models' })).toBeHidden()
    const choice = page.getByRole('radiogroup', { name: 'Recent runs or kept models' })
    await expect(choice).toHaveAttribute('data-segmented-control', '')
    await choice.getByRole('radio', { name: 'Kept models' }).click()
    await expect(page.getByRole('region', { name: 'Recent runs' })).toBeHidden()
    const kept = (await page.getByRole('region', { name: 'Kept models' }).boundingBox())!
    expect(Math.abs(kept.y - recent)).toBeLessThanOrEqual(1)
    expect(kept.width).toBeGreaterThanOrEqual(340)
    await choice.getByRole('radio', { name: 'Recent runs' }).click()
    // Start by job and the Feature Lab are on the phone too.
    await expect(page.locator('[data-start-by-job] a[data-job]').first()).toBeVisible()
    await expect(page.locator('[data-feature-lab-link]')).toBeVisible()
    expect(await overflow(page)).toBeLessThanOrEqual(0)
    // HomePhone: each job is a fold, only the first open, so the page keeps its length whatever the count.
    const folds = await page.locator('[data-fold="job"]').evaluateAll((all) => all.map((d) => d.getAttribute('data-open') === 'true'))
    expect(folds[0]).toBe(true)
    expect(folds.slice(1).every((open) => !open)).toBe(true)
    expect(await noteBottom(page)).toBeLessThanOrEqual(1700)
  })

  // FV-35: the phone page ends within 1700 px, measured at the note's bottom, whatever the account.
  for (const [state, width] of [['account=many', 390], ['account=board', 390], ['account=many', 320], ['account=board', 320]] as const) {
    test(`at ${width} px ${state} still ends within one screen plus a fold (1700 px)`, async ({ page }) => {
      await preview(page, state)
      await page.setViewportSize({ width, height: 844 })
      await page.goto('/lab')
      await settled(page)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      expect(await noteBottom(page)).toBeLessThanOrEqual(1700)
    })
  }

  // Codex review of PR #214: at 320 px the row's strip, latest run and kept cells must share the width, never overlap.
  for (const state of ['account=many', '']) {
    test(`at 320 px a thesis row never scrolls sideways and its latest run and kept cells never overlap (${state || 'default'})`, async ({ page }) => {
      if (state) await preview(page, state)
      await page.setViewportSize({ width: 320, height: 800 })
      await page.goto('/lab')
      await settled(page)
      // Every row drawn: each job's fold and each "Show N more" opened (drafts come last in a group).
      await openFolds(page)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      const rows = await page.locator('[data-thesis-row]').evaluateAll((all) =>
        all
          .filter((r) => r.checkVisibility())
          .map((r) => {
            const box = (sel: string) => r.querySelector(sel)!.getBoundingClientRect()
            const latest = box('[data-latest-run]')
            const kept = box('[data-kept]')
            const row = r.getBoundingClientRect()
            return {
              id: r.getAttribute('data-thesis-row'),
              draft: /Draft/.test((r.querySelector('[data-latest-run]') as HTMLElement).innerText),
              set: /Per variant/.test((r as HTMLElement).innerText),
              overlap: latest.right > kept.left + 0.5 && latest.bottom > kept.top + 0.5 && kept.bottom > latest.top + 0.5,
              inside: latest.left >= row.left - 0.5 && kept.right <= row.right + 0.5,
            }
          }),
      )
      expect(rows.length).toBeGreaterThan(0)
      // The rows the review named are here: a draft in the many-theses account, a set in the default one.
      expect(rows.some((r) => (state ? r.draft : r.set)), JSON.stringify(rows)).toBe(true)
      for (const r of rows) {
        expect(r.overlap, `row ${r.id}`).toBe(false)
        expect(r.inside, `row ${r.id}`).toBe(true)
      }
    })
  }
})

test.describe('the run strips and their axis', () => {
  test('the latest run of a beat thesis draws the 90% range its thesis line serves, capped, inside the scale, and the key names it', async ({ page }) => {
    await preview(page, 'account=board')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/lab')
    await settled(page)
    const key = page.locator('[data-legend-range]:visible')
    await expect(key).toHaveAttribute('data-legend-range', 'drawn')
    await expect(key).toHaveText('Chance range', { useInnerText: true })
    const band = page.locator('[data-job-group="beat"] [data-band]')
    await expect(band).toHaveCount(1)
    // A cap at each end, so it reads as an interval around the latest dot.
    await expect(band.locator('[data-band-cap]')).toHaveCount(2)
    const strip = page.locator('[data-job-group="beat"] [data-strip-marks]').filter({ has: page.locator('[data-band]') })
    // Named with the range, in the measure's words.
    await expect(strip).toHaveAttribute('aria-label', /with 90% range [+−]\d+\.\d to [+−]\d+\.\d/)
    // Inside the scale: the served ends lie within the axis's end ticks (the group shares one scale, never clipped).
    const [low, high] = ((await band.getAttribute('data-band')) ?? '').split(':').map(Number)
    const scale = (await page.locator('[data-job-group="beat"] [data-board-element="home.strip-axis"] [role="img"]').getAttribute('aria-label')) ?? ''
    const [, min, max] = scale.replace(/−/g, '-').match(/scale ([+-]?\d+) to ([+-]?\d+)$/) ?? []
    expect(Number(min)).toBeLessThanOrEqual(low)
    expect(Number(max)).toBeGreaterThanOrEqual(high)
    // Other jobs' measures have no such range.
    await expect(page.locator('[data-job-group]:not([data-job-group="beat"]) [data-band]')).toHaveCount(0)
  })

  test('one line opens the page, the key level with the coins; the theses and the rail start under it and the price date is the theses’ foot', async ({ page }) => {
    await preview(page, 'account=board')
    for (const width of [1440, 820]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/lab')
      await settled(page)
      const legend = page.locator('[data-board-element="home.legend"]:visible')
      await expect(legend).toHaveCount(1)
      const [group, key, stamp, coins, lastGroup, rail] = await Promise.all([
        page.locator('[data-job-group]').first().boundingBox(),
        legend.boundingBox(),
        page.locator('[data-board-element="home.price-stamp"]:visible').boundingBox(),
        page.locator('[data-board-element="home.coins"]').boundingBox(),
        page.locator('[data-home-theses] [data-job-group]:visible').last().boundingBox(),
        page.locator('[data-kept-models]').boundingBox(),
      ])
      expect(Math.abs(key!.y + key!.height / 2 - (coins!.y + coins!.height / 2))).toBeLessThanOrEqual(3)
      expect(key!.x + key!.width).toBeLessThanOrEqual(coins!.x)
      expect(group!.y).toBeGreaterThanOrEqual(coins!.y + coins!.height)
      if (width === 1440) expect(Math.abs(group!.y - rail!.y)).toBeLessThanOrEqual(2)
      expect(stamp!.y).toBeGreaterThanOrEqual(lastGroup!.y + lastGroup!.height)
    }
  })

  for (const width of [320, 360, 375, 390]) {
    test(`at ${width} px the key keeps its "Chance range" item, wrapping to a second line, with no overflow`, async ({ page }) => {
      await preview(page, 'account=board')
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/lab')
      await settled(page)
      await expect(page.locator('[data-band]:visible').first()).toBeVisible()
      await expect(page.locator('[data-legend-range]:visible')).toHaveText('Chance range', { useInnerText: true })
      const legend = (await page.locator('[data-board-element="home.legend"]:visible').boundingBox())!
      expect(legend.x + legend.width).toBeLessThanOrEqual(width)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  }

  test('a free account draws no range; the key says the plan withholds it', async ({ page }) => {
    await preview(page, 'account=board;plan=free')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/lab')
    await settled(page)
    await expect(page.locator('[data-band]')).toHaveCount(0)
    await expect(page.locator('[data-legend-range]:visible')).toHaveAttribute('data-legend-range', 'locked')
    await expect(page.locator('[data-legend-range]:visible')).toContainText('Locked · plan')
  })

  test('the price stamp reads the research data’s last day, the served reason when there is none, and Being built only on an older platform', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/lab')
    await settled(page)
    const stamp = page.locator('[data-board-element="home.price-stamp"]:visible')
    await expect(stamp).toHaveAttribute('data-prices-to', /^\d{4}-\d{2}-\d{2}$/)
    await expect(stamp).toHaveText(/^Prices to\s*[A-Z][a-z]{2} \d{1,2}, \d{4}$/, { useInnerText: true })
    // Plain caption text, not a pill: no border.
    expect(await stamp.evaluate((n) => getComputedStyle(n).borderTopWidth)).toBe('0px')
    // `dataset: null` with its top-level reason: "Prices to" and the dashed mark with that reason.
    await preview(page, 'universes=dataset-not-published')
    await page.goto('/lab')
    await settled(page)
    await expect(stamp).toHaveAttribute('data-prices-to', 'missing')
    await expect(stamp.getByRole('button', { name: /^Prices to: Not reported/ })).toBeVisible()
    await preview(page, 'universes=pre-dataset')
    await page.goto('/lab')
    await settled(page)
    await expect(page.locator('[data-being-built="home.price-stamp"]:visible')).toBeVisible()
  })

  // Review B1 (wave 1): on a phone the axis and every strip of a group share one column track, so a
  // dot sits under its tick. Measured on the real boxes: the strip's 0 under the axis's 0, both ends level.
  for (const width of [390, 320]) {
    test(`at ${width} px each strip's 0 sits under its group's axis 0, within 1 px`, async ({ page }) => {
      await preview(page, 'account=board')
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/lab')
      await settled(page)
      await openFolds(page)
      const groups = await page.locator('[data-job-group]').evaluateAll((all) =>
        all.map((g) => {
          const axis = g.querySelector('[data-board-element="home.strip-axis"]')!
          const zero = (el: Element) => {
            const b = el.querySelector('[data-zero]')!.getBoundingClientRect()
            return b.left + b.width / 2
          }
          const box = axis.getBoundingClientRect()
          return {
            job: g.getAttribute('data-job-group'),
            axis: { left: box.left, right: box.right, zero: zero(axis) },
            strips: [...g.querySelectorAll('[data-strip-marks]')].filter((s) => s.checkVisibility()).map((s) => {
              const b = s.getBoundingClientRect()
              return { left: b.left, right: b.right, width: b.width, zero: zero(s) }
            }),
          }
        }),
      )
      const strips = groups.flatMap((g) => g.strips.map((s) => ({ ...s, job: g.job, axis: g.axis })))
      // The board account draws strips in more than one group.
      expect(new Set(strips.map((s) => s.job)).size, JSON.stringify(groups)).toBeGreaterThan(1)
      for (const s of strips) {
        expect(Math.abs(s.zero - s.axis.zero), `${s.job} zero`).toBeLessThanOrEqual(1)
        expect(Math.abs(s.left - s.axis.left), `${s.job} left`).toBeLessThanOrEqual(1)
        expect(Math.abs(s.right - s.axis.right), `${s.job} right`).toBeLessThanOrEqual(1)
        // The strip's stated minimum: 96 px at 320, wider above.
        expect(s.width).toBeGreaterThanOrEqual(width === 320 ? 95 : 160)
      }
    })
  }

  test('at 1440 px a heavy account keeps the home within 1800 px, the rest of each later job one tap away', async ({ page }) => {
    await preview(page, 'account=many')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/lab')
    await settled(page)
    expect(await noteBottom(page)).toBeLessThanOrEqual(1800)
    await expect(page.locator('[data-job-group="beat"] [data-thesis-row]:visible')).toHaveCount(3)
    await expect(page.locator('[data-job-group="rise"] [data-thesis-row]:visible')).toHaveCount(2)
    await expect(page.locator('[data-job-group="rise"] [data-fold-toggle="rows"]:visible')).toHaveText('Show 2 more')
  })

  test('no control sits inside a row link, and the desktop job heads are headings, not toggles', async ({ page }) => {
    await preview(page, 'account=board')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/lab')
    await settled(page)
    await expect(page.locator('[data-kept-model]').first()).toBeVisible()
    await expect(page.locator('[data-recent-run]').first()).toBeVisible()
    // A missing value inside a link says its reason in words: never a tip button nested in <a>.
    expect(await page.locator('[data-thesis-row] button, [data-kept-model] button, [data-recent-run] button').count()).toBe(0)
    await expect(page.locator('[data-kept-model]').first()).toBeVisible()
    // From 640 px no job toggle is drawn: no tab stop announces "collapsed" over rows that show.
    expect(await page.locator('[data-job-toggle]').evaluateAll((all) => all.filter((s) => s.checkVisibility()).length)).toBe(0)
    await expect(page.getByRole('heading', { name: 'Beat a benchmark', level: 2 })).toBeVisible()
    await expect(page.locator('[data-job-group="rise"] [data-thesis-row]').first()).toBeVisible()
    // Review round 2, N2: no group's first rows sit in a <details> (a closed one needs `::details-content`
    // to show its contents, which older browsers lack), and "N more jobs" is plain markup too.
    const wrapped = await page.locator('[data-job-group]').evaluateAll((groups) => groups.map((g) => (g.querySelector('[data-thesis-row]')?.closest('details') ? g.getAttribute('data-job-group') : null)).filter(Boolean))
    expect(wrapped).toEqual([])
    expect(await page.locator('[data-home-theses] details').count()).toBe(0)
    // No fold toggle is drawn at this width but "Show N more"; every row it hides is one press away.
    expect(await page.locator('[data-fold-toggle="job"]:visible, [data-fold-toggle="more"]:visible').count()).toBe(0)
  })
})

test('every Lab page opens 16–56 px below the site header, at 1440 and 390 px (round-3 boards: about 32–48 px)', async ({ page }) => {
  const pages = ['/lab', '/lab/models', '/lab/runs', '/lab/new', '/lab/features', `/lab/runs/${fixtureId('test:one-2')}`]
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of pages) {
      await page.goto(path)
      // The home has no eyebrow: its first job panel and its opening line (the Lab's name, the coins) open it, whichever is higher.
      const first = page.locator('main').locator(path === '/lab' ? '[data-job-group]' : '[data-lab-eyebrow], nav[aria-label="Path"]').first()
      await expect(first).toBeVisible()
      const header = await page.getByRole('banner').first().boundingBox()
      const top = path === '/lab' ? Math.min((await first.boundingBox())!.y, (await page.locator('[data-home-coins]').boundingBox())!.y) : (await first.boundingBox())!.y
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
    await preview(page, 'role=admin')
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
    await preview(page, 'role=admin;account=empty')
    await page.goto('/lab/review')
    await expect(page.getByRole('heading', { name: 'Nothing shared yet', level: 3 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'No candidates yet', level: 3 })).toBeVisible()
  })
})

test('no page of the unit scrolls sideways at 320 px, and none logs an error', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 320, height: 568 })
  await preview(page, 'account=many;role=admin')
  for (const path of ['/lab', '/lab/review', '/alerts']) {
    await page.goto(path)
    expect(await overflow(page), path).toBeLessThanOrEqual(0)
  }
  expect(errors).toEqual([])
})
