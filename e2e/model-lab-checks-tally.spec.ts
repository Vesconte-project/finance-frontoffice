import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { runTitle } from './fixtures/run-day'
import { streamed } from './fixtures/streaming'
import { pageLength } from './fixtures/page-length'

/*
 * The Checks tab after FV-41 (boards C2-checks-*, P4-*): the tally of three family counts read
 * from the served `check_summary` only, the guard warning naming every blocking guard, and on a
 * phone five lines, all closed, each keeping its summary while open. Keyboard and touch: focus
 * order, aria-expanded, a stat opening its line, arrival focus under the sticky header, 44 px
 * targets, no sideways scroll from 320 to 1440 px, and the capped claim said in full.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const QUIET = `/lab/runs/${fixtureId('test:one-2')}`
const SET = `/lab/runs/${fixtureId('results:set-1')}`
const LINES = ['holdup', 'stress', 'luck', 'holdout', 'guards'] as const

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tickers/index', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }))
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function open(page: Page, path: string, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
  await expect(page.locator('[data-run-report="checks"]')).toBeVisible()
}

const stat = (page: Page, family: 'claim' | 'stress' | 'guard') => page.locator(`[data-tally-stat="${family}"]`)
const lineButton = (page: Page, key: (typeof LINES)[number]) => page.locator(`[data-phone-line="checks-${key}"] > h3 > button`)

/** The row's top sits just below the sticky header, at its own scroll margin, unless the page has no more to scroll. */
async function placed(page: Page, selector: string) {
  const { top, margin, atEnd } = await page.locator(selector).evaluate((el) => ({
    top: el.getBoundingClientRect().top,
    margin: parseFloat(getComputedStyle(el).scrollMarginTop) || 0,
    atEnd: Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1,
  }))
  expect(margin).toBeGreaterThan(0)
  if (atEnd) expect(top).toBeGreaterThanOrEqual(margin - 2)
  else expect(Math.abs(top - margin)).toBeLessThanOrEqual(2)
}

test('the tally is three served counts with no total, and the warning names the blocking guards worst first', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  await expect(page.locator('[data-tally-stat]')).toHaveCount(3)
  await expect(page.locator('[data-tally-label]')).toHaveText(['Claims hold', 'Stress tests hold', 'Guards hold'])
  await expect(stat(page, 'guard').locator('[data-tally-figure]')).toHaveText('3 of 6')
  await expect(stat(page, 'guard')).toHaveAttribute('aria-label', 'Guards: 3 of 6 hold, 1 does not hold, 2 not run.')
  await expect(page.locator('[data-tally-caption]')).toHaveText(/rigor · each group counted on its own$/)
  // One warning above the tally: the guard that does not hold first, then the two not run.
  const warning = page.locator('[data-guard-warning]')
  await expect(warning).toHaveAttribute('data-guard-warning', 'period_used_vs_asked traded_after_signal costs_charged')
  await expect(warning.locator('[data-prompt-description]')).toContainText('Period used matches period asked and 2 more.')
  await expect(warning.getByRole('link', { name: 'See the guards', exact: true })).toBeVisible()
  // Absent (an older backend): Being built in place at full size, never a count of the rows.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=absent')
  await expect(page.locator('[data-checks-tally-state="being-built"] [data-being-built]')).toBeVisible()
  await expect(page.locator('[data-tally-stat]')).toHaveCount(0)
  // Malformed: fails closed the same way.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=malformed')
  await expect(page.locator('[data-checks-tally-state="being-built"]')).toBeVisible()
  // Free: Locked three times, with See plans.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2')
  await expect(page.locator('[data-checks-tally-state="locked"] [data-tally-figure]')).toHaveText(['Locked', 'Locked', 'Locked'])
  await expect(page.locator('[data-see-plans]')).toBeVisible()
})

test('focus order at 1440 px: the warning, the three stats, All evidence, then the cards', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  await page.locator('[data-guard-warning-button]').focus()
  for (const next of ['[data-tally-stat="claim"]', '[data-tally-stat="stress"]', '[data-tally-stat="guard"]', '[data-all-evidence]']) {
    await page.keyboard.press('Tab')
    await expect(page.locator(next)).toBeFocused()
  }
  // The next stop is the first row of "Does it hold up?": the phone line buttons are not in the way.
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.closest('[data-checks-card]')?.getAttribute('data-checks-card'))).toBe('holdup')
  // A stat takes the reader to its family's first row, which takes focus below the sticky header.
  await stat(page, 'guard').click()
  await expect(page).toHaveURL(/#check-/)
  const hash = new URL(page.url()).hash
  await expect(page.locator(`${hash} a`)).toBeFocused()
  await placed(page, hash)
})

test('on a phone: five closed lines with their summaries, aria-expanded, open keeps the summary', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  for (const key of LINES) {
    const button = lineButton(page, key)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button.locator('[data-line-summary]')).toBeVisible()
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    // Its name is the title and the summary in words.
    expect(await button.evaluate((b) => b.textContent ?? '')).toMatch(/\S+.*[.:]/)
  }
  const holdup = lineButton(page, 'holdup')
  const body = page.locator(`[id="${await holdup.getAttribute('aria-controls')}"]`)
  await expect(body).toBeHidden()
  await holdup.click()
  await expect(holdup).toHaveAttribute('aria-expanded', 'true')
  await expect(body).toBeVisible()
  await expect(holdup.locator('[data-line-summary]')).toBeVisible()
  await holdup.click()
  await expect(holdup).toHaveAttribute('aria-expanded', 'false')
  await expect(body).toBeHidden()
  // Tab order: the stats, then each line in page order.
  await stat(page, 'guard').focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('[data-all-evidence]')).toBeFocused()
  for (const key of LINES) {
    await page.keyboard.press('Tab')
    await expect(lineButton(page, key)).toBeFocused()
  }
})

test('on a phone a stat opens its line, and an address to a row arrives open, in view and focused', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  await stat(page, 'claim').click()
  await expect(lineButton(page, 'holdup')).toHaveAttribute('aria-expanded', 'true')
  const hash = new URL(page.url()).hash
  await expect(page.locator(`${hash} a`)).toBeFocused()
  await placed(page, hash)
  // The warning's button opens the guards line on the guard that does not hold.
  await page.locator('[data-guard-warning-button]').click()
  await expect(lineButton(page, 'guards')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#check-period_used_vs_asked a')).toBeFocused()
  await placed(page, '#check-period_used_vs_asked')
  // Arriving from another page with the address of a row.
  await page.goto(`${QUIET}?tab=checks#check-costs_charged`)
  await streamed(page)
  await expect(lineButton(page, 'guards')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#check-costs_charged a')).toBeFocused()
  await expect(page.locator('#check-costs_charged')).toBeInViewport()
})

test('44 px targets on a phone, and below 380 px the warning ends in a "See the guards" link', async ({ page }) => {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
    const targets = ['[data-tally-stat="claim"]', '[data-tally-stat="stress"]', '[data-tally-stat="guard"]', '[data-all-evidence]', ...LINES.map((k) => `[data-phone-line="checks-${k}"] > h3 > button`)]
    for (const selector of targets) expect((await page.locator(selector).boundingBox())!.height, `${selector} at ${width}`).toBeGreaterThanOrEqual(44)
    const link = page.locator('[data-guard-warning-link]')
    const button = page.locator('[data-guard-warning-button]')
    if (width < 380) {
      await expect(button).toBeHidden()
      await expect(link).toBeVisible()
      await expect(link).toHaveText('See the guards ›')
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    } else {
      await expect(button).toBeVisible()
      await expect(link).toBeHidden()
    }
  }
})

for (const width of [320, 360, 375, 390, 1440]) {
  test(`no sideways scroll on Checks and its evidence at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const [path, state] of [
      [`${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample'],
      [`${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2'],
      [`${QUIET}?tab=checks`, 'role=investor;plan=internal;detail=audit'],
      [`${SET}?tab=checks`, 'role=investor;plan=pro;detail=v2;set=honest'],
      [`${QUIET}?tab=checks&evidence=all`, 'role=investor;plan=pro;detail=v2'],
    ] as const) {
      await open(page, path, state)
      // Every line open, as a reader may leave them.
      if (width < 768 && !path.includes('evidence=')) for (const key of LINES) await lineButton(page, key).click()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${path} ${state} at ${width}`).toBeLessThanOrEqual(0)
    }
  })
}

test('a claim picked after the results says so in full in the Claims stat name', async ({ page }) => {
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, `${SET}?tab=checks`, 'role=investor;plan=pro;detail=v2;set=honest')
    await expect(stat(page, 'claim')).toHaveAttribute('aria-label', /Picked after results: can hold only on the hold-out\.$/)
    await expect(page.getByRole('link', { name: /^Claims: .*Picked after results: can hold only on the hold-out\.$/ })).toHaveCount(1)
  }
})

test('All evidence on Pro: luck is locked by plan, and each page names itself, focused on arrival', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2')
  await page.locator('[data-all-evidence]').click()
  await expect(page).toHaveURL(/\?tab=checks&evidence=all$/)
  await expect(page.getByRole('heading', { level: 2, name: 'All evidence' })).toBeFocused()
  await expect(page.locator('[data-evidence-entry]')).toHaveCount(7)
  const luck = page.locator('[data-evidence-entry="luck"]')
  await expect(luck).toContainText('Locked · plan')
  await expect(luck).toContainText('Checks: Sharpe above chance · Deflated Sharpe · Beats base rate · Fluke chance · Other seeds')
  await expect(page.locator('[data-evidence-entry="calib"]')).toContainText('Beats base rate (locked)')
  await luck.getByRole('link').click()
  await expect(page).toHaveURL(/evidence=luck$/)
  const title = await runTitle(page, page.url())
  await expect(page).toHaveTitle(new RegExp(`^Could it be luck\\? · ${title} · Vesconte$`))
  // One block, headed by its own title, which takes focus on arrival; the plan's panel over its shape (C2-luck-locked).
  await expect(page.getByRole('heading', { name: 'Could it be luck?', exact: true })).toBeFocused()
  const locked = page.locator('[data-luck-locked]')
  await expect(locked.locator('[data-prompt-overlay] [data-prompt-title]')).toHaveText('See how far chance alone gets')
  await expect(locked.locator('[data-locked-preview]')).toHaveAttribute('aria-hidden', 'true')
  await expect(locked.locator('[data-locked-preview]')).toHaveAttribute('inert', '')
  await expect(locked.locator('[data-check-line="placebo"]')).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Evidence' })
  await expect(nav.getByRole('link', { name: 'Previous: Predicted against actual' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Next: What drove it' })).toBeVisible()
  await expect(page.locator('[data-block-state="locked"]')).toHaveCount(1)
  // "‹ All evidence" returns to the index with focus on the entry of the page left.
  await nav.getByRole('link', { name: '‹ All evidence' }).click()
  await expect(page).toHaveURL(/evidence=all#evidence-entry-luck$/)
  await expect(page).toHaveTitle(new RegExp(`^All evidence · ${title} · Vesconte$`))
  await expect(page.locator('#evidence-entry-luck a')).toBeFocused()
  // Every entry, What drove it included, names what the run served, or Being built: never an empty status.
  for (const entry of await page.locator('[data-evidence-entry]').all()) await expect(entry.locator('a > span').nth(1)).not.toBeEmpty()
})

/** The warning's left edge, and the loss colour, as computed. */
async function edgeOf(page: Page) {
  return page.locator('[data-guard-warning] [data-prompt-panel]').evaluate((el) => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--down)'
    el.appendChild(probe)
    const out = { edge: getComputedStyle(el).borderLeftColor, down: getComputedStyle(probe).color }
    probe.remove()
    return out
  })
}

test('only guards not run block the keep: the warning says not run, in ink; a failing guard draws the red edge', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=not-run')
  const warning = page.locator('[data-guard-warning]')
  await expect(warning).toHaveAttribute('data-guard-warning-kind', 'not-run')
  await expect(warning.locator('[data-prompt-title]')).toHaveText('A guard was not run')
  await expect(warning.locator('[data-prompt-description]')).toContainText(' and 1 more.')
  const notRun = await edgeOf(page)
  expect(notRun.edge).not.toBe(notRun.down)
  // A guard that does not hold is said as a failure, with the loss colour on its edge, as the board draws it.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  await expect(page.locator('[data-guard-warning]')).toHaveAttribute('data-guard-warning-kind', 'does-not-hold')
  await expect(page.locator('[data-guard-warning] [data-prompt-title]')).toHaveText('A guard does not hold')
  const fails = await edgeOf(page)
  expect(fails.edge).toBe(fails.down)
})

test('an old run without guard records (guards_incomplete) says the served reason, never "None asked for"', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=no-guards')
    const guard = stat(page, 'guard')
    await expect(guard.locator('[data-tally-figure]')).not.toHaveText(/None/)
    await expect(guard.locator('[data-tally-label]')).toHaveText('Guards')
    await expect(guard).toHaveAttribute('aria-label', 'Guards: The guards were not served.')
    const warning = page.locator('[data-guard-warning]')
    await expect(warning).toHaveAttribute('data-guard-warning-kind', 'unreported')
    await expect(warning).toHaveAttribute('data-guards-reason', 'guards_incomplete')
    await expect(warning.locator('[data-prompt-title]')).toHaveText('Guards not reported')
    await expect(warning.locator('[data-prompt-description]')).toContainText('The guards were not served.')
    const { edge, down } = await edgeOf(page)
    expect(edge).not.toBe(down)
    if (width < 768) await expect(lineButton(page, 'guards').locator('[data-line-summary]')).toContainText((await guard.locator('[data-tally-figure]').textContent())!.trim())
  }
})

test('a tally not served for a reason says that reason under Being built', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=expired')
  await expect(page.locator('[data-checks-tally-state="being-built"]')).toHaveAttribute('data-checks-tally-reason', 'results_expired')
  await expect(page.locator('[data-tally-reason]')).toHaveText('Removed after its retention period.')
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=absent')
  await expect(page.locator('[data-tally-reason]')).toHaveCount(0)
})

test('a tally being built keeps All evidence beside it, and the link opens the index', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=absent')
    await expect(page.locator('[data-checks-tally-state="being-built"]')).toBeVisible()
    const link = page.locator('[data-checks-tally-state="being-built"] [data-all-evidence]')
    await expect(link).toHaveText('All evidence ›')
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(width < 768 ? 44 : 1)
    await link.click()
    await expect(page).toHaveURL(/\?tab=checks&evidence=all$/)
    await expect(page.getByRole('heading', { level: 2, name: 'All evidence' })).toBeFocused()
  }
})

test('When data was known opens its evidence page, in the sequence with its pager; the guard rows still open Worst fall', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const onTiming = async () => {
    await expect(page).toHaveURL(/\?tab=checks&evidence=timing$/)
    await expect(page.locator('[data-evidence-page="timing"]')).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Evidence' })
    await expect(nav).toContainText('2 of 7')
    await expect(nav.getByRole('link', { name: 'Previous: Placebo and leakage' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Next: Folds and rows' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'When data was known', exact: true })).toBeFocused()
  }
  // From the index.
  await open(page, `${QUIET}?tab=checks&evidence=all`, 'role=investor;plan=internal;detail=audit')
  await page.locator('[data-evidence-entry="timing"] a').click()
  await onTiming()
  // From the leak page's Next.
  await page.goto(`${QUIET}?tab=checks&evidence=leak`)
  await streamed(page)
  await page.getByRole('navigation', { name: 'Evidence' }).getByRole('link', { name: 'Next: When data was known' }).click()
  await onTiming()
  // The guard row keeps its Worst fall destination (falls-timing).
  await page.goto(`${QUIET}?tab=checks`)
  await streamed(page)
  await expect(page.locator('#check-inputs_known_before_use a')).toHaveAttribute('href', /\?tab=falls#timing$/)
})

test('heading order on Checks: an h2 under the page h1, the cards under it, no level skipped', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
    const levels = await page.locator('main').evaluate((main) => [...main.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1])))
    expect(levels[0]).toBe(1)
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading ${i}: ${levels.join(',')}`).toBeLessThanOrEqual(1)
  }
})

test('the Overview card reads the three served family counts, never one total across families', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  const figures = await page.locator('[data-tally-stat] [data-tally-figure]').allTextContents()
  await page.goto(`${QUIET}?tab=overview`)
  await streamed(page)
  const card = page.locator('[data-overview-checks="served"]')
  await expect(card.locator('[data-overview-family]')).toHaveCount(3)
  await expect(card.locator('[data-overview-figure]')).toHaveText(figures.map((f) => f.trim()))
  // No figure adds two families: none reads "n of" the claim and stress checks together, or of all three.
  const totals = figures.map((f) => /of (\d+)/.exec(f)?.[1]).filter(Boolean).map(Number)
  const sums = [totals.slice(0, 2), totals].map((t) => t.reduce((a, b) => a + b, 0))
  const text = (await page.locator('[data-result-block="checks-summary"]').textContent()) ?? ''
  for (const sum of sums) expect(text).not.toMatch(new RegExp(`\\bof ${sum}\\b`))
  await expect(page.locator('[data-overview-glyphs] [data-glyph], [data-overview-glyphs] > *')).not.toHaveCount(0)
  // The counts absent (an older backend) while the families are served: Being built at the figures' size,
  // and each row's own mark still drawn.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=absent')
  await page.goto(`${QUIET}?tab=overview`)
  await streamed(page)
  const absent = page.locator('[data-result-block="checks-summary"]')
  await expect(absent.locator('[data-overview-checks="being-built"] [data-being-built]')).toBeVisible()
  expect((await absent.locator('[data-overview-checks="being-built"] [data-being-built]').boundingBox())!.height).toBeGreaterThanOrEqual(70)
  await expect(absent.locator('[data-overview-glyphs]')).toBeVisible()
  expect(await absent.locator('[data-overview-glyphs] > *').count()).toBeGreaterThan(0)
  // Not served: Being built; with a served reason, that reason.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=expired')
  await page.goto(`${QUIET}?tab=overview`)
  await streamed(page)
  await expect(page.locator('[data-overview-checks="being-built"]')).toContainText('Removed after its retention period.')
  // Below Pro: Locked.
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=free;detail=v2')
  await page.goto(`${QUIET}?tab=overview`)
  await streamed(page)
  await expect(page.locator('[data-overview-checks="locked"]')).toBeVisible()
})

test('on a phone each line reads its served group, and says Being built when none is served', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;guards=sample')
  const figure = async (family: 'claim' | 'stress' | 'guard') => (await stat(page, family).locator('[data-tally-figure]').textContent())!.trim()
  await expect(lineButton(page, 'holdup').locator('[data-line-summary]')).toContainText(`Claims ${await figure('claim')} hold`)
  await expect(lineButton(page, 'stress').locator('[data-line-summary]')).toContainText(`Stress tests ${await figure('stress')} hold`)
  await expect(lineButton(page, 'guards').locator('[data-line-summary]')).toContainText(`${await figure('guard')} hold`)
  await expect(lineButton(page, 'luck').locator('[data-line-summary]')).toContainText('Locked · plan')
  await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2;summary=absent')
  for (const key of ['holdup', 'stress', 'guards'] as const) await expect(lineButton(page, key).locator('[data-line-summary]')).toContainText('Being built')
})

test('Back from an evidence page returns to the row, with focus on its link', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, `${QUIET}?tab=checks`, 'role=investor;plan=pro;detail=v2')
    if (width < 768) await lineButton(page, 'guards').click()
    await page.locator('#check-snapshot_by_content_hash a').click()
    await expect(page).toHaveURL(/evidence=tested/)
    await expect(page).toHaveTitle(new RegExp(`^What was tested · ${await runTitle(page, QUIET)} · Vesconte$`))
    await page.goBack()
    await expect(page).toHaveURL(/tab=checks#check-snapshot_by_content_hash$/)
    await expect(page.locator('#check-snapshot_by_content_hash a')).toBeFocused()
  }
})

test('Placebo and leakage on a phone: each group behind one line that keeps its values, within 1700 px closed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, `${QUIET}?tab=checks&evidence=leak`, 'role=investor;plan=internal;detail=audit')
  await expect(page).toHaveTitle(new RegExp(`^Placebo and leakage · ${await runTitle(page, QUIET)} · Vesconte$`))
  await expect(page.getByRole('heading', { name: 'Placebo and leakage', exact: true })).toBeFocused()
  const lines = page.locator('[data-phone-line^="audit-"]')
  expect(await lines.count()).toBeGreaterThan(0)
  for (const line of await lines.all()) {
    const button = line.locator('> h3 > button')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button.locator('[data-line-summary]')).not.toBeEmpty()
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  expect(await pageLength(page, 390)).toBeLessThanOrEqual(1700)
  // Opened, every row is there (nothing dropped, FV-40).
  for (const line of await lines.all()) await line.locator('> h3 > button').click()
  const rows = await page.locator('[data-audit-test]').count()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('[data-audit-test]')).toHaveCount(rows)
  await expect(page.locator('[data-phone-line^="audit-"] > h3')).toHaveCount(await lines.count())
  for (const h of await page.locator('[data-phone-line^="audit-"] > h3').all()) await expect(h).toBeHidden()
})
