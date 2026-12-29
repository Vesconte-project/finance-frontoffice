import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { pageLength } from './fixtures/page-length'
import { streamed } from './fixtures/streaming'

/*
 * ENG-504 on the synthetic fixtures (`holdoutStep=`): the hold-out asked for apart, at a price shown first, followed
 * until it ends, cancelled, asked again, and opened by its own numbers. Each state at 1280 and at 320 px says where it
 * stands, what it costs and what comes next. A backend without the step is in `model-lab-holdout.spec.ts`.
 * PLAYWRIGHT_CAPTURE=1 writes a picture of each state to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const SINGLE = `/lab/runs/${fixtureId('test:one-1')}`
/** A set of three, its middle variant kept. */
const THREE = `/lab/runs/${fixtureId('results:set-three')}`
const EXPIRED = `/lab/runs/${fixtureId('results:set-expired')}`
const WIDTHS = [1280, 320] as const
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-holdout-step'
const INTERNAL = 'role=investor;plan=internal;detail=v2;holdout=kept'

const errors: string[] = []
test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('console', (message) => { if (message.type() === 'error' && !/clerk|Failed to load resource/i.test(message.text())) errors.push(message.text()) })
  page.on('pageerror', (error) => { if (!/clerk/i.test(String(error))) errors.push(String(error)) })
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

const block = (page: Page) => page.locator('[data-part="Hold-out"]')
const said = (page: Page) => block(page).locator('[data-holdout-said]')
/** Both sentences: the focus lands here when a button goes. */
const stands = (page: Page) => block(page).locator('#holdout-said')
const next = (page: Page) => block(page).locator('[data-holdout-next]')
const askButton = (page: Page) => block(page).locator('[data-ask-holdout]')
const cancelButton = (page: Page) => block(page).locator('[data-cancel-holdout]')

async function cookie(page: Page, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
}

let worlds = 0
const ownWorld = () => `hs-${test.info().workerIndex}-${Date.now().toString(36)}-${worlds++}`
/** A page on a world of its own, so what one test asks for changes no other. */
async function open(page: Page, path: string, state: string, world = ownWorld()) {
  await cookie(page, `${state};world=${world}`)
  await page.goto(path === EXPIRED ? path : `${path}${path.includes('?') ? '&' : '?'}tab=checks`)
  await streamed(page)
  await expect(block(page)).toBeAttached()
  await unfold(page)
  return world
}
/** On a phone the check is one line, which says where the hold-out stands before it opens. */
async function unfold(page: Page) {
  if (await block(page).isVisible()) return
  await page.getByRole('button', { name: /^Hold-out/ }).click()
  await expect(block(page)).toBeVisible()
}
/** Where a sign-in link brings the reader back: the page, then what its address says. The order is not ours: the development sign-in service sorts it on the first load. */
async function backTo(link: Locator) {
  const back = new URL(new URL((await link.getAttribute('href'))!, 'http://site').searchParams.get('redirect_url')!, 'http://site')
  return [back.pathname, ...[...back.searchParams].sort()]
}
async function sound(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), name).toBeLessThanOrEqual(0)
  expect(errors, name).toEqual([])
}
async function shot(page: Page, name: string, selector = '[data-part="Hold-out"]') {
  if (!capture) return
  mkdirSync(out, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  await page.locator(selector).first().screenshot({ path: join(out, `${name}-${page.viewportSize()?.width}.png`) })
}

type State = Readonly<{ name: string; path: string; state: string; line: string; said: string | RegExp; next: string | RegExp | null; button: string | null; cancel?: boolean }>
const KEPT = 'Kept apart. This test has shown no numbers on these months.'
const UNTIL = /You can (ask|open them) until [A-Z][a-z]{2} \d{1,2}, \d{4}, 09:00 UTC\.$/
const GAVE = /^The hold-out gave its numbers: return after costs [+−]?\d+\.\d%, \d+\.\d points (ahead of|behind) the benchmark\. These months now count as seen\.$/
const STATES: readonly State[] = [
  { name: 'ask', path: SINGLE, state: 'holdoutStep=ask', line: 'Kept apart · not opened', said: KEPT, next: UNTIL, button: 'Run hold-out · 1.3 coins' },
  { name: 'ask-seen', path: SINGLE, state: 'holdout=seen;holdoutStep=ask', line: 'Kept apart · not opened', said: 'Kept apart. Seen before: you have already seen results on some of these dates.', next: UNTIL, button: 'Run hold-out · 1.3 coins' },
  { name: 'ask-bare', path: SINGLE, state: 'holdoutStep=bare', line: 'Kept apart · not opened', said: KEPT, next: null, button: 'Run hold-out · 1.3 coins' },
  { name: 'ask-long', path: SINGLE, state: 'holdoutStep=long', line: 'Kept apart · not opened', said: KEPT, next: /^It takes about 2\.5 hours\. The limit is 2 hours\. Past it there are no numbers and no charge\. You can ask until /, button: 'Run hold-out · 1.3 coins' },
  { name: 'ask-set', path: `${THREE}?variant=v002`, state: 'holdoutStep=ask', line: 'Kept apart · not opened', said: KEPT, next: UNTIL, button: 'Run hold-out · 1.3 coins' },
  { name: 'other-variant', path: `${THREE}?variant=v001`, state: 'holdoutStep=ask', line: 'Kept apart · not opened', said: KEPT, next: 'Only the kept variant, v2, can run it. Open v2', button: null },
  { name: 'nothing-kept', path: SINGLE, state: 'holdout=other;holdoutStep=ask', line: 'Kept apart · not opened', said: KEPT, next: 'Keep this variant to run its hold-out.', button: null },
  { name: 'plan', path: SINGLE, state: 'plan=pro;holdoutStep=ask', line: 'Kept apart · not opened', said: KEPT, next: 'The hold-out needs the internal plan.', button: null },
  { name: 'stored', path: SINGLE, state: 'holdoutStep=stored', line: 'Kept apart · not opened', said: 'Kept apart. Its numbers on these months are stored and not shown yet.', next: /^Opening them costs nothing\. You can open them until /, button: 'Open hold-out' },
  { name: 'paid-before', path: SINGLE, state: 'holdout=missing;holdoutStep=ask', line: 'No hold-out numbers', said: '', next: UNTIL, button: 'Run hold-out · 1.3 coins' },
  { name: 'unpaid-before', path: SINGLE, state: 'holdout=unpaid;holdoutStep=ask', line: 'No hold-out numbers', said: '', next: UNTIL, button: 'Run hold-out · 1.3 coins' },
  { name: 'waiting', path: SINGLE, state: 'holdoutStep=queued', line: 'Waiting to start', said: 'Waiting to start. You are charged 1.3 coins only if it gives numbers.', next: null, button: null, cancel: true },
  { name: 'running', path: SINGLE, state: 'holdoutStep=running', line: 'Running', said: 'Running. You are charged 1.3 coins only if it gives numbers.', next: null, button: null, cancel: true },
  { name: 'running-other', path: `${THREE}?variant=v001`, state: 'holdoutStep=running', line: 'Running', said: 'The hold-out of v2 is running. You are charged 1.3 coins only if it gives numbers.', next: null, button: null, cancel: true },
  { name: 'cancelling', path: SINGLE, state: 'holdoutStep=cancelling', line: 'Running', said: 'Cancelling. You are not charged.', next: null, button: null },
  { name: 'failed', path: SINGLE, state: 'holdoutStep=failed', line: 'Kept apart · not opened', said: 'The hold-out gave no numbers. The time limit was reached before the work was done. You were not charged.', next: UNTIL, button: 'Run it again · 1.3 coins' },
  { name: 'failed-no-reason', path: SINGLE, state: 'holdoutStep=unrecorded', line: 'Kept apart · not opened', said: 'The hold-out gave no numbers. The reason was not recorded. You were not charged.', next: UNTIL, button: 'Run it again · 1.3 coins' },
  { name: 'cancelled', path: SINGLE, state: 'holdoutStep=cancelled', line: 'Kept apart · not opened', said: 'Cancelled. You were not charged and saw no numbers.', next: UNTIL, button: 'Run it again · 1.3 coins' },
  { name: 'opened', path: SINGLE, state: 'holdoutStep=opened;engines=differ', line: 'Opened', said: GAVE, next: null, button: null },
  { name: 'opened-other', path: `${THREE}?variant=v001`, state: 'holdoutStep=opened', line: 'Opened', said: 'The hold-out of v2 gave its numbers. These months now count as seen.', next: null, button: null },
  { name: 'looked', path: SINGLE, state: 'holdoutStep=looked', line: 'Kept apart · not opened', said: 'Kept apart.', next: /^These months were opened 2 times\. Each look makes a good number easier to get by luck\. It takes about 20 minutes\. You can ask until /, button: 'Run hold-out · 1.3 coins' },
  { name: 'sibling', path: `${THREE}?variant=v002`, state: 'holdoutStep=sibling', line: 'Opened', said: '', next: /^These months were opened 1 time\. Each look /, button: 'Run hold-out · 1.3 coins' },
]

for (const width of WIDTHS) {
  test(`each state says where the hold-out stands, what it costs and what comes next (${width} px)`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width, height: 900 })
    for (const s of STATES) {
      await test.step(s.name, async () => {
        await open(page, s.path, `${INTERNAL};${s.state}`)
        if (width === 320) await expect(page.getByRole('button', { name: `Hold-out . ${s.line}.` }), s.name).toBeVisible()
        if (s.said === '') await expect(said(page), s.name).toHaveCount(0)
        else await expect(said(page), s.name).toHaveText(s.said)
        if (s.next === null) await expect(next(page), s.name).toHaveCount(0)
        else await expect(next(page), s.name).toHaveText(s.next)
        const buttons = block(page).locator('[data-ask-holdout], [data-open-holdout]')
        if (s.button === null) await expect(buttons, s.name).toHaveCount(0)
        else await expect(buttons, s.name).toHaveText(s.button)
        await expect(cancelButton(page), s.name).toHaveCount(s.cancel ? 1 : 0)
        // "Still charged" belongs to the runs whose receipt has the line, and to no other.
        await expect(block(page).getByText(/still charged/), s.name).toHaveCount(s.name === 'paid-before' ? 1 : 0)
        if (s.line === 'Opened') await expect(block(page).locator('[data-holdout-status="opened"]'), s.name).toHaveText(s.name === 'sibling' ? / by you$/ : / by you · 1\.3 coins$/)
        await sound(page, s.name)
        await shot(page, s.name)
      })
    }
  })

  test(`asked for: the price is read first, it is followed, and its numbers show when it ends (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=ask;engines=differ`)
    const button = askButton(page)
    await button.click()
    const dialog = page.locator('[data-holdout-ask]')
    await expect(dialog).toContainText('Run the hold-out of this run')
    await expect(dialog).toContainText('It costs 1.3 coins and takes about 20 minutes.')
    await expect(dialog.locator('[data-holdout-ask-facts] li')).toHaveText([
      /^Months kept apart: [A-Z][a-z]{2} \d{1,2}(, \d{4})? – [A-Z][a-z]{2} \d{1,2}, \d{4}\.$/,
      'The numbers show when it ends, and these months then count as seen.',
      'It uses the newest version of the program, which may not be the one your test used.',
      'If it gives no numbers, you are not charged.',
      /^The data of this test is kept until [A-Z][a-z]{2} \d{1,2}, \d{4}, 09:00 UTC\. After that it can’t be asked for again\.$/,
    ])
    await expect(dialog).not.toContainText(/once/i)
    // Reading the price asks for nothing: "Not now" gives the page back, with the focus on the button.
    await expect(dialog.getByRole('button', { name: 'Not now' })).toBeFocused()
    await sound(page, 'dialog')
    await shot(page, 'dialog', '[data-holdout-ask]')
    await dialog.getByRole('button', { name: 'Not now' }).click()
    await expect(dialog).toBeHidden()
    await expect(button).toBeFocused()

    await button.click()
    const asked = page.waitForRequest((request) => request.url().endsWith('/holdout/open'))
    await dialog.locator('[data-holdout-ask-run]').click()
    expect((await asked).postDataJSON()).toEqual({ cost: 1.3 })
    await expect(said(page)).toHaveText(/^(Waiting to start|Running)\. You are charged 1\.3 coins only if it gives numbers\.$/)
    // The button is gone: the focus is on the sentence that says where the hold-out stands.
    await expect(dialog).toBeHidden()
    await expect(stands(page)).toBeFocused()
    await expect(askButton(page)).toHaveCount(0)
    await expect(said(page)).toHaveText('Running. You are charged 1.3 coins only if it gives numbers.', { timeout: 15_000 })
    // Followed: nobody reloads the page.
    await expect(block(page)).toHaveAttribute('data-holdout', 'opened', { timeout: 20_000 })
    await expect(said(page)).toHaveText(GAVE)
    await expect(cancelButton(page)).toHaveCount(0)
    await expect(block(page).locator('[data-holdout-status="opened"]')).toHaveText(/^Opened on [A-Z][a-z]{2} \d{1,2}, \d{4} by you · 1\.3 coins$/)
    const fold = block(page).locator('[data-fold="never"]')
    await expect(fold.locator('[data-fold-summary]')).toContainText('Numbers and claims · Openings')
    await fold.locator('[data-fold-summary]').click()
    await expect(block(page).locator('[data-holdout-engines-changed]')).toHaveText('The program changed after this test. The hold-out was measured with the newer version.')
    // Every figure of the worker, each with its unit and none twice.
    const figures = block(page).locator('[data-holdout-metric]')
    await expect(figures).toHaveCount(12)
    for (const text of await figures.allInnerTexts()) expect(text.replace(/\n/g, ' ')).toMatch(/^(Sharpe|Sortino) −?\d+\.\d{2}$|\d(%| pts)$/)
    await expect(block(page).locator('[data-holdout-sealed]')).not.toContainText('unit not known')
    await sound(page, 'opened')
    await shot(page, 'opened-numbers')
  })

  test(`another variant opened the months: the kept one is warned, opens its own, and both numbers stay (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const LOOKS = 'These months were opened 1 time. Each look makes a good number easier to get by luck.'
    const world = await open(page, `${THREE}?variant=v002`, `${INTERNAL};holdoutStep=sibling`)
    await expect(block(page).locator('[data-holdout-other-variant]')).toHaveText('Its numbers are of v1, not of this variant. Open v1')
    await askButton(page).click()
    const dialog = page.locator('[data-holdout-ask]')
    await expect(dialog.locator('[data-holdout-ask-facts] li').nth(1)).toHaveText(LOOKS)
    await sound(page, 'looks')
    await shot(page, 'dialog-looks', '[data-holdout-ask]')
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(said(page)).toHaveText(GAVE, { timeout: 20_000 })
    await expect(askButton(page)).toHaveCount(0)
    await expect(block(page).locator('[data-holdout-opening-mark]')).toHaveCount(2)
    const log = block(page).locator('[data-holdout-opening]')
    const unfoldLog = () => block(page).locator('[data-fold="never"] [data-fold-summary]').click()
    await unfoldLog()
    await expect(log).toHaveCount(2)
    await expect(log.nth(0)).toContainText('variant v001')
    await expect(log.nth(0).locator('[data-opening-figures]')).toHaveText(/^return after costs [+−]?\d+\.\d%, \d+\.\d points (ahead of|behind) the benchmark$/)
    await expect(log.nth(1).locator('[data-opening-figures]')).toHaveCount(0)
    await sound(page, 'both')
    await shot(page, 'opened-both')
    // The page of the first has its own numbers, though the kept one stands first.
    await open(page, `${THREE}?variant=v001`, `${INTERNAL};holdoutStep=sibling`, world)
    await expect(said(page)).toHaveText(/return after costs/)
    await expect(block(page).locator('[data-holdout-other-variant]')).toHaveCount(0)
    await unfoldLog()
    await expect(block(page).locator('[data-holdout-sealed]')).toBeVisible()
    await sound(page, 'first')
  })

  test(`stored numbers of months opened before: the dialog says how often (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const world = await open(page, SINGLE, `${INTERNAL};holdoutStep=looked`)
    await open(page, SINGLE, `${INTERNAL};holdoutStep=stored`, world)
    await block(page).locator('[data-open-holdout]').click()
    await expect(page.locator('[data-holdout-confirm] [data-holdout-looks]')).toHaveText('These months were opened 2 times. Each look makes a good number easier to get by luck.')
    await sound(page, 'stored looks')
    await shot(page, 'open-looks', 'dialog[open] [data-prompt-panel]')
  })

  test(`a price that changed is said before it is paid, and the new one is sent (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=price`)
    await askButton(page).click()
    const dialog = page.locator('[data-holdout-ask]')
    const run = dialog.locator('[data-holdout-ask-run]')
    await expect(run).toHaveText('Run hold-out · 1.3 coins')
    // The page is read again late: until then its own button has the old price, and the dialog must not.
    let readAgain = () => {}
    const late = new Promise<void>((resolve) => { readAgain = resolve })
    await page.route(/[?&]_rsc=/, async (route) => { await late; await route.continue() })
    await run.click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('The price is now 1.4 coins. You were not charged.')
    await expect(dialog).toContainText('It costs 1.4 coins')
    await expect(run).toHaveText('Run hold-out · 1.4 coins')
    await expect(askButton(page)).toHaveText('Run hold-out · 1.3 coins')
    await sound(page, 'price')
    await shot(page, 'dialog-price', '[data-holdout-ask]')
    const asked = page.waitForRequest((request) => request.url().endsWith('/holdout/open'))
    await run.click()
    expect((await asked).postDataJSON()).toEqual({ cost: 1.4 })
    readAgain()
    await expect(said(page)).toHaveText(/You are charged 1\.4 coins only if it gives numbers\.$/)
  })

  test(`what stops the ask stays in the dialog until it is closed (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};credits=none;holdoutStep=ask`)
    await askButton(page).click()
    const dialog = page.locator('[data-holdout-ask]')
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('Not enough allowance left. You were not charged.')
    // The same press would only be refused again.
    await expect(dialog.locator('[data-holdout-ask-run]')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
    await sound(page, 'refused')
    await shot(page, 'dialog-refused', '[data-holdout-ask]')

    // Another variant is kept since the page was drawn: read again, the page has no button for this dialog.
    const world = await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    const reads: string[] = []
    // The page itself, read again: a link in view is fetched ahead too, for another address.
    page.on('request', (request) => { if (request.url().includes(`${SINGLE}?tab=checks&_rsc=`)) reads.push(request.url()) })
    await askButton(page).click()
    await cookie(page, `${INTERNAL};holdout=other;holdoutStep=ask;world=${world}`)
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('Only the kept variant can open it. You were not charged.')
    await page.waitForTimeout(1500)
    await expect(dialog).toBeVisible()
    expect(reads).toEqual([])
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(stands(page)).toBeFocused()
    await expect(next(page)).toHaveText('Keep this variant to run its hold-out.')
    expect(reads).toHaveLength(1)
    await expect(askButton(page)).toHaveCount(0)
    await sound(page, 'refused, closed')

    // The data of the test went while the dialog was open: the page read again has no hold-out, and the focus is on the state in its place.
    const gone = await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    await askButton(page).click()
    await cookie(page, `${INTERNAL};holdoutStep=gone;world=${gone}`)
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('The data of this test no longer exists. Run the test again. You were not charged.')
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('#results-removed')).toBeFocused()
    await expect(page.locator('#results-removed')).toContainText('These results were removed')
    await sound(page, 'refused, the data gone')
  })

  test(`an answer that is lost after it started is found by reading again (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    // The request goes through and only its answer is lost: the hold-out has started.
    let sent = 0
    await page.route('**/holdout/open', async (route) => { sent += 1; await route.fetch(); await route.abort() })
    // The page's own reads wait, so that what the dialog says first can be read.
    let readNow = () => {}
    const held = new Promise<void>((resolve) => { readNow = resolve })
    await page.route(/\/tests\/[^/]+\/holdout$/, async (route) => { await held; await route.continue() })
    await askButton(page).click()
    const dialog = page.locator('[data-holdout-ask]')
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('No answer came back, so it may have started. This page is reading it again. Asking again never charges twice.')
    await expect(dialog.locator('[data-holdout-ask-run]')).toHaveText('Run hold-out · 1.3 coins')
    await sound(page, 'lost')
    await shot(page, 'dialog-lost', '[data-holdout-ask]')
    readNow()
    // Nobody pressed again, and nobody reloaded: the dialog gives way to the page, which has the hold-out and its cancel.
    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(said(page)).toHaveText(/^(Waiting to start|Running)\. You are charged 1\.3 coins only if it gives numbers\.$/)
    await expect(stands(page)).toBeFocused()
    await expect(cancelButton(page)).toBeVisible()
    await expect(block(page).locator('[data-holdout-ask-lost]')).toHaveText('')
    expect(sent).toBe(1)
    await sound(page, 'found')
  })

  test(`an ask that never arrived is said as such, also after the dialog is closed (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    await page.route('**/holdout/open', (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
    let readNow = () => {}
    const held = new Promise<void>((resolve) => { readNow = resolve })
    await page.route(/\/tests\/[^/]+\/holdout$/, async (route) => { await held; await route.continue() })
    await askButton(page).click()
    const dialog = page.locator('[data-holdout-ask]')
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText('The service is not available now, so it may or may not have started. This page is reading it again. Asking again never charges twice.')
    readNow()
    const nothing = 'This page read it again, and nothing has started so far. Asking again never charges twice.'
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText(nothing, { timeout: 15_000 })
    // Closed without an answer: the page keeps saying it, beside the button.
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(askButton(page)).toBeFocused()
    await expect(block(page).locator('[data-holdout-ask-lost]')).toHaveText(nothing)
    await sound(page, 'lost, closed')
    await shot(page, 'ask-lost')
    // Asked again, it goes through.
    await page.unroute('**/holdout/open')
    await askButton(page).click()
    await expect(dialog.locator('[data-holdout-ask-said]')).toHaveText(nothing)
    await dialog.locator('[data-holdout-ask-run]').click()
    await expect(cancelButton(page)).toBeVisible()
    await expect(block(page).locator('[data-holdout-ask-lost]')).toHaveText('')
  })

  test(`a session that ended says so, and offers the way to sign in and back (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=running`)
    await page.route(/\/tests\/[^/]+\/holdout$/, (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }))
    await page.route('**/holdouts/*/cancel', (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }))
    const line = block(page).locator('[data-holdout-stalled]')
    await expect(line).toHaveText('Your session ended. Sign in again to follow or cancel it. Sign in', { timeout: 20_000 })
    await expect(line.locator('[data-sign-in-again]')).toHaveAttribute('href', `/sign-in?redirect_url=${encodeURIComponent(`${SINGLE}?tab=checks`)}`)
    await sound(page, 'signed out')
    await shot(page, 'signed-out')
    // It reads no more (`tests/model-lab-run-poll.test.ts`), and a cancel does not offer to try again.
    await cancelButton(page).click()
    const dialog = page.getByRole('dialog', { name: 'Sign in again to cancel' })
    await expect(dialog).toContainText('Nothing was cancelled.')
    await expect(dialog.locator('[data-sign-in-again]')).toBeFocused()
    await shot(page, 'cancel-signed-out', 'dialog[open] [data-prompt-panel]')
    await page.keyboard.press('Escape')
    await expect(cancelButton(page)).toBeFocused()
  })

  test(`asked for after the session ended, the dialog says so and offers the way to sign in (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route(/\/tests\/[^/]+\/holdout$/, (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }))
    await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    await page.route('**/holdout/open', (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }))
    await askButton(page).click()
    const ask = page.locator('[data-holdout-ask]')
    await ask.locator('[data-holdout-ask-run]').click()
    await expect(ask.locator('[data-holdout-ask-said]')).toHaveText('Your session ended. Sign in again, then ask. Sign in')
    await expect(ask.locator('[data-holdout-ask-run]')).toHaveCount(0)
    // An answer that is lost, and then the session: whether it started can be read only after signing in.
    await page.unroute('**/holdout/open')
    await open(page, SINGLE, `${INTERNAL};holdoutStep=ask`)
    await page.route('**/holdout/open', (route) => route.abort())
    await askButton(page).click()
    await ask.locator('[data-holdout-ask-run]').click()
    await expect(ask.locator('[data-holdout-ask-said]')).toHaveText('No answer came back, and your session ended. Sign in again to see whether it started. Sign in', { timeout: 20_000 })
    await expect(ask.locator('[data-holdout-ask-run]')).toHaveCount(0)
  })

  // Stored numbers open with the backend of today and with the step: the same button, the same two dialogs.
  for (const [backend, state] of [['the step', ';holdoutStep=stored'], ['a backend of today', '']] as const) {
    test(`stored numbers, ${backend}: asked first, and a session that ended is said as such (${width} px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const button = block(page).locator('[data-open-holdout]')
      const confirm = page.locator('[data-holdout-confirm]')
      await open(page, `${THREE}?variant=v002`, `${INTERNAL}${state}`)
      await button.click()
      await expect(confirm).toContainText('once shown, these months count as seen')
      await expect(confirm.locator('[data-holdout-looks]')).toHaveCount(0)
      await sound(page, 'open')
      await shot(page, `open-${state ? 'step' : 'today'}`, 'dialog[open] [data-prompt-panel]')
      await page.route('**/holdout/open', (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }))
      await confirm.locator('[data-holdout-confirm-open]').click()
      const ended = page.getByRole('dialog', { name: 'Sign in again to open it' })
      await expect(ended).toContainText('Nothing was opened this time.')
      await expect(ended.getByRole('button', { name: 'Try again' })).toHaveCount(0)
      await expect(ended.locator('[data-sign-in-again]')).toBeFocused()
      expect(await backTo(ended.locator('[data-sign-in-again]'))).toEqual([THREE, ['tab', 'checks'], ['variant', 'v002']])
      await sound(page, 'open, signed out')
      await shot(page, `open-signed-out-${state ? 'step' : 'today'}`, 'dialog[open] [data-prompt-panel]')
      await page.keyboard.press('Escape')
      await expect(button).toBeFocused()
      await expect(block(page)).toHaveAttribute('data-holdout', 'sealed')
      // An answer that is lost is another matter: it may have opened, and trying again is free.
      await page.unroute('**/holdout/open')
      await page.route('**/holdout/open', (route) => route.abort())
      await button.click()
      await confirm.locator('[data-holdout-confirm-open]').click()
      const lost = page.getByRole('dialog', { name: 'The hold-out may not have opened' })
      await expect(lost).toContainText('Trying again costs nothing.')
      await page.unroute('**/holdout/open')
      await lost.getByRole('button', { name: 'Try again' }).click()
      await expect(block(page)).toHaveAttribute('data-holdout', 'opened')
    })
  }

  test(`cancelled: nothing is charged, the page says so and it can be asked again (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, SINGLE, `${INTERNAL};holdoutStep=running`)
    // The cancel does not arrive: it may still run, and one press tries again.
    await page.route('**/holdouts/*/cancel', (route) => route.abort())
    await cancelButton(page).click()
    const failed = page.getByRole('dialog', { name: 'The hold-out wasn’t cancelled' })
    await expect(failed).toBeVisible()
    await shot(page, 'cancel-failed', 'dialog[open] [data-prompt-panel]')
    await page.unroute('**/holdouts/*/cancel')
    await failed.getByRole('button', { name: 'Try again' }).click()
    await expect(said(page)).toHaveText('Cancelling. You are not charged.')
    await expect(cancelButton(page)).toHaveCount(0)
    await expect(stands(page)).toBeFocused()
    await expect(said(page)).toHaveText('Cancelled. You were not charged and saw no numbers.', { timeout: 15_000 })
    await expect(askButton(page)).toHaveText('Run it again · 1.3 coins')
    await sound(page, 'cancelled')
  })

  test(`a hold-out that stays with its variant while another is kept (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const world = await open(page, `${THREE}?variant=v001`, `${INTERNAL};holdoutStep=running`)
    const line = page.locator('[data-keep-meanwhile]')
    await expect(line).toHaveText('The hold-out of v2 is running and stays with v2.')
    await expect(page.locator('[data-keep-variant]')).toHaveAttribute('aria-describedby', /meanwhile/)
    await sound(page, 'keep')
    // On a phone the run's own actions are under one line.
    const keep = page.locator('[data-keep-variant]')
    if (!(await keep.isVisible())) await page.getByRole('button', { name: /This run$/ }).click()
    await expect(keep).toBeVisible()
    await shot(page, 'keep-meanwhile', 'div:has(> span > [data-keep-variant])')
    await keep.click()
    await expect(page.locator('[data-kept-mark]')).toBeVisible()
    await expect(said(page)).toHaveText('The hold-out of v2 is running. You are charged 1.3 coins only if it gives numbers.')
    await expect(line).toHaveCount(0)
    // The variant it is of is not told about itself.
    await open(page, `${THREE}?variant=v002`, `${INTERNAL};holdoutStep=running`, world)
    await expect(page.locator('[data-keep-variant]')).toHaveCount(1)
    await expect(line).toHaveCount(0)
  })

  test(`a run whose results expired keeps the hold-out that runs, and the one that was opened (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, EXPIRED, `${INTERNAL};holdoutStep=running`)
    await expect(said(page)).toHaveText('The hold-out of v2 is running. You are charged 1.3 coins only if it gives numbers.')
    await expect(cancelButton(page)).toBeVisible()
    await sound(page, 'expired running')
    await shot(page, 'expired-running', '[data-expired-holdout]')
    await cancelButton(page).click()
    await expect(said(page)).toHaveText('The hold-out of v2 was cancelled. You were not charged and saw no numbers.', { timeout: 15_000 })
    await expect(next(page)).toHaveText('The data of this test no longer exists. Run the test again.')
    await expect(askButton(page)).toHaveCount(0)
    await open(page, EXPIRED, `${INTERNAL};holdoutStep=opened`)
    await expect(block(page).locator('[data-holdout-sealed]')).toContainText('Sharpe')
    await expect(block(page).locator('[data-holdout-days]')).toHaveText('251')
    await expect(next(page)).toHaveCount(0)
    await sound(page, 'expired opened')
    await shot(page, 'expired-opened', '[data-expired-holdout]')
    // Nothing asked, or a backend of today: the page is as it was.
    for (const step of ['ask', 'absent']) {
      await cookie(page, `${INTERNAL};holdoutStep=${step}`)
      await page.goto(EXPIRED)
      await streamed(page)
      await expect(page.getByRole('heading', { name: 'Settings tested' })).toBeVisible()
      await expect(page.locator('[data-expired-holdout]')).toHaveCount(0)
    }
  })

  test(`a new test leaves the hold-out out of its price, and says what it would cost later (${width} px)`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height: 900 })
    const lines = page.locator('[data-review-quote] [data-composer-holdout]')
    const review = async (state: string, later: boolean) => {
      await cookie(page, state)
      await page.goto('/lab/new/money?step=stocks')
      await streamed(page)
      for (const symbol of ['QAS', 'QAM', 'QAL', 'QAK', 'QANEW']) {
        await page.getByLabel('Add a stock').fill(symbol)
        await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
      }
      const years = page.locator('[data-setting-row="history"]')
      const fold = page.locator('[data-composer-step="stocks"]').getByRole('button', { name: /^Show \d+ more$/ })
      if (!(await years.isVisible())) await fold.last().click()
      await years.getByRole('button', { name: '5 years' }).click()
      const steps = page.getByRole('navigation', { name: 'New thesis steps' })
      await steps.getByRole('button', { name: /Model/ }).click()
      const row = page.locator('[data-setting-row="holdout"]')
      const year = row.getByRole('radio', { name: '12 mo' })
      const folds = page.locator('[data-composer-step="model"]').getByRole('button', { name: /^Show \d+ more$/ })
      await expect(row).toBeAttached()
      for (let i = await folds.count(); i > 0 && !(await year.isVisible()); i -= 1) await folds.nth(i - 1).click()
      await expect(row).toContainText('Months kept apart')
      await year.click()
      await expect(page.locator('[data-board-element="composer-model.how-tested"]')).toContainText('Last 12 months, kept apart')
      await sound(page, 'composer model')
      if (state.includes('holdoutStep=ask')) await shot(page, 'composer-model', '[data-setting-row="holdout"]')
      await steps.getByRole('button', { name: /Review/ }).click()
      const price = page.locator('[data-review-quote-toggle]')
      await expect(page.locator('[data-review-quote] [data-composer-price]')).toBeAttached({ timeout: 30_000 })
      if (await price.isVisible()) {
        // On a phone the price is closed, and what the hold-out costs later reads without opening it.
        await expect(price).toHaveAttribute('aria-expanded', 'false')
        await expect(page.locator('[data-review-quote] [data-composer-price]')).toBeHidden()
        if (later) await expect(lines).toBeVisible()
        else await expect(page.locator('[data-review-quote]')).toBeHidden()
        await shot(page, `composer-closed-${later ? 'later' : 'today'}`, 'div:has(> [data-review-quote-toggle])')
        await price.click()
      }
      await expect(page.locator('[data-review-quote] [data-composer-price]')).toBeVisible({ timeout: 30_000 })
    }
    await review('role=investor;plan=internal;holdoutStep=ask', true)
    await expect(lines).toContainText(/Months kept apart: [A-Z][a-z]{2} \d{1,2}, \d{4} – [A-Z][a-z]{2} \d{1,2}, \d{4}\. They are left out of this test’s results\./)
    await expect(lines).toContainText(/Hold-out, later and only if you ask: \d+(\.\d+)? (to \d+(\.\d+)? )?coins for the variant you keep, about 20 minutes\./)
    await expect(page.locator('[data-review-quote] [data-quote-line="holdout"]')).toHaveCount(0)
    await sound(page, 'composer')
    await shot(page, 'composer-price', '[data-review-quote]')
    // Pro can keep the months, and hears that their hold-out is not on the plan.
    await review('role=investor;plan=pro;holdoutStep=ask', true)
    await expect(lines).toContainText('Their hold-out is a later step. It needs the internal plan.')
    await shot(page, 'composer-price-pro', '[data-review-quote]')
    // Today's backend prices it inside the run, on its own line, and the page says nothing more.
    await review('role=investor;plan=internal', false)
    await expect(page.locator('[data-review-quote] [data-quote-line="holdout"]')).toHaveCount(1)
    await expect(lines).toHaveCount(0)
  })
}

// FV-35: the budgets of the run report's pages (`model-lab-run-report.spec.ts`), in the states that say the most.
for (const [width, max] of [[1440, 1800], [390, 1700]] as const) {
  test(`Checks stays within ${max} px while the hold-out says the most (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const state of ['set=kept;holdout=seen;holdoutStep=ask', 'set=kept;holdout=missing;holdoutStep=ask', 'set=kept;holdoutStep=failed', 'set=kept;holdout=seen;holdoutStep=opened;engines=differ', 'set=honest;holdoutStep=running']) {
      // A world of its own for each: one that opened would stay opened for every test after it.
      await cookie(page, `${INTERNAL};${state};world=${ownWorld()}`)
      await page.goto(`/lab/runs/${fixtureId('results:set-1')}?tab=checks`)
      await streamed(page)
      await expect(block(page)).toBeAttached()
      expect(await pageLength(page, width), state).toBeLessThanOrEqual(max)
    }
  })
}

test('a hold-out that cannot be read says so and keeps trying', async ({ page }) => {
  await open(page, SINGLE, `${INTERNAL};run=stalls;holdoutStep=running`)
  await expect(block(page).locator('[data-holdout-stalled]')).toHaveText('Not read again yet. This page keeps trying; the hold-out goes on without it.', { timeout: 15_000 })
  await expect(cancelButton(page)).toBeVisible()
})

test('a hold-out this account can no longer read says so, and is not read again', async ({ page }) => {
  await open(page, SINGLE, `${INTERNAL};holdoutStep=running`)
  let reads = 0
  await page.route(/\/tests\/[^/]+\/holdout$/, (route) => { reads += 1; return route.fulfill({ status: 404, json: { error: 'not-found' } }) })
  await expect(block(page).locator('[data-holdout-stalled]')).toHaveText('This page can no longer read it. Reload to see where it stands.', { timeout: 15_000 })
  await page.waitForTimeout(7000)
  expect(reads).toBe(1)
})

test('with a backend of today nothing of the step is asked for, and the body of the opening is as it was', async ({ page }) => {
  const reads: string[] = []
  page.on('request', (request) => { if (/\/api\/model-lab\/(tests\/[^/]+\/holdout$|holdouts\/)/.test(request.url())) reads.push(request.url()) })
  await open(page, SINGLE, INTERNAL)
  await expect(said(page)).toHaveCount(0)
  await block(page).locator('[data-open-holdout]').click()
  const asked = page.waitForRequest((request) => request.url().endsWith('/holdout/open'))
  await page.locator('[data-holdout-confirm-open]').click()
  expect((await asked).postData()).toBe('{}')
  await expect(block(page)).toHaveAttribute('data-holdout', 'opened')
  await expect(block(page).locator('[data-holdout-status="opened"]')).toHaveText(/ by you$/)
  expect(reads).toEqual([])
})
