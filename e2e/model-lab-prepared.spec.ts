import { expect, test, type Page, type Request, type Route } from '@playwright/test'
import { PREPARED_LINK } from '../lib/model-lab/fixtures/prepared'

/*
 * A test prepared outside the page, in the composer (docs/features/model-lab-composer.md). While
 * prepared tests are closed to the reader its address opens the composer of every day; the preview
 * cookie opens them. Synthetic fixtures only (lib/model-lab/fixtures/prepared.ts);
 * the link itself is e2e/model-lab-link.spec.ts.
 */
const LINK = `/lab/new#${PREPARED_LINK}`
const PREPARED = '/lab/new?from=link'
const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

async function preview(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE }])
}

/** Every run the page asks for, with its draft. */
function runsSent(page: Page): Request[] {
  const sent: Request[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/model-lab/runs') sent.push(request)
  })
  return sent
}

const review = (page: Page) => page.locator('[data-composer-step="review"]')
const run = (page: Page) => page.locator('[data-composer-run]')
const summary = (page: Page) => page.locator('[data-review-summary]')
const thesis = (page: Page, name: 'New thesis' | 'Add to') => page.locator('[data-thesis-choice] label').filter({ hasText: name })
const confirm = (page: Page) => page.getByRole('dialog', { name: 'Start this run' })

async function open(page: Page) {
  await page.goto(LINK)
  await expect(page.getByRole('heading', { name: 'Prepared test', level: 1 })).toBeVisible()
  await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
}

/** Run, and the answer to its question. */
async function startRun(page: Page) {
  await expect(run(page)).toBeEnabled({ timeout: 30_000 })
  await run(page).click()
  await page.waitForTimeout(700)
  await confirm(page).getByRole('button', { name: 'Run test' }).click()
}

/** A run that is refused once let go, and a list of theses that by then has lost some of them. */
async function refusedRun(page: Page, keep = Infinity) {
  let letGo = () => {}
  const held = new Promise<void>((resolve) => { letGo = resolve })
  let gone: readonly string[] = []
  await page.route('**/api/model-lab/runs', async (route) => { await held; await route.fulfill({ status: 404, json: { error: 'not-found' } }) })
  await page.route('**/api/model-lab/theses', async (route) => {
    const response = await route.fetch()
    const { theses } = (await response.json()) as { theses: { id: string }[] }
    await route.fulfill({ response, json: { theses: theses.slice(0, keep).filter(({ id }) => !gone.includes(id)) } })
  })
  await open(page)
  await thesis(page, 'Add to').click()
  const box = page.getByRole('combobox', { name: 'Add to' })
  const ids = (await box.locator('option').evaluateAll((all) => all.map((option) => (option as HTMLOptionElement).value))).slice(1)
  await box.selectOption(ids[0])
  await startRun(page)
  await expect(confirm(page)).toBeHidden()
  return { box, ids, refuse: (without: readonly string[]) => { gone = without; letGo() } }
}

/** The platform's answer to the link, with a few of its choices changed. */
async function answering(page: Page, change: { sentence?: Record<string, unknown>; values?: Record<string, unknown> } & Record<string, unknown>) {
  await page.route('**/api/model-lab/drafts/open', async (route) => {
    const response = await route.fetch()
    const body = (await response.json()) as { draft: { sentence: object; values: object } }
    const { sentence, values, ...rest } = change
    await route.fulfill({ response, json: { ...body, draft: { ...body.draft, ...rest, sentence: { ...body.draft.sentence, ...sentence }, values: { ...body.draft.values, ...values } } } })
  })
}

test.describe('closed to the reader', () => {
  test('the address of a prepared test opens the composer of every day', async ({ page }) => {
    await page.goto(PREPARED)
    await expect(page.getByRole('heading', { name: 'New thesis', level: 1 })).toBeVisible()
    await expect(page).toHaveTitle(/^New thesis/)
    await expect(page.locator('[data-composer-step]')).toHaveAttribute('data-composer-step', 'job')
    await expect(run(page)).toBeVisible()
    await page.goto(`${PREPARED}&step=review`)
    await expect(page.getByRole('list', { name: 'Your choices' })).toBeVisible()
    for (const part of ['[data-review-summary]', '[data-thesis-choice]', '[data-composer-prepared]', '[data-run-confirm]']) await expect(page.locator(part)).toHaveCount(0)
  })
})

test.describe('open to the reader', () => {
  test.beforeEach(({ page }) => preview(page, 'qa=open'))

  test('a prepared test opens on Review with everything it uses, and an older address keeps its own page', async ({ page }) => {
    await open(page)
    await expect(review(page)).toBeVisible()
    // Its title is read first.
    await expect(page.getByRole('heading', { name: 'Prepared test', level: 1 })).toBeFocused()
    await expect(page.locator('[data-composer-prepared]')).toHaveText('Prepared outside this page. Check it before you run it.')
    await expect(page.locator('[data-analytics-ignore] [data-composer-prepared]')).toHaveCount(1)
    // What makes past results look better reads first, then every stock.
    const rows = await summary(page).locator('[data-review-row]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-review-row')))
    expect(rows.slice(0, 3)).toEqual(['cost', 'exec', 'stocks'])
    expect(rows).toEqual(expect.arrayContaining(['history', 'minhold']))
    await expect(summary(page).locator('[data-review-row="held"]')).toHaveText('Sells after 20 daysNo')
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(12)
    // No words of an earlier run on any step.
    await page.goto(`${PREPARED}&step=model`)
    await expect(page.locator('[data-composer-step="model"]')).toBeVisible()
    await expect(page.locator('[data-model-as-run]')).toHaveCount(0)
    // Away from Review there is no Run.
    await expect(run(page)).toHaveCount(0)
    await page.goto(`${PREPARED}&job=rise`)
    await expect(page.getByRole('heading', { name: 'New thesis', level: 1 })).toBeVisible()
  })

  test('Edit leads to the setting, and the list follows the draft', async ({ page }) => {
    await open(page)
    await summary(page).getByRole('button', { name: 'Edit Trading cost' }).click()
    const cost = review(page).locator('[data-param="cost"] input').first()
    await expect(cost).toBeFocused()
    await cost.fill('5')
    await cost.press('Enter')
    await expect(summary(page).locator('[data-review-row="cost"]')).toHaveCount(0)
    await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
    await expect(page.locator('[data-composer-step="stocks"]')).toBeVisible()
    await page.getByRole('button', { name: 'Remove FXA1' }).click()
    await page.goBack()
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(11)
  })

  test('a list by name keeps its name in the sentence after a reload, until its stocks change', async ({ page }) => {
    await open(page)
    await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
    await page.locator('[data-universe="watchlist"]').click()
    const sentence = page.getByLabel('Your thesis')
    await expect(sentence).toContainText(/my watchlist · \d+ stocks/)
    const named = (await sentence.innerText()).replace(/\s+/g, ' ')
    await page.reload()
    await expect(page.getByText('Your changes were kept.')).toBeVisible()
    await expect.poll(async () => (await sentence.innerText()).replace(/\s+/g, ' ')).toBe(named)
    await page.getByRole('button', { name: /^Remove / }).first().click()
    await expect(sentence).not.toContainText('my watchlist')
  })

  test('the list says when a test acts only in some markets, and how many stocks it holds', async ({ page }) => {
    const sent = runsSent(page)
    await answering(page, { sentence: { condition: 'volatile' }, values: { regime: ['volatile'], portfolio: ['top_n'], topn: [5] } })
    await open(page)
    await expect(summary(page).locator('[data-review-row="regime"]')).toContainText('Volatile')
    await expect(summary(page).locator('[data-review-row="topn"]')).toContainText('5')
    // Changed on its step, the list follows.
    await summary(page).getByRole('button', { name: 'Edit Market condition' }).click()
    await page.locator('[data-composer-step="rules"]').getByRole('radio', { name: 'Calm' }).click()
    await page.goBack()
    await expect(summary(page).locator('[data-review-row="regime"]')).toContainText('Calm')
    await thesis(page, 'New thesis').click()
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await run(page).click()
    await page.waitForTimeout(700)
    await confirm(page).getByRole('button', { name: 'Run test' }).click()
    await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
    expect(sent[0].postDataJSON()).toMatchObject({ sentence: { condition: 'calm' }, values: { regime: ['calm'], topn: [5] } })
  })

  for (const { does, benchmark, shown } of [
    { does: 'outperform', benchmark: 'market', shown: null },
    { does: 'outperform', benchmark: 'ticker', shown: 'FXSPY' },
    { does: 'rise', benchmark: 'ticker', shown: 'FXSPY' },
    { does: 'barrier', benchmark: 'market', shown: 'SPY' },
  ]) {
    test(`on a phone what "${does}" is compared with is in view: ${benchmark}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await answering(page, { sentence: { does, benchmark }, values: { label: [does], bench: [benchmark] }, ...(benchmark === 'ticker' ? { benchmarkSymbol: 'FXSPY' } : {}) })
      await open(page)
      const bench = summary(page).locator('[data-review-row="bench"]')
      if (shown) {
        await expect(bench).toBeVisible()
        await expect(bench).toContainText(shown)
      } else {
        await expect(bench).toBeHidden()
        await expect(page.locator('[data-sentence-slot="benchmark"]')).toHaveText('SPY')
      }
    })
  }

  for (const width of [390, 1440]) {
    test(`what is worth a look is named above Run, before and after the thesis, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await preview(page, 'qa=open;data=stale')
      await answering(page, { assets: ['FXA1', 'FXA2', 'FXA3'] })
      await open(page)
      const worth = review(page).locator('[data-review-warnings]')
      const titles = ['Prices are 2 days old', 'Only 3 stocks']
      for (const chosen of [false, true]) {
        if (chosen) await thesis(page, 'New thesis').click()
        for (const title of titles) {
          await expect(worth.getByText(title)).toBeVisible()
          // Said once.
          await expect(page.getByText(title)).toHaveCount(1)
        }
      }
      expect((await worth.boundingBox())!.y).toBeLessThan((await run(page).boundingBox())!.y)
      const detail = worth.getByText('With so few stocks')
      if (width === 390) {
        await expect(detail).toBeHidden()
        await worth.getByRole('button', { name: 'Details' }).click()
      }
      await expect(detail).toBeVisible()
    })
  }

  test('Back closes the question with its step, and coming forward does not ask again', async ({ page }) => {
    const sent = runsSent(page)
    await open(page)
    await thesis(page, 'New thesis').click()
    await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
    await expect(page.locator('[data-composer-step="stocks"]')).toBeVisible()
    await page.locator('nav[aria-label="New thesis steps"]').getByRole('button', { name: /Review/ }).click()
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await run(page).click()
    await expect(confirm(page)).toBeVisible()
    await page.goBack()
    await expect(page.locator('[data-composer-step="stocks"]')).toBeVisible()
    await expect(confirm(page)).toBeHidden()
    await expect(page.locator('[data-composer-step="stocks"] h2').first()).toBeFocused()
    await page.goForward()
    await expect(review(page)).toBeVisible()
    await page.waitForTimeout(700)
    await expect(confirm(page)).toBeHidden()
    expect(sent).toHaveLength(0)
  })

  test('the lines of Review read as one set, each thing named once', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    await thesis(page, 'New thesis').click()
    await expect(page.locator('[data-run-context]')).toContainText('This thesis is new; this run makes 2 variants.')
    await expect(review(page).locator('[data-review-checks-toggle]')).toHaveText('ChecksStandard')
    const lines = await review(page).locator('[data-review-checks-toggle], [data-review-fold]').evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect()).map((r) => [r.top, r.bottom]))
    expect(lines).toHaveLength(3)
    expect(Math.round(lines[1][0] - lines[0][1])).toBe(Math.round(lines[2][0] - lines[1][1]))
    await review(page).getByRole('button', { name: /^Costs/ }).click()
    await expect(review(page).getByText('Costs', { exact: true })).toHaveCount(1)
  })

  test('nothing runs until it is confirmed, and one confirmation is one run', async ({ page }) => {
    const sent = runsSent(page)
    await open(page)
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
    await page.reload()
    await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
    // A thesis is asked for, with none chosen.
    await expect(run(page)).toBeDisabled()
    await expect(page.locator('[data-thesis-choice] input:checked')).toHaveCount(0)
    await page.getByRole('button', { name: 'Choose', exact: true }).click()
    await expect(page.getByRole('radio', { name: 'New thesis' })).toBeFocused()
    await thesis(page, 'New thesis').click()
    await expect(run(page)).toBeEnabled()

    await run(page).dblclick()
    // The second press may close the question; it never answers it.
    await page.waitForTimeout(700)
    if (!(await confirm(page).isVisible())) await run(page).click()
    await expect(confirm(page)).toBeVisible()
    await expect(confirm(page)).toContainText(/2 variants for \d+(\.\d+)? coins, \d+% of your balance\./)
    await expect(confirm(page).getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(confirm(page)).toBeHidden()
    await expect(run(page)).toBeFocused()
    // The keyboard: Enter asks, and Enter again cancels.
    await page.keyboard.press('Enter')
    await expect(confirm(page)).toBeVisible()
    // Pressed with the question, not after it was read.
    await page.keyboard.press('Escape')
    await run(page).click()
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-run-confirm-go]')!.click())
    expect(sent).toHaveLength(0)

    await page.waitForTimeout(700)
    await confirm(page).getByRole('button', { name: 'Run test' }).dblclick()
    await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
    expect(sent).toHaveLength(1)
    expect(sent[0].postDataJSON()).toMatchObject({ thesisId: null, reuseTestId: null, registerCandidate: false })
  })

  test('the second round joins the first one\'s thesis as run 2', async ({ page }) => {
    test.setTimeout(180_000)
    const sent = runsSent(page)
    await open(page)
    await thesis(page, 'New thesis').click()
    await expect(page.getByText('Lands in a new thesis as run 1.')).toBeVisible()
    const start = async () => {
      await expect(run(page)).toBeEnabled({ timeout: 30_000 })
      await run(page).click()
      await page.waitForTimeout(700)
      await confirm(page).getByRole('button', { name: 'Run test' }).click()
      await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
      const id = new URL(page.url()).pathname.split('/').pop()
      let thesisId: string | null = null
      // A new thesis is known once its run is settled.
      await expect.poll(async () => {
        const read = (await (await page.request.get(`/api/model-lab/runs/${id}`)).json()) as { thesisId: string | null; state: string }
        thesisId = read.thesisId
        return read.state === 'completed' && thesisId !== null
      }, { timeout: 90_000 }).toBe(true)
      return thesisId!
    }
    const first = await start()

    // The test was run, so this tab no longer holds it: the next one comes by its own link.
    await page.goto(LINK)
    await thesis(page, 'Add to').click()
    await expect(run(page)).toBeDisabled()
    await page.getByRole('combobox', { name: 'Add to' }).selectOption(first)
    await expect(page.locator('[data-run-context] [data-context-value="Next run number"]')).toHaveText('2')
    expect(await start()).toBe(first)
    expect(sent).toHaveLength(2)
    expect(sent[1].postDataJSON()).toMatchObject({ thesisId: first })
    await expect.poll(async () => {
      const detail = (await (await page.request.get(`/api/model-lab/theses/${first}`)).json()) as { tests: unknown[] }
      return detail.tests.length
    }, { timeout: 90_000 }).toBe(2)
  })

  test('an account with no thesis has nothing to choose, and theses that fail to load leave a new one', async ({ page }) => {
    await preview(page, 'qa=open;account=empty')
    await page.goto(LINK)
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await expect(page.locator('[data-thesis-choice]')).toHaveCount(0)
    await expect(page.getByText('Lands in a new thesis as run 1.')).toBeVisible()

    await preview(page, 'qa=open;account=full')
    await page.route('**/api/model-lab/theses', (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
    await open(page)
    await expect(page.getByRole('heading', { name: 'Your theses didn’t load' })).toBeVisible()
    await thesis(page, 'New thesis').click()
    await expect(run(page)).toBeEnabled()
    await page.unroute('**/api/model-lab/theses')
    await page.locator('[data-thesis-choice]').getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('radio', { name: 'Add to' })).toBeEnabled()
  })

  for (const when of ['before Run', 'before it is picked'] as const) test(`a thesis deleted elsewhere ${when} leaves the choice, and the test runs in another`, async ({ page }) => {
    // The server keeps what a world lost: each run of this test has its own.
    await preview(page, `qa=open;world=gone-${when === 'before Run' ? 'run' : 'pick'}-${test.info().repeatEachIndex}-${Date.now().toString(36)}`)
    const sent = runsSent(page)
    await open(page)
    await thesis(page, 'Add to').click()
    const box = page.getByRole('combobox', { name: 'Add to' })
    const [, first, second] = await box.locator('option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value))
    const remove = async () => expect((await page.evaluate(async (id) => (await fetch('/api/platform/removals', { method: 'POST', body: JSON.stringify({ kind: 'thesis', id }) })).status, first))).toBe(201)
    if (when === 'before it is picked') {
      await remove()
      await box.selectOption(first)
    } else {
      await box.selectOption(first)
      await expect(run(page)).toBeEnabled({ timeout: 30_000 })
      await remove()
      await run(page).click()
      await page.waitForTimeout(700)
      await confirm(page).getByRole('button', { name: 'Run test' }).click()
      await expect(page.getByRole('dialog', { name: 'Thesis not in your Model Lab' })).toBeVisible()
      await page.getByRole('button', { name: 'Choose a thesis' }).click()
    }
    await expect(page.getByText('That thesis is not in your Model Lab. Choose another.')).toBeVisible()
    if (when === 'before Run') await expect(box).toBeFocused()
    await expect(box).toHaveValue('')
    await expect(box.locator(`option[value="${first}"]`)).toHaveCount(0)
    await expect(page.locator('[data-composer-status="thesis-needed"]')).toBeVisible({ timeout: 30_000 })
    await expect(run(page)).toBeDisabled()
    await box.selectOption(second)
    await expect(page.getByText('That thesis is not in your Model Lab.')).toHaveCount(0)
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await run(page).click()
    await page.waitForTimeout(700)
    await confirm(page).getByRole('button', { name: 'Run test' }).click()
    await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
    expect(sent.at(-1)!.postDataJSON()).toMatchObject({ thesisId: second })
  })

  test('an answer of "not found" that is not about the thesis leaves the choice as it was', async ({ page }) => {
    await preview(page, 'qa=open')
    await open(page)
    await thesis(page, 'Add to').click()
    const box = page.getByRole('combobox', { name: 'Add to' })
    const options = await box.locator('option').evaluateAll((all) => all.map((option) => (option as HTMLOptionElement).value))
    const none = (route: Route) => route.fulfill({ status: 404, body: '' })
    // Both when it is picked and when the run is sent.
    await page.route('**/api/model-lab/theses/*', none)
    await page.route('**/api/model-lab/runs', none)
    await box.selectOption(options[1])
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await run(page).click()
    await page.waitForTimeout(700)
    await confirm(page).getByRole('button', { name: 'Run test' }).click()
    await expect(page.getByRole('dialog', { name: 'The run couldn’t start' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(box).toHaveValue(options[1])
    await expect(box.locator('option')).toHaveCount(options.length)
    await expect(page.getByText('That thesis is not in your Model Lab.')).toHaveCount(0)
    await expect(run(page)).toBeEnabled()
  })

  test('the only thesis deleted elsewhere still asks where the test lands', async ({ page }) => {
    await preview(page, 'qa=open')
    let gone = false
    await page.route('**/api/model-lab/theses', async (route) => {
      const response = await route.fetch()
      const { theses } = (await response.json()) as { theses: unknown[] }
      await route.fulfill({ response, json: { theses: theses.slice(0, gone ? 0 : 1) } })
    })
    await page.route('**/api/model-lab/theses/*', (route) => route.fulfill({ status: 404, json: { error: 'not-found' } }))
    await open(page)
    await thesis(page, 'Add to').click()
    gone = true
    await page.getByRole('combobox', { name: 'Add to' }).selectOption({ index: 1 })
    await expect(page.getByText('That thesis is not in your Model Lab. Choose New thesis.')).toBeVisible()
    await expect(page.locator('[data-composer-status="thesis-needed"]')).toBeVisible({ timeout: 30_000 })
    await expect(run(page)).toBeDisabled()
    await thesis(page, 'New thesis').click()
    await expect(run(page)).toBeEnabled()
  })

  test('another thesis picked while the run is on its way stays picked', async ({ page }) => {
    const { box, ids: [first, second], refuse } = await refusedRun(page)
    await box.selectOption(second)
    refuse([first])
    await expect(page.getByRole('dialog', { name: 'Thesis not in your Model Lab' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(box).toHaveValue(second)
    await expect(box.locator(`option[value="${first}"]`)).toHaveCount(0)
    await expect(page.getByText('That thesis is not in your Model Lab.')).toHaveCount(0)
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
  })

  for (const { name, keep, picks, says } of [
    { name: 'the one picked meanwhile is deleted too', keep: 3, picks: 1, says: 'Choose another.' },
    { name: 'every thesis is deleted', keep: 2, picks: 1, says: 'Choose New thesis.' },
    { name: 'the only one is deleted and none is picked', keep: 1, picks: null, says: 'Choose New thesis.' },
  ]) test(`the choice stays and Run waits for it when, during a run, ${name}`, async ({ page }) => {
    const { box, ids, refuse } = await refusedRun(page, keep)
    await box.selectOption(picks === null ? '' : ids[picks])
    refuse(ids.slice(0, 2))
    await page.getByRole('dialog', { name: 'Thesis not in your Model Lab' }).getByRole('button', { name: 'Choose a thesis' }).click()
    await expect(box).toHaveValue('')
    await expect(box).toBeFocused()
    await expect(page.getByText(`That thesis is not in your Model Lab. ${says}`)).toBeVisible()
    await expect(page.locator('[data-composer-status="thesis-needed"]')).toBeVisible({ timeout: 30_000 })
    await expect(run(page)).toBeDisabled()
    await thesis(page, 'New thesis').click()
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
  })

  for (const width of [390, 1440]) for (const close of ['Choose a thesis', 'Close', 'Escape', 'Choose a thesis, from another step']) {
    test(`the choice of the thesis is in view after the dialog: ${close}, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 })
      const { box, ids, refuse } = await refusedRun(page)
      const [button, elsewhere] = close.split(', ')
      if (elsewhere) {
        await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
        await expect(page.locator('[data-composer-step="stocks"]')).toBeVisible()
      }
      refuse([ids[0]])
      const dialog = page.getByRole('dialog', { name: 'Thesis not in your Model Lab' })
      await expect(dialog).toBeVisible()
      if (button === 'Escape') await page.keyboard.press('Escape')
      else await dialog.getByRole('button', { name: button, exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(box).toBeFocused()
      // Nothing of the page lies over the list, nor over what is said of it.
      for (const part of [box, page.getByText('That thesis is not in your Model Lab. Choose another.')]) {
        await expect.poll(() => part.evaluate((node) => {
          const { left, top, bottom } = node.getBoundingClientRect()
          return [top + 1, bottom - 1].every((y) => node.contains(document.elementFromPoint(left + 20, y)))
        })).toBe(true)
      }
    })
  }

  test('a run whose answer was lost is sent again under one key, whatever is answered next, until the test changes', async ({ page }) => {
    const sent = runsSent(page)
    const answers = [502, 503, 429, 409, 503]
    await page.route('**/api/model-lab/runs', (route) => route.fulfill({ status: answers[sent.length - 1] ?? 503, body: '' }))
    await open(page)
    await thesis(page, 'New thesis').click()
    await startRun(page)
    const dialog = page.locator('dialog[open]')
    for (let k = 1; k < answers.length; k++) {
      await expect.poll(() => sent.length).toBe(k)
      await dialog.getByRole('button', { name: /^(Try|Start) again$/ }).click()
    }
    await expect.poll(() => sent.length).toBe(answers.length)
    const keys = () => sent.map((request) => request.headers()['idempotency-key'])
    expect(new Set(keys()).size).toBe(1)
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
    await page.getByRole('button', { name: 'Remove FXA1' }).click()
    await page.goBack()
    await startRun(page)
    await expect.poll(() => sent.length).toBe(answers.length + 1)
    expect(new Set(keys()).size).toBe(2)
  })

  test('a run not found after a lost answer leads to the runs, and Run then starts a new one', async ({ page }) => {
    const sent = runsSent(page)
    const answers = [502, 404, 503]
    await page.route('**/api/model-lab/runs', (route) => route.fulfill({ status: answers[sent.length - 1] ?? 503, body: '' }))
    await open(page)
    await thesis(page, 'New thesis').click()
    await startRun(page)
    await page.getByRole('dialog', { name: 'No answer came back' }).getByRole('button', { name: 'Try again' }).click()
    const dialog = page.getByRole('dialog', { name: 'This run may have started' })
    await expect(dialog.getByRole('link', { name: 'See your runs' })).toHaveAttribute('href', '/lab/runs')
    await page.keyboard.press('Escape')
    await expect(run(page)).toBeFocused()
    await startRun(page)
    await expect.poll(() => sent.length).toBe(answers.length)
    const [first, again, fresh] = sent.map((request) => request.headers()['idempotency-key'])
    expect(again).toBe(first)
    expect(fresh).not.toBe(first)
  })

  test('on Free a prepared test opens and is edited, and runs start with Pro', async ({ page }) => {
    await preview(page, 'qa=open;plan=free')
    await page.goto(LINK)
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(12)
    await expect(page.getByRole('complementary', { name: 'This run' }).getByRole('heading', { name: 'Start runs with Pro' })).toBeVisible()
    await expect(run(page)).toHaveCount(0)
    await expect(page.locator('[data-thesis-choice]')).toHaveCount(0)
    await summary(page).getByRole('button', { name: 'Edit stocks' }).click()
    await expect(page.getByRole('button', { name: 'Remove FXA1' })).toBeVisible()
  })

  test('while the plan cannot be confirmed, a prepared test on Free is priced, says why it cannot run and offers no plan', async ({ page }) => {
    await preview(page, 'qa=open;plan=free;runs=unconfirmed')
    await page.goto(LINK)
    const aside = page.getByRole('complementary', { name: 'This run' })
    await expect(aside.getByText('1 thing stops this run')).toBeVisible({ timeout: 30_000 })
    await expect(aside.getByText('Your plan cannot be confirmed', { exact: true })).toBeVisible()
    await expect(run(page)).toBeDisabled()
    await expect(aside.getByRole('link', { name: 'See plans' })).toHaveCount(0)
  })

  test('a test begun on the page lists what it uses and runs from Run, with nothing to confirm', async ({ page }) => {
    const sent = runsSent(page)
    await preview(page, 'qa=open;composer=long-list')
    await page.goto('/lab/new?step=review')
    await expect(page.getByRole('heading', { name: 'New thesis', level: 1 })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(30)
    await expect(summary(page).locator('[data-review-note]')).toHaveCount(0)
    await expect(page.locator('[data-composer-prepared], [data-thesis-choice]')).toHaveCount(0)
    await expect(run(page)).toBeEnabled({ timeout: 30_000 })
    await run(page).click()
    await expect(page).toHaveURL(/\/lab\/runs\//, { timeout: 30_000 })
    expect(sent).toHaveLength(1)
  })

  test('on Free nothing says the price waits for stocks already chosen', async ({ page }) => {
    await preview(page, 'qa=open;plan=free')
    await page.goto(LINK)
    await expect(page.locator('[data-run-context]')).toContainText('This thesis is new.')
    await expect(page.getByText('priced once stocks are chosen')).toHaveCount(0)
  })

  test('too many prices at once: the draft stays, and Try again waits as long as asked', async ({ page }) => {
    let refuse = true
    await page.route('**/api/model-lab/quotes', (route) => (refuse ? route.fulfill({ status: 429, headers: { 'Retry-After': '4' }, json: { error: 'rate-limited' } }) : route.continue()))
    await page.goto(LINK)
    const run = page.getByRole('complementary', { name: 'This run' })
    await expect(run.getByRole('heading', { name: 'Prices need a short wait' })).toBeVisible()
    await expect(run.getByText(/^Your choices are kept; try again in/)).toBeVisible()
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(12)
    const again = run.getByRole('button', { name: /^Try again/ })
    await expect(again).toHaveAttribute('aria-disabled', 'true')
    refuse = false
    await expect(again).not.toHaveAttribute('aria-disabled', 'true', { timeout: 10_000 })
    await again.click()
    await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
  })

  test('a test the platform does not price as set is said in a sentence', async ({ page }) => {
    await page.route('**/api/model-lab/quotes', (route) => route.fulfill({ status: 422, json: { error: 'invalid', reason: 'needs_other_choice' } }))
    await page.goto(LINK)
    const run = page.getByRole('complementary', { name: 'This run' })
    await expect(run.getByRole('heading', { name: 'This run can’t be priced' })).toBeVisible()
    await expect(run.getByText('One of its settings isn’t accepted as it is; change your last choice.')).toBeVisible()
    await expect(page.getByText(/needs_other_choice/)).toHaveCount(0)
    await page.unroute('**/api/model-lab/quotes')
    // The next choice is priced.
    await page.locator('[data-check-levels] button').first().click()
    await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
  })

  test('too many runs at once: nothing starts, the draft and its thesis stay', async ({ page }) => {
    await page.route('**/api/model-lab/runs', (route) => route.fulfill({ status: 429, headers: { 'Retry-After': '60' }, json: { error: 'rate-limited' } }))
    await open(page)
    await thesis(page, 'New thesis').click()
    await run(page).click()
    await page.waitForTimeout(700)
    await confirm(page).getByRole('button', { name: 'Run test' }).click()
    const refused = page.getByRole('dialog', { name: 'Too many runs at once' })
    await expect(refused).toContainText('Nothing was charged; try again in 60 seconds.')
    await page.keyboard.press('Escape')
    await expect(refused).toBeHidden()
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(12)
    await expect(page.getByRole('radio', { name: 'New thesis' })).toBeChecked()
    await page.reload()
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(12)
  })

  test('what decides is read first, and what repeats opens from one line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    // The thesis beside the list, without scrolling.
    await expect(page.locator('[data-thesis-choice]')).toBeInViewport({ ratio: 1 })
    await expect(summary(page)).toContainText('Everything else as in a new test.')
    for (const [name, inside] of [['Costs', '[data-review-costs]'], ['Price and report', '[data-composer-price]']] as const) {
      const line = review(page).getByRole('button', { name: new RegExp(`^${name}`) })
      await expect(line).toHaveAttribute('aria-expanded', 'false')
      await expect(page.locator(inside)).toBeHidden()
      await line.click()
      await expect(page.locator(inside)).toBeVisible()
    }
    // The two columns end within a short distance of each other.
    await page.reload()
    await expect(page.locator('[data-composer-total]:not([data-composer-total="loading"])')).toBeVisible({ timeout: 30_000 })
    const [left, right] = await page.locator('[data-review-column]').evaluateAll((columns) => columns.map((c) => Math.max(...[...c.children].map((e) => e.getBoundingClientRect().bottom))))
    expect(Math.abs(left - right)).toBeLessThan(200)

    // On a phone the question, already in the sentence above, opens from the list's own line.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(summary(page).locator('[data-review-row="model"]')).toBeHidden()
    for (const id of ['history', 'held']) await expect(summary(page).locator(`[data-review-row="${id}"]`)).toBeVisible()
    await expect(summary(page).locator('[data-review-row="families"]')).toBeVisible()
    await summary(page).getByRole('button', { name: 'Show all' }).click()
    await expect(summary(page).locator('[data-review-row="model"]')).toBeVisible()
  })

  for (const { width, limit } of [{ width: 1440, limit: 1800 }, { width: 390, limit: 1700 }]) {
    test(`Review of a prepared test ends by ${limit} px at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
      const bottom = () => page.evaluate(() => Math.round(document.querySelector('main > div > div')!.getBoundingClientRect().bottom + window.scrollY))
      await open(page)
      expect(await bottom()).toBeLessThanOrEqual(limit)
      await thesis(page, 'New thesis').click()
      await expect(run(page)).toBeEnabled()
      expect(await bottom(), 'with its thesis chosen').toBeLessThanOrEqual(limit)
    })
  }

  test('no word of the list breaks at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page)
    await summary(page).getByRole('button', { name: 'Show all' }).click()
    const broken = await summary(page).evaluate((list) => {
      const words: string[] = []
      const walk = document.createTreeWalker(list, NodeFilter.SHOW_TEXT)
      for (let node = walk.nextNode(); node; node = walk.nextNode()) for (const word of node.textContent!.matchAll(/\S+/g)) {
        const range = document.createRange()
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        if (range.getClientRects().length > 1) words.push(word[0])
      }
      return words
    })
    expect(broken).toEqual([])
  })

  for (const width of [320, 390, 1440]) {
    test(`a prepared test fits at ${width}px, with its list open`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await open(page)
      await expect(summary(page)).toBeVisible()
      await thesis(page, 'Add to').click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    })
  }
})
