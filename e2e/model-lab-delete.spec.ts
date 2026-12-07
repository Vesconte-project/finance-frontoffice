import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * Delete a run or a thesis (founder, 2026-12-07) on the synthetic fixtures: the quiet action,
 * the warning dialog with the agreed words, Cancel and Escape returning focus, a refusal said
 * inside the dialog, a failure that can be tried again, and after a delete: the thesis for a
 * run, the Lab for a thesis, with the deleted item (and a thesis's kept model) gone from the lists. Each test names its own
 * fixture world, so a delete never changes what another spec reads. PLAYWRIGHT_CAPTURE=1 also
 * writes the dialogs at 1440 × 900 and 390 × 844 to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-delete'

// A single run of the winners thesis, and the cheap thesis with its one run.
const RUN = fixtureId('test:one-5')
const WINNERS = fixtureId('thesis:winners')
const CHEAP = fixtureId('thesis:cheap')
// The model kept from the cheap thesis's run (`cheap-one`).
const CHEAP_MODEL = `${fixtureId('test:one-3')}-v001`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function preview(page: Page, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
}

async function go(page: Page, path: string) {
  await page.goto(path)
  await streamed(page)
}

/** The run's delete sits in the This run panel; on a phone that panel is behind one fold. */
async function runTrigger(page: Page) {
  const trigger = page.locator('[data-delete-open="run"]')
  if (!(await trigger.isVisible())) await page.locator('[data-fold-summary]').filter({ hasText: 'This run' }).first().click()
  await expect(trigger).toBeVisible()
  return trigger
}

const dialog = (page: Page, kind: 'run' | 'thesis') => page.locator(`[data-delete-confirm="${kind}"]`)

test('run: Cancel and Escape leave it, focus returns; Delete run lands on its thesis without it', async ({ page }) => {
  await preview(page, 'world=delete-run')
  await go(page, `/lab/runs/${RUN}`)
  const trigger = await runTrigger(page)
  await expect(trigger).toHaveText('Delete run')

  await trigger.click()
  const d = dialog(page, 'run')
  await expect(d).toBeVisible()
  await expect(d.locator('[data-prompt-panel]')).toHaveAttribute('data-status', 'warning')
  await expect(d.getByRole('heading', { name: 'Delete this run' })).toBeVisible()
  await expect(d).toContainText('Results are removed for good; its trial still counts for these stocks and rule.')
  await expect(d).toContainText('Coins are not refunded')
  // The safe answer has focus first.
  await expect(d.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await d.getByRole('button', { name: 'Cancel' }).click()
  await expect(d).toBeHidden()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await expect(d).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(d).toBeHidden()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await d.getByRole('button', { name: 'Delete run' }).click()
  await page.waitForURL(`**/lab/theses/${WINNERS}`)
  await streamed(page)
  await expect(page.locator(`a[href*="/lab/runs/${RUN}"]`)).toHaveCount(0)
  // Its page is gone too.
  await go(page, `/lab/runs/${RUN}`)
  await expect(page.locator('[data-run-report]')).toHaveCount(0)
})

test('thesis: Delete thesis lands on the Lab, without it', async ({ page }) => {
  await preview(page, 'world=delete-thesis')
  await go(page, `/lab/theses/${CHEAP}`)
  const trigger = page.locator('[data-delete-open="thesis"]')
  await expect(trigger).toHaveText('Delete thesis')
  await expect(trigger).toBeEnabled()
  await trigger.click()
  const d = dialog(page, 'thesis')
  await expect(d.getByRole('heading', { name: 'Delete this thesis and its runs' })).toBeVisible()
  await expect(d).toContainText('Results are removed for good; its trials still count for these stocks and rule.')
  await expect(d).toContainText('Coins are not refunded')
  await d.getByRole('button', { name: 'Cancel' }).click()
  await expect(d).toBeHidden()
  await expect(trigger).toBeFocused()

  // Its model is there before.
  expect((await page.request.get(`/api/model-lab/models/${CHEAP_MODEL}`)).status()).toBe(200)

  await trigger.click()
  await d.getByRole('button', { name: 'Delete thesis' }).click()
  await page.waitForURL((url) => url.pathname === '/lab')
  await streamed(page)
  await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
  await expect(page.locator(`a[href*="/lab/theses/${CHEAP}"]`)).toHaveCount(0)
  await expect(page.locator(`a[href*="/lab/theses/${WINNERS}"]`).first()).toBeAttached()
  // Its kept model went with it: not among the kept models, its card not found.
  await expect(page.locator(`a[href*="/lab/models/${CHEAP_MODEL}"]`)).toHaveCount(0)
  expect((await page.request.get(`/api/model-lab/models/${CHEAP_MODEL}`)).status()).toBe(404)
})

test('refusals are said inside the dialog, and nothing is deleted', async ({ page }) => {
  await preview(page, 'world=delete-refused;remove=busy')
  await go(page, `/lab/runs/${RUN}`)
  await (await runTrigger(page)).click()
  const d = dialog(page, 'run')
  await d.getByRole('button', { name: 'Delete run' }).click()
  await expect(d.locator('[data-delete-said="run_active"]')).toHaveText('The run is still queued or running.')
  // The answer will not change by asking again.
  await expect(d.locator('[data-delete-confirm-go]')).toBeDisabled()
  await expect(page).toHaveURL(new RegExp(`/lab/runs/${RUN}`))

  await preview(page, 'world=delete-refused;remove=proposed')
  await go(page, `/lab/theses/${WINNERS}`)
  await page.locator('[data-delete-open="thesis"]').click()
  const t = dialog(page, 'thesis')
  await t.getByRole('button', { name: 'Delete thesis' }).click()
  await expect(t.locator('[data-delete-said="thesis_model_proposed"]')).toHaveText('Its model is proposed. Withdraw the proposal first.')
  await expect(page).toHaveURL(new RegExp(`/lab/theses/${WINNERS}`))
  await page.keyboard.press('Escape')
  await go(page, `/lab/runs/${RUN}`)
  await expect(page.locator('[data-run-report]')).toBeVisible()
})

test('a failed request can be tried again; signed out says so', async ({ page }) => {
  await preview(page, 'world=delete-failed;remove=fail')
  await go(page, `/lab/theses/${CHEAP}`)
  await page.locator('[data-delete-open="thesis"]').click()
  const d = dialog(page, 'thesis')
  await d.getByRole('button', { name: 'Delete thesis' }).click()
  await expect(d.locator('[data-delete-said="failed"]')).toHaveText('That didn’t go through. Try again.')
  await expect(d.locator('[data-delete-confirm-go]')).toBeEnabled()

  await preview(page, 'world=delete-failed;remove=signed-out')
  await d.getByRole('button', { name: 'Delete thesis' }).click()
  await expect(d.locator('[data-delete-said="failed"]')).toHaveText('Sign in to use Model Lab.')
  await expect(page).toHaveURL(new RegExp(`/lab/theses/${CHEAP}`))
})

test('the dialogs at desktop and phone width, light theme (capture only)', async ({ page }) => {
  test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 only')
  mkdirSync(out, { recursive: true })
  await preview(page, 'world=delete-capture')
  for (const [name, size] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]] as const) {
    await page.setViewportSize(size)
    await go(page, `/lab/runs/${RUN}`)
    await (await runTrigger(page)).click()
    await expect(dialog(page, 'run')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await page.screenshot({ path: join(out, `run-dialog-${name}.png`) })
    await page.keyboard.press('Escape')
    await go(page, `/lab/theses/${CHEAP}`)
    await page.locator('[data-delete-open="thesis"]').click()
    await expect(dialog(page, 'thesis')).toBeVisible()
    await page.screenshot({ path: join(out, `thesis-dialog-${name}.png`) })
    await page.keyboard.press('Escape')
  }
})
