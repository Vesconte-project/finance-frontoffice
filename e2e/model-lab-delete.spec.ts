import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from './fixtures/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { defaultValues } from '../lib/model-lab/params'
import { streamed } from './fixtures/streaming'

/*
 * Deleting something of the Lab on its made-up worlds: the question, the way back said where the
 * reader lands, the list of what can still come back, every refusal in words, and an answer that
 * comes late. Each test names a world of its own, so a delete never changes what another spec reads. PLAYWRIGHT_CAPTURE=1 also
 * writes the dialog, the notice and the list, light and dark at 1440 and 390 px, to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-delete'

// Single runs of the winners thesis, and the cheap thesis with its one run and the model kept from it.
const RUN = fixtureId('test:one-5')
const OTHER_RUN = fixtureId('test:one-1')
const WINNERS = fixtureId('thesis:winners')
const CHEAP = fixtureId('thesis:cheap')
const CHEAP_MODEL = `${fixtureId('test:one-3')}-v001`
const WIDTHS = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const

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
async function trigger(page: Page, kind: 'run' | 'thesis') {
  const button = page.locator(`[data-delete-open="${kind}"]`)
  if (kind === 'run' && page.viewportSize()!.width < 768) await page.locator('[data-fold-summary]').filter({ hasText: 'This run' }).first().click()
  await expect(button).toBeVisible()
  return button
}

const dialog = (page: Page, kind: 'run' | 'thesis') => page.locator(`[data-delete-confirm="${kind}"]`)
const confirm = (page: Page, kind: 'run' | 'thesis') => dialog(page, kind).getByRole('button', { name: 'Delete', exact: true })
const notice = (page: Page) => page.locator('[data-removal-notice]')
const list = (page: Page) => page.getByRole('region', { name: 'Recently deleted' })
const rows = (page: Page) => list(page).locator('[data-deleted]')
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
const tall = async (button: Locator) => expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44)

/** Keeps what this path answers until it is let go, and counts what was asked. */
async function hold(page: Page, path: string) {
  let release = () => {}
  const gate = new Promise<void>((go) => { release = go })
  const asked: string[] = []
  await page.route(path, async (route) => {
    asked.push(route.request().url())
    await gate
    await route.continue()
  })
  return { release, asked }
}
const ASK = '**/api/platform/removals'
const UNDO = '**/api/platform/removals/*/undo'

/** Deletes it and waits for the page it lands on. */
async function remove(page: Page, kind: 'run' | 'thesis', id: string, lands: string) {
  await go(page, kind === 'run' ? `/lab/runs/${id}` : `/lab/theses/${id}`)
  await (await trigger(page, kind)).click()
  await confirm(page, kind).click()
  await page.waitForURL((url) => url.pathname === lands)
  await expect(notice(page)).toBeVisible()
  await streamed(page)
}

for (const [device, size] of Object.entries(WIDTHS)) {
  test(`${device}, keyboard only: a run is kept, deleted, and brought back with Undo`, async ({ page }) => {
    await page.setViewportSize(size)
    await preview(page, `world=delete-run-${device}`)
    await go(page, `/lab/runs/${RUN}`)
    const open = await trigger(page, 'run')
    await expect(open).toHaveText('Delete run')
    if (device === 'phone') await tall(open)

    await open.focus()
    await page.keyboard.press('Enter')
    const d = dialog(page, 'run')
    await expect(d.getByRole('heading', { name: 'Delete this run', exact: true })).toBeVisible()
    // What does not come back is in the sentence that is read out with the question.
    await expect(page.getByRole('dialog', { name: 'Delete this run' })).toHaveAccessibleDescription('Kept in Recently deleted for 30 days; tries still count and coins stay spent.')
    await noSideways(page)
    // The safe answer has the focus, and both ways out give it back.
    await expect(d.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(d).toBeHidden()
    await expect(open).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(d).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await expect(open).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(d.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(confirm(page, 'run')).toBeFocused()
    await page.keyboard.press('Enter')
    await page.waitForURL(`**/lab/theses/${WINNERS}`)
    // Said to a screen reader as well, with the way back in hand.
    await expect(notice(page).getByRole('status')).toHaveText('Run deleted.')
    const undo = notice(page).getByRole('button', { name: 'Undo' })
    await expect(undo).toBeFocused()
    await expect(undo).toHaveAccessibleDescription('Run deleted.')
    if (device === 'phone') await tall(undo)
    await streamed(page)
    await expect(page.locator(`a[href*="/lab/runs/${RUN}"]`)).toHaveCount(0)
    await noSideways(page)

    await page.keyboard.press('Enter')
    await page.waitForURL(`**/lab/runs/${RUN}`)
    await expect(notice(page).getByRole('status')).toHaveText('Run brought back.')
    await expect(notice(page).getByRole('button')).toHaveCount(0)
    await expect(page.locator('[data-run-report]')).toBeVisible()
    // It goes with the next page.
    await page.goBack()
    await page.waitForURL(`**/lab/theses/${WINNERS}`)
    await expect(notice(page)).toHaveCount(0)
    await expect(page.locator(`a[href*="/lab/runs/${RUN}"]`).first()).toBeAttached()
  })

  test(`${device}: a thesis leaves the Lab with its model, and comes back from the list`, async ({ page }) => {
    await page.setViewportSize(size)
    await preview(page, `world=delete-thesis-${device}`)
    await go(page, '/lab')
    await expect(list(page)).toHaveCount(0)

    await go(page, `/lab/theses/${CHEAP}`)
    const statement = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
    expect((await page.request.get(`/api/model-lab/models/${CHEAP_MODEL}`)).status()).toBe(200)
    // Whoever goes by keyboard meets the page's own actions first.
    const open = await trigger(page, 'thesis')
    await page.locator('header').getByRole('link', { name: 'Test again' }).focus()
    await page.keyboard.press('Tab')
    await expect(open).toBeFocused()
    await open.click()
    const d = dialog(page, 'thesis')
    await expect(d.getByRole('heading', { name: 'Delete this thesis, run and model' })).toBeVisible()
    await confirm(page, 'thesis').click()
    await page.waitForURL((url) => url.pathname === '/lab')
    await expect(notice(page).getByRole('status')).toHaveText('Thesis deleted.')
    await streamed(page)
    await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
    await expect(page.locator(`a[href*="/lab/theses/${CHEAP}"]`)).toHaveCount(0)
    await expect(page.locator(`a[href*="/lab/models/${CHEAP_MODEL}"]`)).toHaveCount(0)
    expect((await page.request.get(`/api/model-lab/models/${CHEAP_MODEL}`)).status()).toBe(404)

    // Another day: no notice, only the list.
    await go(page, '/lab')
    await expect(notice(page)).toHaveCount(0)
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toContainText(statement)
    await expect(rows(page)).toContainText(/Thesis · Deleted [A-Z][a-z]{2} \d{1,2}(, \d{4})?\. Gone for good on [A-Z][a-z]{2} \d{1,2}(, \d{4})?\./)
    await noSideways(page)
    const back = rows(page).getByRole('button', { name: `Bring back ${statement}` })
    if (device === 'phone') await tall(back)
    await back.focus()
    await page.keyboard.press('Enter')
    await page.waitForURL(`**/lab/theses/${CHEAP}`)
    await expect(notice(page).getByRole('status')).toHaveText('Thesis brought back.')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(statement)
    expect((await page.request.get(`/api/model-lab/models/${CHEAP_MODEL}`)).status()).toBe(200)
    await go(page, '/lab')
    await expect(list(page)).toHaveCount(0)
  })
}

test('a run whose thesis is deleted too waits for it, and older rows are behind one line', async ({ page }) => {
  await preview(page, 'world=delete-both')
  await remove(page, 'run', OTHER_RUN, `/lab/theses/${WINNERS}`)
  await remove(page, 'run', RUN, `/lab/theses/${WINNERS}`)
  await remove(page, 'thesis', WINNERS, '/lab')
  await expect(rows(page)).toHaveCount(3)
  // The three share one sentence, so each run is named by its number.
  await expect(rows(page).nth(1).locator('p').first()).toHaveText('Run 2')
  await expect(rows(page).nth(1)).toContainText('Bring back its thesis first.')
  await expect(rows(page).nth(1).getByRole('button')).toHaveCount(0)
  await expect(rows(page).nth(2)).toBeHidden()
  // The line goes with the press, and the focus is on the row it showed, not at the page's top.
  await list(page).getByRole('button', { name: 'Show 1 more' }).press('Enter')
  await expect(rows(page).nth(2).locator('p').first()).toHaveText('Run 1')
  await expect(list(page).getByRole('listitem').nth(2)).toBeFocused()
  await rows(page).nth(0).getByRole('button').click()
  await page.waitForURL(`**/lab/theses/${WINNERS}`)
  await go(page, '/lab')
  await expect(rows(page)).toHaveCount(2)
  await rows(page).nth(0).getByRole('button', { name: /^Bring back Run 2 of / }).click()
  await page.waitForURL(`**/lab/runs/${RUN}`)
  await expect(notice(page).getByRole('status')).toHaveText('Run brought back.')
})

test('the list is the last thing on a narrow page, and the last panel beside a wide one', async ({ page }) => {
  await preview(page, 'world=delete-place')
  await remove(page, 'run', RUN, `/lab/theses/${WINNERS}`)
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/lab')
    await expect(rows(page)).toHaveCount(1)
    const [deleted, start, links, theses] = await Promise.all([list(page), page.locator('[data-start-by-job]'), page.locator('[data-home-links]'), page.locator('[data-home-theses]')].map(async (part) => (await part.boundingBox())!))
    expect(deleted.y, `${width}: under the places`).toBeGreaterThan(links.y + links.height)
    if (width < 1200) expect(deleted.y, `${width}: after a new start`).toBeGreaterThan(start.y + start.height)
    else {
      expect(deleted.x, 'in the rail').toBe(links.x)
      expect(deleted.x).toBeGreaterThan(theses.x + theses.width)
    }
    // The day it goes is on one line, and one word as long as the row stays inside it.
    expect((await rows(page).getByText(/^Gone for good on/).boundingBox())!.height, `${width}: the date`).toBeLessThan(24)
    const inside = await rows(page).locator('p').first().evaluate((name) => { name.textContent = 'x'.repeat(300); return name.scrollWidth <= name.clientWidth })
    expect(inside, `${width}: a long word`).toBe(true)
    await noSideways(page)
  }
})

test('an account whose only thesis is deleted still finds it', async ({ page }) => {
  await preview(page, 'world=delete-empty')
  await remove(page, 'thesis', CHEAP, '/lab')
  // The page of an account with no thesis.
  await preview(page, 'world=delete-empty;account=empty')
  await go(page, '/lab')
  await expect(rows(page)).toHaveCount(1)
})

test('refusals are said inside the dialog, and nothing is deleted', async ({ page }) => {
  for (const [remove, kind, reason, text] of [
    ['busy', 'run', 'run_active', 'The run, or its hold-out, is still queued or running. Cancel it or wait, then delete.'],
    ['proposed', 'thesis', 'thesis_model_proposed', 'Its model is proposed. Withdraw the proposal first.'],
    ['read-only', 'thesis', 'read_only_role', 'Your role can only read.'],
    ['often', 'thesis', 'too_many_today', 'Too many deletions today. Try again tomorrow.'],
  ] as const) {
    await preview(page, `world=delete-refused;remove=${remove}`)
    await go(page, kind === 'run' ? `/lab/runs/${RUN}` : `/lab/theses/${WINNERS}`)
    await (await trigger(page, kind)).click()
    await confirm(page, kind).click()
    await expect(dialog(page, kind).locator(`[data-delete-said="${reason}"]`)).toHaveText(text)
    // The answer will not change by asking again: that button goes, and the focus is on the way out.
    await expect(confirm(page, kind)).toHaveCount(0)
    const close = dialog(page, kind).getByRole('button', { name: 'Close' })
    await expect(close).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog(page, kind)).toBeHidden()
    await expect(page.locator(`[data-delete-open="${kind}"]`)).toBeFocused()
    // Another time is another question.
    await page.keyboard.press('Enter')
    await expect(confirm(page, kind)).toBeVisible()
    await expect(dialog(page, kind).locator('[data-delete-said]')).toHaveCount(0)
  }
  await go(page, `/lab/runs/${RUN}`)
  await expect(page.locator('[data-run-report]')).toBeVisible()
})

test('a request that did not go through can be sent again; signed out says so', async ({ page }) => {
  await preview(page, 'world=delete-failed;remove=fail')
  await go(page, `/lab/theses/${CHEAP}`)
  await (await trigger(page, 'thesis')).click()
  const said = dialog(page, 'thesis').locator('[data-delete-said]')
  await confirm(page, 'thesis').press('Enter')
  await expect(said).toHaveText('Not available right now. Try again later.')
  // The next press is where the last one was.
  await expect(confirm(page, 'thesis')).toBeFocused()
  await preview(page, 'world=delete-failed;remove=signed-out')
  await confirm(page, 'thesis').click()
  await expect(said).toHaveText('Sign in again to continue.')
  // The answer is lost on the way; the thesis is deleted all the same, and the next press finds it so.
  await preview(page, 'world=delete-failed')
  await page.route('**/api/platform/removals', async (route) => { await route.fetch(); await route.abort() }, { times: 1 })
  await confirm(page, 'thesis').click()
  await expect(said).toHaveText('That may not have gone through. Try again.')
  await confirm(page, 'thesis').click()
  await page.waitForURL((url) => url.pathname === '/lab')
  await expect(notice(page).getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
})

test('while it is being deleted, no way out of the dialog says it was not', async ({ page }) => {
  await preview(page, 'world=delete-held')
  await go(page, `/lab/theses/${CHEAP}`)
  const open = await trigger(page, 'thesis')
  const held = await hold(page, ASK)
  await open.click()
  await confirm(page, 'thesis').dblclick()
  const d = dialog(page, 'thesis')
  const going = d.getByRole('button', { name: 'Deleting…' })
  await expect(going).toBeFocused()
  await page.keyboard.press('Enter')
  // Cancel is no longer true, so it answers nothing.
  await expect(d.getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true')
  await d.getByRole('button', { name: 'Cancel' }).click({ force: true })
  await expect(d).toBeVisible()
  // Escape only puts the dialog away: the page says what is going on, and the way back in is the same button.
  await page.keyboard.press('Escape')
  await expect(d).toBeHidden()
  await expect(open).toHaveText('Deleting…')
  await expect(open).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(going).toBeVisible()
  await page.keyboard.press('Escape')
  expect(held.asked).toHaveLength(1)
  held.release()
  await page.waitForURL((url) => url.pathname === '/lab')
  await expect(notice(page).getByRole('status')).toHaveText('Thesis deleted.')
})

test('a refusal that comes after the dialog was put away opens it again', async ({ page }) => {
  await preview(page, 'world=delete-held-refused;remove=busy')
  await go(page, `/lab/theses/${CHEAP}`)
  const open = await trigger(page, 'thesis')
  const held = await hold(page, ASK)
  await open.click()
  await confirm(page, 'thesis').click()
  await page.keyboard.press('Escape')
  await expect(dialog(page, 'thesis')).toBeHidden()
  held.release()
  await expect(dialog(page, 'thesis').locator('[data-delete-said]')).toHaveText('One of its runs or hold-outs is still queued or running. Cancel it or wait, then delete.')
  await expect(dialog(page, 'thesis').getByRole('button', { name: 'Close' })).toBeFocused()
  await expect(open).toHaveText('Delete thesis')
})

test('an answer that comes after the reader left moves nobody, and is said where they are', async ({ page }) => {
  await preview(page, 'world=delete-late')
  await go(page, `/lab/theses/${CHEAP}`)
  const deleting = await hold(page, ASK)
  await (await trigger(page, 'thesis')).click()
  await confirm(page, 'thesis').click()
  await page.keyboard.press('Escape')
  for (const next of ['/lab', '/lab/models']) {
    await page.locator(`a[href="${next}"]:visible`).first().click()
    await page.waitForURL((url) => url.pathname === next)
    await streamed(page)
  }
  await expect(page.locator(`a[href*="${CHEAP_MODEL}"]`).first()).toBeAttached()
  deleting.release()
  await expect(notice(page).getByRole('status')).toHaveText('Thesis deleted.')
  await expect(page).toHaveURL(/\/lab\/models$/)
  // The page they are on follows, and what they were doing keeps the focus.
  await expect(page.locator(`a[href*="${CHEAP_MODEL}"]`)).toHaveCount(0)
  const undo = notice(page).getByRole('button', { name: 'Undo' })
  await expect(undo).not.toBeFocused()

  // Undo, the same.
  const undoing = await hold(page, UNDO)
  await undo.dblclick()
  await page.locator('a[href="/lab"]:visible').first().click()
  await page.waitForURL((url) => url.pathname === '/lab')
  await expect(rows(page)).toHaveCount(1)
  undoing.release()
  await expect(notice(page).getByRole('status')).toHaveText('Thesis brought back.')
  await expect(page).toHaveURL(/\/lab$/)
  await expect(list(page)).toHaveCount(0)
  expect(undoing.asked).toHaveLength(1)
})

test('a refusal that comes after the reader left is said where they are, with nothing to press', async ({ page }) => {
  await preview(page, 'world=delete-late-refused;remove=busy')
  await go(page, `/lab/theses/${CHEAP}`)
  const held = await hold(page, ASK)
  await (await trigger(page, 'thesis')).click()
  await confirm(page, 'thesis').click()
  await page.keyboard.press('Escape')
  await page.locator('a[href="/lab"]:visible').first().click()
  await page.waitForURL((url) => url.pathname === '/lab')
  await streamed(page)
  held.release()
  await expect(notice(page).getByRole('status')).toHaveText('One of its runs or hold-outs is still queued or running. Cancel it or wait, then delete.')
  await expect(notice(page).getByRole('button')).toHaveCount(0)
  await expect(page.locator(`a[href*="/lab/theses/${CHEAP}"]`).first()).toBeVisible()
})

test('an answer that comes after the reader left the Lab changes nothing under them', async ({ page }) => {
  await preview(page, 'world=delete-left')
  await go(page, `/lab/theses/${CHEAP}`)
  const held = await hold(page, ASK)
  await (await trigger(page, 'thesis')).click()
  await confirm(page, 'thesis').click()
  await page.keyboard.press('Escape')
  await page.locator('a[href="/"]:visible').first().click()
  await page.waitForURL((url) => url.pathname === '/')
  const answered = page.waitForResponse(ASK)
  held.release()
  expect((await answered).status()).toBe(201)
  await page.waitForTimeout(800)
  expect(new URL(page.url()).pathname).toBe('/')
})

test('going back after a delete never leads to the page of what is gone', async ({ page }) => {
  await preview(page, 'world=delete-back')
  await go(page, '/lab')
  await page.locator(`a[href="/lab/theses/${WINNERS}"]:visible`).first().click()
  await page.waitForURL(`**/lab/theses/${WINNERS}`)
  await streamed(page)
  await page.locator(`a[href^="/lab/runs/${RUN}"]:visible`).first().click()
  await page.waitForURL((url) => url.pathname === `/lab/runs/${RUN}`)
  await streamed(page)
  await (await trigger(page, 'run')).click()
  await confirm(page, 'run').click()
  await page.waitForURL(`**/lab/theses/${WINNERS}`)
  await expect(notice(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/lab/theses/${WINNERS}$`))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator(`a[href*="/lab/runs/${RUN}"]`)).toHaveCount(0)
  await page.goBack()
  await page.waitForURL((url) => url.pathname === '/lab')
  await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
})

test('what was deleted in another tab is said to be gone, with nothing to undo', async ({ page }) => {
  await preview(page, 'world=delete-twice')
  await go(page, `/lab/runs/${RUN}`)
  expect((await page.request.post('/api/platform/removals', { data: { kind: 'thesis', id: WINNERS } })).status()).toBe(201)
  await (await trigger(page, 'run')).click()
  await confirm(page, 'run').click()
  await expect(notice(page).getByRole('status')).toHaveText('Already deleted.')
  await expect(notice(page).getByRole('button')).toHaveCount(0)
})

test('once the erase begins, Undo and the list say it can’t come back', async ({ page }) => {
  await preview(page, 'world=delete-erasing')
  await remove(page, 'thesis', CHEAP, '/lab')
  await preview(page, 'world=delete-erasing;remove=erasing')
  await notice(page).getByRole('button', { name: 'Undo' }).click()
  const text = 'It is being erased and can’t come back.'
  await expect(notice(page).getByRole('status')).toHaveText(text)
  await expect(notice(page).getByRole('button')).toHaveCount(0)
  await expect(notice(page).getByText(text)).toBeFocused()
  // It is in the list no more.
  await expect(list(page)).toHaveCount(0)
  await preview(page, 'world=delete-erasing')
  await go(page, '/lab')
  await preview(page, 'world=delete-erasing;remove=erasing')
  await rows(page).getByRole('button').press('Enter')
  await expect(rows(page).getByRole('status')).toHaveText(text)
  await expect(rows(page).getByRole('button')).toHaveCount(0)
  // The sentence stays for whoever pressed, and so does their place.
  await page.waitForTimeout(1500)
  await expect(rows(page).getByRole('status')).toHaveText(text)
  await expect(rows(page).getByRole('status')).toBeFocused()
  await expect(page).toHaveURL(/\/lab$/)
})

test('nothing is offered where the backend does not delete it yet, and nothing else changes', async ({ page }) => {
  for (const remove of ['off', 'unread']) {
    await preview(page, `world=delete-off;remove=${remove}`)
    await go(page, `/lab/theses/${CHEAP}`)
    await expect(page.getByRole('link', { name: 'Test again' }).first()).toBeVisible()
    await expect(page.locator('[data-delete-open]')).toHaveCount(0)
    await go(page, `/lab/runs/${RUN}`)
    await expect(page.locator('[data-run-report]')).toBeVisible()
    await expect(page.locator('[data-delete-open]')).toHaveCount(0)
    await go(page, '/lab')
    await expect(page.locator('[data-thesis-row]').first()).toBeVisible()
    await expect(list(page)).toHaveCount(0)
    await expect(page.locator('main [data-prompt-panel][data-status="error"]')).toHaveCount(0)
  }
})

test('no page waits for what can be deleted: the action comes when its answer does', async ({ page }) => {
  await preview(page, 'world=delete-slow')
  await remove(page, 'run', OTHER_RUN, `/lab/theses/${WINNERS}`)
  await preview(page, 'world=delete-slow;remove=slow')
  for (const [path, first, late] of [
    [`/lab/theses/${CHEAP}`, page.getByRole('link', { name: 'Test again' }).first(), page.locator('[data-delete-open="thesis"]')],
    [`/lab/runs/${RUN}`, page.locator('[data-run-report]').filter({ visible: true }), page.locator('[data-delete-open="run"]').filter({ visible: true })],
    ['/lab', page.locator('[data-thesis-row]').first(), rows(page)],
  ] as const) {
    await page.goto(path, { waitUntil: 'commit' })
    await expect(first).toBeVisible()
    expect(await late.count(), path).toBe(0)
    await expect(late).toBeVisible({ timeout: 10_000 })
  }
})

test('the period a deleted run opened reads as already opened', async ({ page }) => {
  const state = 'world=delete-holdout;plan=internal;holdout=kept'
  await preview(page, state)
  expect((await page.request.post(`/api/model-lab/tests/${RUN}/variants/v001/holdout/open`, { data: {} })).status()).toBe(200)
  await remove(page, 'run', RUN, `/lab/theses/${WINNERS}`)
  await go(page, `/lab/runs/${OTHER_RUN}?tab=checks`)
  const part = page.locator('[data-result-block="honesty.hold_out"] [data-part="Hold-out"]')
  await expect(part.locator('[data-holdout-status="opened"]')).toHaveText(/^Opened by a run you have since deleted on [A-Z][a-z]{2} \d{1,2}, \d{4}$/)
  await part.locator('[data-fold-summary]').click()
  await expect(part.locator('[data-holdout-other-run]')).toHaveText('Opened from a run you have since deleted.')
  await expect(part.locator('[data-holdout-opening]')).not.toContainText('variant')
  await expect(part.locator('a')).toHaveCount(0)
})

test('a run that stopped is deleted from its progress page, and comes back', async ({ page }) => {
  await preview(page, 'world=delete-stopped;run=queued')
  const { summary: { sentence } } = await (await page.request.get(`/api/model-lab/theses/${CHEAP}`)).json()
  const started = await page.request.post('/api/model-lab/runs', { headers: { 'Idempotency-Key': 'delete-stopped-0001' }, data: {
    sentence, assets: ['PFE', 'VZ'], rigor: 'standard', families: ['Momentum'], reuseTestId: null, thesisId: CHEAP, registerCandidate: false,
    values: { ...defaultValues(), horizon: sentence.horizons, gain: sentence.gains, loss: sentence.losses, label: [sentence.does], regime: [sentence.condition], bench: [sentence.benchmark] },
    diagnostics: { scout: false, decay: false, robust: false, lookahead: false },
  } })
  expect(started.ok(), await started.text()).toBe(true)
  const run = await started.json()
  await go(page, `/lab/runs/${run.id}`)
  await expect(page.locator('[data-delete-open]')).toHaveCount(0)
  await page.request.post(`/api/model-lab/runs/${run.id}/cancel`, { data: {} })
  await remove(page, 'run', run.id, `/lab/theses/${CHEAP}`)
  await expect(notice(page).getByRole('status')).toHaveText('Run deleted.')
  // Undo leads to the page it was deleted from.
  await notice(page).getByRole('button', { name: 'Undo' }).click()
  await page.waitForURL(`**/lab/runs/${run.id}`)
  await expect(notice(page).getByRole('status')).toHaveText('Run brought back.')
  await expect(page.locator('[data-delete-open="run"]')).toBeVisible()

  // The list knows only its other address, which has no results and still lets it go.
  await remove(page, 'run', run.id, `/lab/theses/${CHEAP}`)
  await go(page, '/lab')
  await rows(page).getByRole('button').click()
  await page.waitForURL(`**/lab/runs/${run.testId}`)
  await expect(page.getByText('No results for this run')).toBeVisible()
  await remove(page, 'run', run.testId, '/lab')
  await expect(rows(page)).toHaveCount(1)
})

for (const [device, size] of Object.entries(WIDTHS)) for (const colorScheme of ['light', 'dark'] as const) {
  test(`capture: the dialog, the notice and the list, ${device}, ${colorScheme}`, async ({ browser }) => {
    test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 only')
    mkdirSync(out, { recursive: true })
    const context = await browser.newContext({ viewport: size, colorScheme, deviceScaleFactor: 2, baseURL: BASE })
    const page = await context.newPage()
    const shot = (name: string) => page.screenshot({ path: join(out, `${name}-${device}-${colorScheme}.png`) })
    await preview(page, `world=delete-capture-${device}-${colorScheme}`)
    await go(page, `/lab/theses/${WINNERS}`)
    await (await trigger(page, 'thesis')).click()
    await expect(dialog(page, 'thesis')).toBeVisible()
    await page.waitForTimeout(900)
    await shot('dialog-thesis')
    await page.keyboard.press('Escape')
    await remove(page, 'run', RUN, `/lab/theses/${WINNERS}`)
    await page.waitForTimeout(600)
    await shot('notice-run')
    await remove(page, 'run', OTHER_RUN, `/lab/theses/${WINNERS}`)
    await remove(page, 'thesis', CHEAP, '/lab')
    await page.waitForTimeout(1200)
    await shot('notice-thesis')
    await list(page).scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await shot('list')
    await list(page).screenshot({ path: join(out, `list-panel-${device}-${colorScheme}.png`) })
    await page.mouse.move(0, 0)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(600)
    await page.screenshot({ path: join(out, `lab-full-${device}-${colorScheme}.png`), fullPage: true })
    await context.close()
  })
}
