import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from './fixtures/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { pageLength } from './fixtures/page-length'
import { streamed } from './fixtures/streaming'
import { inOwnWorld } from './fixtures/own-world'

/*
 * F3.1 on the synthetic fixtures (`holdout=` scenario; finance-backend #162): the period bar
 * with the reserved stretch hatched, "kept, not opened", the dialog before opening, the log and the
 * mark of the opening, the claims judged a second time, a later run of the same family refused,
 * and "seen before", with a backend that runs the hold-out inside the main test, as production
 * does today (the step of its own is in `model-lab-holdout-step.spec.ts`). Opening is internal-only (backend MINIMUM_PLAN): Pro and Free see the hold-out
 * and are never offered the opening. PLAYWRIGHT_CAPTURE=1 also writes the contact sheet (1440 px, light and
 * dark) to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
// Read only: never opened, so every scenario reads the same.
const QUIET = `/lab/runs/${fixtureId('test:one-2')}`
// Opened once by each test that needs it opened, in its own world; the set of the same thesis is the later run of the family.
const WINNERS = `/lab/runs/${fixtureId('test:one-1')}`
const WINNERS_SET_KEPT = `/lab/runs/${fixtureId('results:set-1')}?variant=v014`
// Read only: a set of three, its middle variant kept.
const THREE = `/lab/runs/${fixtureId('results:set-three')}`
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-holdout'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function cookies(page: Page, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
}

async function open(page: Page, path: string, state: string) {
  await cookies(page, state)
  // The hold-out sits on the run report's Checks tab (FO-4).
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}tab=checks`)
  await streamed(page)
  await expect(page.locator('[data-result-block="honesty.hold_out"]')).toBeVisible()
}

const part = (page: Page) => page.locator('[data-result-block="honesty.hold_out"] [data-part="Hold-out"]')
/** On the run report the record under the bar (seen before, openings, claims) is one line that opens (FV-35). */
async function openRecord(page: Page) {
  const fold = part(page).locator('[data-fold="never"]')
  await expect(fold).toHaveCount(1)
  if ((await fold.getAttribute('data-fold-open')) !== 'true') await fold.locator('[data-fold-summary]').click()
  await expect(fold).toHaveAttribute('data-fold-open', 'true')
}

test('kept, not opened: the reserved stretch is hatched and the kept variant may open it', async ({ page }) => {
  await open(page, QUIET, 'role=investor;plan=internal;holdout=kept')
  const h = part(page)
  await expect(h).toHaveAttribute('data-holdout', 'sealed')
  await expect(h.locator('[data-holdout-status="sealed"]')).toHaveText('Kept, not opened')
  await expect(h.locator('[data-holdout-reserved]')).toBeVisible()
  await expect(h.locator('[data-holdout-public]')).toBeVisible()
  await expect(h.locator('[data-holdout-opening-mark]')).toHaveCount(0)
  await expect(h.locator('[data-holdout-log-empty]')).toHaveText('None yet.')
  await expect(h.locator('[data-holdout-judged]')).toHaveCount(0)
  await expect(page.locator('[data-judged-on]')).toHaveText('Claims judged on the test periods.')
  await expect(h.locator('[data-open-holdout]')).toBeVisible()
  // Nothing of the step a later backend serves is drawn, or asked for.
  await expect(h.locator('[data-holdout-said], [data-holdout-next], [data-ask-holdout], [data-cancel-holdout]')).toHaveCount(0)
  // Asking is not opening: "Not now" leaves it sealed, and focus returns to the button.
  await h.locator('[data-open-holdout]').click()
  const dialog = page.locator('[data-holdout-confirm]')
  await expect(dialog).toContainText('Open the hold-out')
  // The platform then refuses these dates to every other run, and the reader hears it before opening.
  await expect(dialog.locator('[data-holdout-only-one]')).toHaveText('After that, your other runs of these stocks, rule and dates can’t open theirs.')
  await expect(dialog.locator('[data-prompt-panel]')).toHaveAttribute('data-status', 'warning')
  await dialog.getByRole('button', { name: 'Not now' }).click()
  await expect(dialog).toBeHidden()
  await expect(h.locator('[data-open-holdout]')).toBeFocused()
  await expect(h).toHaveAttribute('data-holdout', 'sealed')
})

test('only the kept variant is offered the opening', async ({ page }) => {
  await open(page, QUIET, 'role=investor;plan=internal;holdout=other')
  const h = part(page)
  await expect(h).toHaveAttribute('data-holdout', 'sealed')
  await expect(h.locator('[data-open-holdout]')).toHaveCount(0)
  await expect(h.locator('[data-holdout-kept-only]')).toHaveText('Only the kept variant can open it.')
})

test('opening the hold-out is internal-only: Pro and Free see it sealed and are never offered the opening', async ({ page }) => {
  for (const plan of ['pro', 'free']) {
    await open(page, QUIET, `role=investor;plan=${plan};holdout=kept`)
    const h = part(page)
    await expect(h, plan).toHaveAttribute('data-holdout', 'sealed')
    await expect(h.locator('[data-holdout-reserved]'), plan).toBeVisible()
    await expect(page.locator('[data-open-holdout]'), plan).toHaveCount(0)
    await expect(page.getByRole('button', { name: /open hold-out/i }), plan).toHaveCount(0)
    await expect(page.locator('[data-holdout-kept-only]'), plan).toHaveCount(0)
  }
  // The same run on internal is offered it.
  await open(page, QUIET, 'role=investor;plan=internal;holdout=kept')
  await expect(part(page).locator('[data-open-holdout]')).toBeVisible()
})

test('a hold-out without numbers says why where the button was, on every plan and at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  for (const plan of ['internal', 'pro', 'free']) {
    await open(page, QUIET, `role=investor;plan=${plan};holdout=missing`)
    const h = part(page)
    // On a phone the check is one line, which says it before it opens.
    const line = page.getByRole('button', { name: 'Hold-out . No hold-out numbers.' })
    await expect(line, plan).toBeVisible()
    await line.click()
    await expect(h, plan).toHaveAttribute('data-holdout', 'sealed')
    await expect(h.locator('h3 [data-reason="No hold-out numbers"]'), plan).toBeVisible()
    await expect(h.locator('[data-holdout-no-numbers]'), plan).toBeVisible()
    await expect(h.locator('[data-holdout-no-numbers]'), plan).toHaveText('The time limit was reached before the work was done. The main results are complete. The hold-out was still charged.')
    await expect(page.locator('[data-open-holdout], [data-holdout-kept-only]'), plan).toHaveCount(0)
    // The dates kept apart stay; an empty record of openings that can never come does not.
    await expect(h.locator('[data-holdout-reserved]'), plan).toBeVisible()
    await expect(h.locator('[data-holdout-log]'), plan).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), plan).toBeLessThanOrEqual(0)
  }
})

test('a hold-out without numbers makes Checks no longer than one with numbers (FV-35)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const plan of ['internal', 'pro', 'free']) {
    const lengths: number[] = []
    for (const holdout of ['kept', 'missing']) {
      await open(page, QUIET, `role=investor;plan=${plan};detail=v2;holdout=${holdout}`)
      lengths.push(await pageLength(page, 1440))
    }
    expect(lengths[1], plan).toBeLessThanOrEqual(lengths[0])
  }
})

test('a run whose receipt has no hold-out line is never told that it was charged for one', async ({ page }) => {
  // The answer of a backend put back to before the step, for a run made with it: the same row, and nothing was paid.
  await open(page, QUIET, 'role=investor;plan=internal;holdout=unpaid')
  await expect(part(page).locator('[data-holdout-no-numbers]')).toHaveText('The time limit was reached before the work was done. The main results are complete.')
})

test('in a set, only the variant without hold-out numbers says so; the kept one keeps its button', async ({ page }) => {
  const state = 'role=investor;plan=internal;holdout=missing'
  await open(page, `${THREE}?variant=v001`, state)
  await expect(part(page).locator('[data-holdout-no-numbers]')).toContainText('The server ran out of room before the work was done.')
  await expect(part(page).locator('[data-open-holdout], [data-holdout-kept-only]')).toHaveCount(0)
  await open(page, `${THREE}?variant=v002`, state)
  await expect(part(page).locator('[data-open-holdout]')).toBeVisible()
  await expect(page.locator('[data-holdout-no-numbers]')).toHaveCount(0)
  await open(page, `${THREE}?variant=v003`, state)
  await expect(part(page).locator('[data-holdout-kept-only]')).toBeVisible()
  await expect(page.locator('[data-holdout-no-numbers]')).toHaveCount(0)
})

test('an opening refused for missing numbers says why, and the hold-out stays sealed', async ({ page }) => {
  // The page was read before the platform said that the numbers are missing.
  await open(page, QUIET, 'role=investor;plan=internal;holdout=kept')
  await cookies(page, 'role=investor;plan=internal;holdout=missing')
  await part(page).locator('[data-open-holdout]').click()
  await page.locator('[data-holdout-confirm-open]').click()
  const refused = part(page).locator('[data-holdout-refused="holdout_results_missing"]')
  await expect(refused).toContainText('There are no hold-out numbers to open. The time limit was reached before the work was done.')
  await expect(part(page)).toHaveAttribute('data-holdout', 'sealed')
})

test('seen before: dates whose results the owner has already seen are marked', async ({ page }) => {
  await open(page, QUIET, 'role=investor;holdout=seen')
  await openRecord(page)
  await expect(part(page).locator('[data-holdout-seen-before]')).toBeVisible()
  await expect(part(page).locator('[data-holdout-seen-before]')).toHaveText(/^\s*Seen before\s*You have already seen results on some of these dates\.\s*$/)
  await open(page, QUIET, 'role=investor;holdout=kept')
  await expect(part(page).locator('[data-holdout-seen-before]')).toHaveCount(0)
})

test('it opens once: the mark and the log change, claims are judged twice, a later run of the family is refused', async ({ page, context }) => {
  // The later run of the family is read before the opening, as a second tab would be.
  const later = await context.newPage()
  await later.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  // Its claims include the luck rows (Sharpe above chance, deflated Sharpe): internal plan only (ENG-352).
  await open(later, WINNERS_SET_KEPT, 'role=investor;plan=internal;holdout=kept')
  await expect(part(later).locator('[data-open-holdout]')).toBeVisible()

  await open(page, WINNERS, 'role=investor;plan=internal;holdout=kept;periods=left-out')
  const h = part(page)
  await h.locator('[data-open-holdout]').click()
  await page.locator('[data-holdout-confirm-open]').click()
  await expect(h).toHaveAttribute('data-holdout', 'opened')
  await expect(h.locator('[data-holdout-status="opened"]')).toHaveText(/^Opened on [A-Z][a-z]{2} \d{1,2}, \d{4} by you$/)
  await expect(h.locator('[data-holdout-opening-mark]')).toHaveCount(1)
  await expect(h.locator('[data-holdout-opening]')).toHaveCount(1)
  await expect(h.locator('[data-open-holdout]')).toHaveCount(0)
  // The record folds under the bar; its line names the numbers and the claims judged on them.
  await expect(h.locator('[data-fold="never"] [data-fold-summary]')).toContainText('Numbers and claims · Openings')
  await openRecord(page)
  // Each claim twice: its public state beside its state on the hold-out's numbers.
  const claims = h.locator('[data-holdout-claim]')
  await expect(claims).toHaveCount(3)
  await expect(h.locator('[data-holdout-claim="sharpe_above_chance"] [data-holdout-value]')).toBeVisible()
  await expect(h.locator('[data-holdout-claim="deflated_sharpe"]')).toHaveAttribute('data-holdout-state', 'not_evaluated')
  await expect(h.locator('[data-holdout-sealed]')).toContainText('Sharpe')
  // ENG-1570: its own periods, under a name the block does not already give to the public stretch.
  await expect(h.locator('[data-holdout-periods]')).toHaveText('Hold-out periods2 of 3')
  await expect(h.locator('[data-periods-left-out="1"]')).toContainText('One outcome happened only once in the learning days.')

  // The second opening, from the later run of the same family, is refused inline with its reason.
  await part(later).locator('[data-open-holdout]').click()
  await later.locator('[data-holdout-confirm-open]').click()
  const refused = part(later).locator('[data-holdout-refused="holdout_already_opened"]')
  await expect(refused).toBeVisible()
  await expect(refused.locator('[data-prompt-panel]')).toHaveAttribute('data-status', 'warning')
  await expect(refused).toContainText('It was already opened for these stocks, rule and dates.')
  // Read again, it shows the opening that stands, from the other run, and the dates as seen before.
  await later.reload()
  await expect(part(later)).toHaveAttribute('data-holdout', 'opened')
  await expect(part(later).locator('[data-holdout-status="opened"]')).toHaveText(/^Opened by another run on [A-Z][a-z]{2} \d{1,2}, \d{4}$/)
  await openRecord(later)
  await expect(part(later).locator('[data-holdout-other-run]')).toBeVisible()
  await expect(part(later).locator('[data-holdout-seen-before]')).toBeVisible()
  await expect(part(later).locator('[data-holdout-judged]')).toHaveCount(0)
  await later.close()

  // The same figures for every reader (FV-38: one reading): an admin reads the investor's claim.
  const investor = await h.locator('[data-holdout-claim]').allInnerTexts()
  expect(investor.length).toBeGreaterThan(0)
  await open(page, WINNERS, 'role=admin;plan=internal;holdout=kept')
  await openRecord(page)
  expect(await part(page).locator('[data-holdout-claim]').allInnerTexts()).toEqual(investor)
})

test('contact sheet: the hold-out, sealed and opened, light and dark', async ({ page }) => {
  // The hold-out and its open action are internal only (finance-backend MINIMUM_PLAN), as in the tests above.
  test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 writes the contact sheet')
  mkdirSync(out, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await open(page, WINNERS, 'role=investor;plan=internal;detail=v2;holdout=kept')
  await part(page).locator('[data-open-holdout]').click()
  await page.locator('[data-holdout-confirm-open]').click()
  await expect(part(page)).toHaveAttribute('data-holdout', 'opened')
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    for (const [name, path, state] of [['sealed', QUIET, 'role=investor;plan=internal;detail=v2;holdout=kept'], ['seen', QUIET, 'role=investor;plan=internal;detail=v2;holdout=seen'], ['opened', WINNERS, 'role=investor;plan=internal;detail=v2;holdout=kept']] as const) {
      await open(page, path, state)
      await expect(part(page)).toHaveAttribute('data-holdout', name === 'opened' ? 'opened' : 'sealed')
      await openRecord(page)
      await page.evaluate(() => document.fonts.ready)
      await page.addStyleTag({ content: 'body > * .fixed:not([data-result-block] *), header.sticky, [data-site-header] { opacity: 0 !important; }' })
      await page.locator('[data-result-block="honesty.hold_out"]').screenshot({ path: join(out, `holdout-${name}-${scheme}.png`) })
      if (name === 'sealed') {
        await part(page).locator('[data-open-holdout]').click()
        await page.locator('[data-holdout-confirm]').waitFor()
        await page.locator('[data-holdout-confirm]').screenshot({ path: join(out, `dialog-${scheme}.png`) })
        await page.keyboard.press('Escape')
      }
    }
  }
})
